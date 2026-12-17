//! Read only Codex account usage over the documented stdio transport. No turn,
//! tool, login, token refresh override, credit reset or account write is issued.
use super::Engine;
use serde::Serialize;
use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Write},
    process::{Child, ChildStdin, Command, Stdio},
    sync::{
        mpsc::{self, Receiver},
        Arc, Mutex,
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

const DEADLINE: Duration = Duration::from_secs(9);
const MAX_LINE: usize = 512 * 1024;
const KEEP_SECONDS: u64 = 7 * 24 * 3600;
const MAX_HISTORY: usize = 96;

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub(super) struct Window {
    used_percent: u8,
    minutes: u32,
    resets_at: u64,
}
#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
struct Point {
    observed_at: u64,
    windows: Vec<Window>,
}
#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
struct Day {
    date: String,
    tokens: u64,
}
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Snapshot {
    observed_at: u64,
    windows: Vec<Window>,
    history: Vec<Point>,
    daily: Option<Vec<Day>>,
}

#[derive(Clone, PartialEq, Eq)]
struct PersonalAccount {
    // Used only in this running process to prevent sharing observations across
    // logins. It does not enter IPC, files, telemetry or developer logs.
    mail: String,
    plan: String,
}

fn personal_account(record: &Value) -> Option<PersonalAccount> {
    let account = &record["account"];
    if account["type"].as_str()? != "chatgpt" {
        return None;
    }
    let plan = account["planType"].as_str()?;
    if !matches!(plan, "free" | "plus" | "pro" | "prolite" | "go") {
        return None;
    }
    let mail = account["email"].as_str()?;
    if mail.is_empty() || mail.len() > 320 {
        return None;
    }
    Some(PersonalAccount {
        mail: mail.to_lowercase(),
        plan: plan.to_owned(),
    })
}

fn windows(record: &Value, now: u64) -> Vec<Window> {
    // Never take another model bucket just because it appeared first.
    let exact = record["rateLimitsByLimitId"].get("codex");
    let legacy = &record["rateLimits"];
    let raw = exact.unwrap_or(legacy);
    if raw
        .get("limitId")
        .and_then(Value::as_str)
        .is_some_and(|id| id != "codex")
    {
        return Vec::new();
    }
    let mut result = ["primary", "secondary"]
        .into_iter()
        .filter_map(|key| {
            let row = &raw[key];
            let used_percent = row["usedPercent"]
                .as_u64()?
                .try_into()
                .ok()
                .filter(|p: &u8| *p <= 100)?;
            let minutes = row["windowDurationMins"]
                .as_u64()?
                .try_into()
                .ok()
                .filter(|p: &u32| *p > 0 && *p <= 44_640)?;
            let resets_at = row["resetsAt"].as_u64()?;
            if resets_at <= now || resets_at - now > (u64::from(minutes) + 60) * 60 {
                return None;
            }
            Some(Window {
                used_percent,
                minutes,
                resets_at,
            })
        })
        .collect::<Vec<_>>();
    result.sort_by_key(|w| w.minutes);
    result.dedup_by_key(|w| w.minutes);
    result
}

fn daily(record: &Value) -> Option<Vec<Day>> {
    let rows = record["dailyUsageBuckets"].as_array()?;
    let mut result = rows
        .iter()
        .take(366)
        .filter_map(|row| {
            let date = row["startDate"].as_str()?;
            if date.len() != 10
                || !date.bytes().enumerate().all(|(i, c)| {
                    if i == 4 || i == 7 {
                        c == b'-'
                    } else {
                        c.is_ascii_digit()
                    }
                })
            {
                return None;
            }
            if !(1..=12).contains(&date[5..7].parse::<u8>().ok()?)
                || !(1..=31).contains(&date[8..].parse::<u8>().ok()?)
            {
                return None;
            }
            let tokens = row["tokens"].as_u64()?;
            if tokens > 9_007_199_254_740_991 {
                return None;
            }
            Some(Day {
                date: date.to_owned(),
                tokens,
            })
        })
        .collect::<Vec<_>>();
    result.sort_by(|a, b| a.date.cmp(&b.date));
    result.dedup_by(|a, b| a.date == b.date);
    let keep = result.len().saturating_sub(14);
    Some(result.split_off(keep))
}

#[derive(Default)]
pub(super) struct UsageState(pub(super) Arc<Mutex<Observations>>);

#[derive(Default)]
pub(super) struct Observations {
    account: Option<PersonalAccount>,
    history: Vec<Point>,
}
impl Observations {
    fn snapshot(
        &mut self,
        now: u64,
        account: Option<PersonalAccount>,
        windows: Vec<Window>,
        daily: Option<Vec<Day>>,
    ) -> Snapshot {
        // Shared workspaces without a documented stable identity can show the
        // live source only. Never join their observations by email or plan.
        if account.is_none() || self.account != account {
            self.history.clear();
        }
        self.account = account;
        if self.account.is_some() && !windows.is_empty() {
            self.history.retain(|x| {
                now.saturating_sub(x.observed_at) <= KEEP_SECONDS && x.observed_at <= now
            });
            if self
                .history
                .last()
                .is_none_or(|p| p.windows != windows || now.saturating_sub(p.observed_at) >= 900)
            {
                if self.history.last().is_some_and(|p| p.observed_at == now) {
                    self.history.pop();
                }
                self.history.push(Point {
                    observed_at: now,
                    windows: windows.clone(),
                });
            }
            if self.history.len() > MAX_HISTORY {
                self.history.drain(..self.history.len() - MAX_HISTORY);
            }
        }
        Snapshot {
            observed_at: now,
            windows,
            history: self.history.clone(),
            daily,
        }
    }
}

/// Own the child even when initialization or a read times out.
struct Rpc {
    child: Child,
    input: ChildStdin,
    messages: Receiver<Value>,
    deadline: Instant,
    changed: bool,
}
impl Drop for Rpc {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
impl Rpc {
    fn start(mut command: Command) -> Option<Self> {
        let mut child = command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .ok()?;
        let Some((input, output)) = child.stdin.take().zip(child.stdout.take()) else {
            let _ = child.kill();
            let _ = child.wait();
            return None;
        };
        let (send, messages) = mpsc::sync_channel(8);
        std::thread::spawn(move || {
            let mut reader = BufReader::new(output);
            let mut line = Vec::new();
            loop {
                use std::io::Read;
                line.clear();
                let Ok(size) = (&mut reader)
                    .take(MAX_LINE as u64 + 1)
                    .read_until(b'\n', &mut line)
                else {
                    break;
                };
                if size == 0 || size > MAX_LINE {
                    break;
                }
                if let Ok(message) = serde_json::from_slice(&line) {
                    if send.send(message).is_err() {
                        break;
                    }
                }
            }
        });
        Some(Self {
            child,
            input,
            messages,
            deadline: Instant::now() + DEADLINE,
            changed: false,
        })
    }
    fn send(&mut self, message: Value) -> Option<()> {
        serde_json::to_writer(&mut self.input, &message).ok()?;
        self.input.write_all(b"\n").ok()?;
        self.input.flush().ok()
    }
    fn receive(&mut self, id: u64, duration: Duration) -> Option<Value> {
        let end = self.deadline.min(Instant::now() + duration);
        while let Ok(message) = self
            .messages
            .recv_timeout(end.saturating_duration_since(Instant::now()))
        {
            if Instant::now() > end {
                break;
            }
            if message["method"] == "account/updated" {
                self.changed = true;
            }
            if message.get("method").is_none() && message["id"].as_u64() == Some(id) {
                return message.get("result").cloned();
            }
        }
        None
    }
    fn request(
        &mut self,
        id: u64,
        method: &str,
        params: Value,
        duration: Duration,
    ) -> Option<Value> {
        self.send(json!({ "id":id, "method":method, "params":params }))?;
        self.receive(id, duration)
    }
}

fn read(command: Command, tracked: &mut Observations, include_daily: bool) -> Option<Snapshot> {
    let mut rpc = Rpc::start(command)?;
    let timeout = Duration::from_secs(4);
    rpc.request(
        1,
        "initialize",
        json!({"clientInfo":{"name":"toru","title":"Toru","version":env!("CARGO_PKG_VERSION")}}),
        timeout,
    )?;
    rpc.send(json!({"method":"initialized"}))?;
    let first = rpc.request(2, "account/read", json!({"refreshToken":false}), timeout)?;
    if first["account"]["type"] != "chatgpt" {
        *tracked = Observations::default();
        return None;
    }
    rpc.changed = false;
    let raw = rpc.request(3, "account/rateLimits/read", Value::Null, timeout);
    let historical = include_daily
        .then(|| rpc.request(4, "account/usage/read", Value::Null, Duration::from_secs(2)))
        .flatten()
        .as_ref()
        .and_then(daily);
    let last = rpc.request(5, "account/read", json!({"refreshToken":false}), timeout)?;
    if rpc.changed || first["account"] != last["account"] {
        *tracked = Observations::default();
        return None;
    }
    let now = SystemTime::now().duration_since(UNIX_EPOCH).ok()?.as_secs();
    let measurements = raw
        .as_ref()
        .map(|value| windows(value, now))
        .unwrap_or_default();
    if measurements.is_empty() && historical.is_none() {
        return None;
    }
    Some(tracked.snapshot(now, personal_account(&last), measurements, historical))
}

fn quota_command(command: &mut Command) {
    // --ignore-user-config/--ignore-rules belong to `exec` and aren't
    // recognized by app-server. Keep the official account endpoint and disable
    // optional background integrations with app-server's config overrides.
    command
        .env("CODEX_INTERNAL_APP_SERVER_REMOTE_CONTROL_DISABLED", "1")
        .args([
            "-c",
            r#"model_provider="openai""#,
            "-c",
            r#"chatgpt_base_url="https://chatgpt.com/backend-api/""#,
            "-c",
            "analytics.enabled=false",
            "-c",
            "mcp_servers={}",
            "-c",
            "features.remote_control=false",
            "-c",
            "features.apps=false",
            "-c",
            "features.plugins=false",
            "-c",
            "features.hooks=false",
            "app-server",
            "--listen",
            "stdio://",
        ]);
}

/// No caller-supplied path, executable, endpoint or command arguments.
#[tauri::command]
pub(super) async fn codex_quota(
    app: tauri::AppHandle,
    state: tauri::State<'_, UsageState>,
    include_daily: bool,
) -> Result<Option<Snapshot>, String> {
    let account = state.0.clone();
    let base = super::data_dir(&app)?
        .canonicalize()
        .map_err(|_| "사용량을 읽을 수 없어요.")?;
    let cwd = super::conversation_root(&base)?;
    Ok(tauri::async_runtime::spawn_blocking(move || {
        let mut track = account.try_lock().ok()?;
        let mut cmd = Engine::Codex.command(true).ok()?;
        cmd.current_dir(cwd);
        quota_command(&mut cmd);
        read(cmd, &mut track, include_daily)
    })
    .await
    .ok()
    .flatten())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[cfg(unix)]
    use std::path::PathBuf;

    #[test]
    fn reported_windows_and_daily_never_borrow_another_bucket_or_spend_cap() {
        let now = 1740000000;
        let window = json!({"usedPercent":100,"windowDurationMins":300,"resetsAt":now+100});
        let result = windows(
            &json!({"rateLimitsByLimitId":{"codex":{"primary":window,"secondary":{"usedPercent":0,"windowDurationMins":10080,"resetsAt":now}}}}),
            now,
        );
        assert_eq!(
            result,
            vec![Window {
                used_percent: 100,
                minutes: 300,
                resets_at: now + 100
            }]
        );
        assert!(windows(
            &json!({"rateLimits":{"limitId":"codex_other","primary":window}}),
            now
        )
        .is_empty());
        assert!(windows(
            &json!({"rateLimits":{"individualLimit":{"remainingPercent":2}}}),
            now
        )
        .is_empty());
        assert_eq!(
            daily(
                &json!({"dailyUsageBuckets":[{"startDate":"2026-12-01","tokens":0},{"startDate":"2026-13-01","tokens":3}]})
            ),
            Some(vec![Day {
                date: "2026-12-01".into(),
                tokens: 0
            }])
        );
    }

    #[test]
    fn history_isolated_and_never_interpolated_across_accounts() {
        let mut tracked = Observations::default();
        let a = Some(PersonalAccount {
            mail: "first@example.net".into(),
            plan: "plus".into(),
        });
        let b = Some(PersonalAccount {
            mail: "second@example.net".into(),
            plan: "plus".into(),
        });
        for i in 0..3 {
            tracked.snapshot(
                10 + i,
                a.clone(),
                vec![Window {
                    used_percent: i as u8,
                    minutes: 300,
                    resets_at: 350,
                }],
                None,
            );
        }
        assert_eq!(tracked.history.len(), 3);
        assert_eq!(
            tracked
                .snapshot(
                    13,
                    b,
                    vec![Window {
                        used_percent: 45,
                        minutes: 300,
                        resets_at: 351
                    }],
                    None
                )
                .history
                .len(),
            1
        );
        assert!(tracked.snapshot(15, None, vec![], None).history.is_empty());
        assert!(personal_account(&json!({"account":{"type":"chatgpt","email":"name@example.net","planType":"enterprise"}})).is_none());
    }

    #[test]
    fn account_transport_is_stdio_only_and_disables_optional_integrations() {
        let mut mock = Command::new("fixture-inert");
        quota_command(&mut mock);
        let args = mock
            .get_args()
            .map(|s| s.to_str().unwrap())
            .collect::<Vec<_>>();
        assert!(args.ends_with(&["app-server", "--listen", "stdio://"]));
        assert!(args.contains(&"features.remote_control=false"));
        assert!(args.contains(&"mcp_servers={}"));
        assert!(args.contains(&r#"chatgpt_base_url="https://chatgpt.com/backend-api/""#));
        assert!(!args
            .iter()
            .any(|arg| *arg == "exec" || *arg == "login" || arg.starts_with("--ignore-")));
    }
    #[cfg(unix)]
    #[test]
    fn read_evaluates_only_metadata_methods_from_fake_stdio() {
        let fixture =
            PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/codex-quota.py");
        let mut fake = Command::new("python3");
        fake.arg(fixture);
        let mut tracked = Observations::default();
        let snapshot =
            read(fake, &mut tracked, true).expect("only the fixture process was started");
        assert_eq!(
            snapshot
                .windows
                .iter()
                .map(|w| w.used_percent)
                .collect::<Vec<_>>(),
            vec![26, 7]
        );
        assert_eq!(snapshot.history.len(), 1);
        assert_eq!(snapshot.daily.unwrap()[0].tokens, 1200);
        assert!(!serde_json::to_string(&snapshot.windows)
            .unwrap()
            .contains("sample@example.net"));
    }

    #[cfg(unix)]
    #[test]
    fn a_login_change_during_fetch_discards_both_usage_and_old_account_history() {
        let fixture =
            PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/codex-quota.py");
        let mut fake = Command::new("python3");
        fake.arg(fixture).arg("switch-account");
        let mut tracked = Observations::default();
        tracked.snapshot(
            10,
            Some(PersonalAccount {
                mail: "old@example.net".into(),
                plan: "plus".into(),
            }),
            vec![Window {
                used_percent: 9,
                minutes: 300,
                resets_at: 350,
            }],
            None,
        );
        assert!(read(fake, &mut tracked, true).is_none());
        assert!(tracked.history.is_empty());
        assert!(tracked.account.is_none());
    }
}
