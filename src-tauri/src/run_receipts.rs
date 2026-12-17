//! Renderer reloads can reconnect to an active or recently finished native worker.
use serde::Serialize;
use std::{collections::{HashMap, VecDeque}, path::PathBuf, sync::{Arc, Mutex}};

const MAX_RECEIPTS: usize = 12;
const MAX_FEED_BYTES: usize = 3 * 1024 * 1024;
const MAX_LINE: usize = 200 * 1024;

#[derive(Default)]
pub(super) struct Receipts(pub(super) Mutex<HashMap<String, Arc<Mutex<Receipt>>>>);

#[derive(Default)]
pub(super) struct Receipt {
    pub(super) root: PathBuf,
    cursor: usize,
    bytes: usize,
    events: VecDeque<(usize, String)>,
    finished: bool,
    error: Option<String>,
    touched: u128,
}

#[derive(Serialize)]
pub(super) struct Feed {
    cursor: usize,
    lines: Vec<(usize, String)>,
    finished: bool,
    error: Option<String>,
    dropped: bool,
}

impl Receipt {
    fn now() -> u128 {
        std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_millis())
    }

    pub(super) fn with_root(root: PathBuf) -> Self { Self { root, touched: Self::now(), ..Self::default() } }

    pub(super) fn push(&mut self, line: String) {
        self.cursor += 1;
        if line.contains("\"turn.failed\"") || line.contains("\"result\"") && line.contains("\"is_error\"") {
            if let Ok(event) = serde_json::from_str::<serde_json::Value>(&line) {
                if event["type"] == "result" && event["is_error"].as_bool() == Some(true) {
                    self.error = Some("Claude 실행을 완료하지 못했어요. 로그인과 사용량을 확인해 주세요.".into());
                } else if event["type"] == "turn.failed" {
                    self.error = Some("Codex 실행을 완료하지 못했어요. 로그인과 사용량을 확인해 주세요.".into());
                }
            }
        }
        let len = line.len();
        if len > MAX_LINE { return; }
        self.events.push_back((self.cursor, line));
        self.bytes += len;
        while self.bytes > MAX_FEED_BYTES || self.events.len() > 1024 {
            let Some((_, previous)) = self.events.pop_front() else { break };
            self.bytes -= previous.len();
        }
    }
    pub(super) fn finish(&mut self, error: Option<String>) {
        self.finished = true;
        if error.is_some() { self.error = error; }
        self.touched = Self::now();
    }

    fn feed(&self, after: usize) -> Feed {
        let lines: Vec<_> = self.events.iter().filter(|(id, _)| *id > after).take(32).cloned().collect();
        let cursor = lines.last().map_or(self.cursor, |(id, _)| *id);
        Feed {
            cursor, dropped: cursor.saturating_sub(after) > lines.len(),
            finished: self.finished && cursor >= self.cursor, error: self.error.clone(), lines,
        }
    }
}

impl Receipts {
    pub(super) fn add(&self, id: &str, root: PathBuf) -> Result<Arc<Mutex<Receipt>>, String> {
        let mut all = self.0.lock().map_err(|_| "실행 기록을 열 수 없어요.")?;
        // Even a finished receipt remains reserved by its unique execution ID.
        if all.contains_key(id) { return Err("이미 실행한 요청이에요.".into()); }
        if all.values().any(|entry| entry.lock().ok().is_some_and(|p| !p.finished && (p.root.starts_with(&root) || root.starts_with(&p.root)))) {
            return Err("이 폴더에서 다른 작업이 진행 중이에요. 끝난 뒤 이 작업을 다시 열어 주세요.".into());
        }
        if all.len() >= MAX_RECEIPTS {
            let older = all.iter().filter_map(|(key, entry)| {
                let r = entry.lock().ok()?;
                r.finished.then_some((key.clone(), r.touched))
            }).min_by_key(|(_, t)| *t);
            if let Some((key, _)) = older { all.remove(&key); }
            else { return Err("이 앱에서 실행 중인 작업이 너무 많아요.".into()); }
        }
        let entry = Arc::new(Mutex::new(Receipt::with_root(root)));
        all.insert(id.to_owned(), entry.clone());
        Ok(entry)
    }

    pub(super) fn feed(&self, id: &str, after: usize) -> Option<Feed> {
        self.0.lock().ok()?.get(id)?.lock().ok().map(|item| item.feed(after))
    }
}

pub(super) fn office_id(id: &str) -> bool {
    let Some(rest) = id.strip_prefix("office_") else { return false };
    rest.len() == 36 && rest.bytes().enumerate().all(|(i,c)| {
        if matches!(i, 8 | 13 | 18 | 23) { c == b'-' }
        else { c.is_ascii_hexdigit() }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn waits_for_last_page_and_does_not_duplicate_received_events() {
        let mut r = Receipt::default();
        for i in 0..42 { r.push(i.to_string()); }
        r.finish(None);
        let first = r.feed(0);
        assert_eq!(first.lines.len(), 32);
        assert!(!first.finished);
        let rest = r.feed(first.cursor);
        assert_eq!(rest.lines.len(), 10);
        assert!(rest.finished);
        assert!(!rest.dropped);
        assert!(r.feed(rest.cursor).lines.is_empty());
    }

    #[test]
    fn keeps_project_roots_exclusive_and_execution_keys_unique() {
        let r = Receipts::default();
        let first = r.add("root", PathBuf::from("tmp/one")).unwrap();
        assert!(r.add("nested", PathBuf::from("tmp/one/a")).is_err());
        assert!(r.add("shared", PathBuf::from("tmp/one")).is_err());
        assert!(r.add("distinct", PathBuf::from("tmp/two")).is_ok());
        first.lock().unwrap().finish(None);
        assert!(r.add("root", PathBuf::from("tmp/one")).is_err());
        assert!(r.add("next", PathBuf::from("tmp/one")).is_ok());
    }

    #[test]
    fn oversized_output_leaves_a_visible_gap() {
        let mut r = Receipt::default();
        r.push("A".repeat(MAX_LINE + 1));
        r.push("B".into());
        r.finish(None);
        let f = r.feed(0);
        assert!(f.dropped && f.finished);
        assert_eq!(f.lines, vec![(2, "B".to_string())]);
    }
}
