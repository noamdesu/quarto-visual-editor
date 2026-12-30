//! Run a program with an argument list, no shell, and a hard time limit.

use std::ffi::OsStr;
use std::io::Read;
use std::os::unix::process::CommandExt;
use std::path::Path;
use std::process::{Command, Stdio};
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant};

/// Time limit for version checks (PDF-01.AC7).
pub const PROBE_TIMEOUT: Duration = Duration::from_secs(5);

/// Where version checks run. Neutral on purpose: Quarto and R read configuration
/// from the working directory, and a check must not pick up a project's.
pub const PROBE_DIRECTORY: &str = "/";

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

/// Runs `program` in `directory` and returns what it printed. On timeout the whole process group is
/// killed, because `quarto` is a launcher script whose child does the work.
pub fn run<S: AsRef<OsStr>>(
    program: &Path,
    args: &[S],
    directory: &Path,
    timeout: Duration,
) -> Result<Output, RunError> {
    let deadline = Instant::now() + timeout;
    let mut child = Command::new(program)
        .args(args)
        .current_dir(directory)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .process_group(0)
        .spawn()
        .map_err(|e| RunError::Start(e.to_string()))?;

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
        // SAFETY: plain syscall. The group id is the child's pid, set by process_group(0).
        unsafe { libc::killpg(child.id() as libc::pid_t, libc::SIGKILL) };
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

/// First executable file called `name` in a PATH-style list.
pub fn find_on_path(name: &str, path: Option<&OsStr>) -> Option<std::path::PathBuf> {
    std::env::split_paths(path?)
        .filter(|dir| dir.is_absolute())
        .map(|dir| dir.join(name))
        .find(|candidate| is_executable(candidate))
}

pub fn is_executable(path: &Path) -> bool {
    use std::os::unix::fs::PermissionsExt;
    path.metadata()
        .is_ok_and(|m| m.is_file() && m.permissions().mode() & 0o111 != 0)
}
