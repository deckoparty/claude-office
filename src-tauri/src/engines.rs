//! The process registry is intentionally small and closed. PATH discovery is
//! read-only and does not launch any installed provider.
use std::{path::{Path, PathBuf}, process::Command};
#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum Engine {
    Claude, Codex, Gemini, Pi, Copilot, Cursor,
}

impl Engine {
    pub(super) fn parse(id: &str) -> Result<Self, String> {
        match id {
            "claude" => Ok(Self::Claude),
            "codex" => Ok(Self::Codex),
            "gemini" => Ok(Self::Gemini),
            "pi" => Ok(Self::Pi),
            "copilot" => Ok(Self::Copilot),
            "cursor" => Ok(Self::Cursor),
            _ => Err("등록되지 않은 실행기예요.".into()),
        }
    }

    pub(super) fn permits_office(self) -> bool { self == Self::Claude }
    pub(super) fn permits_project(self) -> bool { matches!(self, Self::Claude | Self::Codex | Self::Gemini) }

    fn candidates(self) -> &'static [&'static str] {
        #[cfg(windows)]
        return match self {
            Self::Claude => &["claude.exe", "claude.cmd"],
            Self::Codex => &["codex.exe", "codex.cmd"],
            Self::Gemini => &["gemini.exe", "gemini.cmd"],
            Self::Pi => &["pi.exe", "pi.cmd"],
            Self::Copilot => &["copilot.exe", "copilot.cmd"],
            Self::Cursor => &["cursor-agent.exe", "cursor-agent.cmd"],
        };
        #[cfg(not(windows))]
        match self {
            Self::Claude => &["claude"],
            Self::Codex => &["codex"],
            Self::Gemini => &["gemini"],
            Self::Pi => &["pi"],
            Self::Copilot => &["copilot"],
            Self::Cursor => &["cursor-agent"],
        }
    }

    fn usable_path(path: &Path) -> bool {
        let Ok(meta) = path.metadata() else { return false };
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            meta.is_file() && meta.permissions().mode() & 0o111 != 0
        }
        #[cfg(not(unix))]
        meta.is_file()
    }

    pub(super) fn find_on_path(self) -> Option<PathBuf> {
        let path = std::env::var_os("PATH")?;
        // Resolve before the process switches to its project folder. Relative
        // or empty PATH entries must never pick up a project-supplied shim.
        std::env::split_paths(&path).filter(|dir| dir.is_absolute()).find_map(|dir| {
            self.candidates().iter().map(|file| dir.join(file)).find(|file| Self::usable_path(file))
        })
    }

    pub(super) fn command(self, office: bool) -> Result<Command, String> {
        if !self.permits_project() || (office && !self.permits_office()) {
            return Err("이 실행 방식은 이 작업에 아직 연결되지 않았어요.".into());
        }
        let path = self.find_on_path().ok_or("실행기를 찾지 못했어요. 설치와 PATH를 확인해 주세요.")?;
        #[cfg(windows)]
        {
            let mut process = Command::new(path);
            process.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
            Ok(process)
        }
        #[cfg(not(windows))]
        Ok(Command::new(path))
    }
}

pub(super) fn safe_session_id(value: &str) -> bool {
    (1..=160).contains(&value.len()) && value.as_bytes()[0].is_ascii_alphanumeric()
        && value.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-' | b':'))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detection_only_engines_cannot_dispatch() {
        for id in ["pi", "copilot", "cursor"] {
            let engine = Engine::parse(id).unwrap();
            assert!(!engine.permits_office());
            assert!(engine.command(false).is_err());
            assert!(engine.command(true).is_err());
        }
        for id in ["claude && sh", "../codex", "powershell", ""] {
            assert!(Engine::parse(id).is_err());
        }
        assert!(Engine::parse("codex").unwrap().permits_project());
        assert!(Engine::parse("codex").unwrap().command(true).is_err());
    }

    #[test]
    fn cli_values_cannot_become_options_or_shell_syntax() {
        assert!(safe_session_id("b1d0-add2-aa0-00e022"));
        for invalid in ["", "-p", "a b", "a&b", "a|b", "a\noption", "a%temp%","a\\x"] {
            assert!(!safe_session_id(invalid));
        }
    }
}
