//! Run a program with an argument list, no shell, and a hard time limit.

use std::ffi::OsStr;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant};

/// What each system does its own way: starting a program so that it can be stopped together with
/// everything it started, and telling which files are programs.
#[cfg_attr(unix, path = "process/unix.rs")]
#[cfg_attr(windows, path = "process/windows.rs")]
mod system;

/// Where version checks run. Neutral on purpose: Quarto and R read configuration
/// from the working directory, and a check must not pick up a project's.
pub use system::neutral_directory;

pub use system::is_executable;

/// Time limit for version checks (PDF-01.AC7).
pub const PROBE_TIMEOUT: Duration = Duration::from_secs(5);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Output {
    pub success: bool,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RunError {
    /// The program could not be started: missing, not executable, wrong format.
    Start(String),
    TimedOut,
}

/// Runs `program` in `directory` and returns what it printed. On timeout everything it
/// started is killed too, because `quarto` may be a launcher whose child does the work.
pub fn run<S: AsRef<OsStr>>(
    program: &Path,
    args: &[S],
    directory: &Path,
    timeout: Duration,
) -> Result<Output, RunError> {
    let deadline = Instant::now() + timeout;
    let mut command = Command::new(program);
    command
        .args(args)
        .current_dir(directory)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let (mut child, family) =
        system::Family::start(&mut command).map_err(|e| RunError::Start(e.to_string()))?;

    let stdout = collect(child.stdout.take().expect("stdout is piped"));
    let stderr = collect(child.stderr.take().expect("stderr is piped"));

    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break Some(status),
            Ok(None) if Instant::now() < deadline => thread::sleep(Duration::from_millis(10)),
            _ => break None,
        }
    };
    let receive = |rx: mpsc::Receiver<String>| {
        rx.recv_timeout(deadline.saturating_duration_since(Instant::now()))
            .ok()
    };
    let printed = status.and_then(|_| Some((receive(stdout)?, receive(stderr)?)));
    let (Some(status), Some((stdout, stderr))) = (status, printed) else {
        family.kill();
        let _ = child.wait();
        return Err(RunError::TimedOut);
    };
    Ok(Output {
        success: status.success(),
        stdout,
        stderr,
    })
}

/// Reads a pipe to its end on another thread, so a full pipe can't block the child.
fn collect(mut pipe: impl Read + Send + 'static) -> mpsc::Receiver<String> {
    let (tx, rx) = mpsc::channel();
    thread::spawn(move || {
        let mut bytes = Vec::new();
        let _ = pipe.read_to_end(&mut bytes);
        let _ = tx.send(String::from_utf8_lossy(&bytes).trim().to_string());
    });
    rx
}

/// The first program called `name` in a PATH-style list. On Windows its file also has an extension.
pub fn find_on_path(name: &str, path: Option<&OsStr>) -> Option<PathBuf> {
    let names = system::file_names(name);
    std::env::split_paths(path?)
        .filter(|dir| dir.is_absolute())
        .flat_map(|dir| names.iter().map(move |name| dir.join(name)))
        .find(|candidate| is_executable(candidate))
}
