//! Which Quarto the app uses, and whether it is good enough to render with.

use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::Serialize;

use crate::host::{Host, Version};
use crate::process::{self, RunError};
use crate::settings::Settings;

/// Minimum supported version (PDF-01.AC11), the build pinned in runtime-pin.md.
pub const MINIMUM: &str = "2.0.56-nightly.20261229";

/// What Quarto 2 prints before its version number. Quarto 1 prints the number alone.
const PREFIX: &str = "q2 (quarto 2) ";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Source {
    Configured,
    Path,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Status {
    Ok,
    /// Nothing configured and nothing on PATH.
    NotFound,
    /// The configured path does not exist or is not a file.
    Missing,
    NotExecutable,
    /// It ran, or failed to, but did not behave like Quarto.
    NotQuarto,
    /// It ran, but exited with an error.
    Failed,
    TimedOut,
    TooOld,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Quarto {
    pub status: Status,
    pub source: Option<Source>,
    pub path: Option<PathBuf>,
    /// The version number, or whatever `--version` printed when there is none.
    pub version: Option<String>,
    pub minimum: String,
}

/// Finds the executable to use. Called again for every render, so a changed
/// setting applies without a restart (PDF-01.AC8). A bad configured path is
/// reported, never replaced by the one on PATH (PDF-01.AC7).
pub fn select(settings: &Settings, host: &Host) -> Option<(PathBuf, Source)> {
    match &settings.quarto_path {
        Some(path) => Some((path.clone(), Source::Configured)),
        None => host.find("q2").map(|p| (p, Source::Path)),
    }
}

pub fn check(settings: &Settings, host: &Host, timeout: Duration) -> Quarto {
    let mut report = Quarto {
        status: Status::NotFound,
        source: None,
        path: None,
        version: None,
        minimum: MINIMUM.to_string(),
    };
    let Some((path, source)) = select(settings, host) else {
        return report;
    };
    let (status, version) = probe(&path, timeout);
    report.status = status;
    report.version = version;
    report.source = Some(source);
    report.path = Some(path);
    report
}

fn probe(path: &Path, timeout: Duration) -> (Status, Option<String>) {
    if !path.is_file() {
        return (Status::Missing, None);
    }
    if !process::is_executable(path) {
        return (Status::NotExecutable, None);
    }
    match process::run(
        path,
        &["--version"],
        Path::new(process::PROBE_DIRECTORY),
        timeout,
    ) {
        Err(RunError::TimedOut) => (Status::TimedOut, None),
        Err(RunError::Start(_)) => (Status::NotQuarto, None),
        Ok(out) => {
            let shown: String = out
                .stdout
                .lines()
                .next()
                .unwrap_or("")
                .chars()
                .take(80)
                .collect();
            let shown = shown.strip_prefix(PREFIX).unwrap_or(&shown).to_string();
            let shown = (!shown.is_empty()).then_some(shown);
            let version = shown
                .as_deref()
                .and_then(Version::parse)
                .filter(|v| v.numbers.len() == 3);
            let status = match version {
                _ if !out.success => Status::Failed,
                v @ Some(_) if v >= Version::parse(MINIMUM) => Status::Ok,
                Some(_) => Status::TooOld,
                _ => Status::NotQuarto,
            };
            (status, shown)
        }
    }
}
