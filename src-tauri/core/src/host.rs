//! The programs Quarto 2 needs beside it. It ships neither Pandoc nor Typst, so the
//! app looks for them exactly where Quarto 2 will.

use std::ffi::{OsStr, OsString};
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::Serialize;

use crate::process::{self, PROBE_DIRECTORY};

/// The oldest Pandoc the pinned Quarto accepts.
pub const PANDOC_MINIMUM: &str = "3.13";
/// The only Typst the RTL rules have been checked with. Quarto itself accepts 0.8.
pub const TYPST_MINIMUM: &str = "0.15.1";

/// Numbers, then the nightly date. A release sorts after its own nightlies.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub struct Version {
    pub numbers: Vec<u32>,
    nightly: u32,
}

impl Version {
    /// Accepts `3.13`, `2.0.56` and `2.0.56-nightly.20261229`.
    pub fn parse(text: &str) -> Option<Self> {
        let text = text.trim();
        let (core, suffix) = text.split_once('-').unwrap_or((text, ""));
        let numbers: Vec<u32> = core
            .split('.')
            .map(|p| p.parse().ok())
            .collect::<Option<_>>()?;
        let nightly = match suffix.strip_prefix("nightly.") {
            Some(date) => date.parse().ok()?,
            None if suffix.is_empty() => u32::MAX,
            None => 0,
        };
        (numbers.len() >= 2).then_some(Self { numbers, nightly })
    }
}

/// Where programs are looked up.
#[derive(Debug, Clone, Default)]
pub struct Host {
    /// PATH.
    pub path: Option<OsString>,
    /// QUARTO_PANDOC.
    pub pandoc: Option<OsString>,
    /// QUARTO_TYPST.
    pub typst: Option<OsString>,
}

impl Host {
    pub fn from_env() -> Self {
        Self {
            path: std::env::var_os("PATH"),
            pandoc: std::env::var_os("QUARTO_PANDOC"),
            typst: std::env::var_os("QUARTO_TYPST"),
        }
    }

    pub fn find(&self, name: &str) -> Option<PathBuf> {
        process::find_on_path(name, self.path.as_deref())
    }

    pub fn check_pandoc(&self, timeout: Duration) -> Tool {
        self.check("pandoc", self.pandoc.as_deref(), PANDOC_MINIMUM, timeout)
    }

    pub fn check_typst(&self, timeout: Duration) -> Tool {
        self.check("typst", self.typst.as_deref(), TYPST_MINIMUM, timeout)
    }

    fn check(&self, name: &str, var: Option<&OsStr>, minimum: &str, timeout: Duration) -> Tool {
        // Quarto 2's own rule: its variable if that names a file, otherwise PATH.
        let path = var
            .map(PathBuf::from)
            .filter(|p| p.is_file())
            .or_else(|| self.find(name));
        let version = path.as_deref().and_then(|p| version_of(name, p, timeout));
        let status = match (&path, version.as_deref().and_then(Version::parse)) {
            (None, _) => ToolStatus::NotFound,
            (_, None) => ToolStatus::NotWorking,
            (_, found) if found < Version::parse(minimum) => ToolStatus::TooOld,
            _ => ToolStatus::Ok,
        };
        Tool {
            status,
            path,
            version,
            minimum: minimum.to_string(),
        }
    }
}

fn version_of(name: &str, path: &Path, timeout: Duration) -> Option<String> {
    let out = process::run(path, &["--version"], Path::new(PROBE_DIRECTORY), timeout).ok()?;
    let line = out.stdout.lines().next().filter(|_| out.success)?;
    let version = line.strip_prefix(name)?.split_whitespace().next()?;
    Some(version.to_string())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ToolStatus {
    Ok,
    NotFound,
    /// It did not start, exited with an error, hung, or is some other program.
    NotWorking,
    TooOld,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Tool {
    pub status: ToolStatus,
    pub path: Option<PathBuf>,
    pub version: Option<String>,
    pub minimum: String,
}
