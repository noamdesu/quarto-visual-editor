//! Programs in a process group of their own.

use std::io;
use std::os::unix::{fs::PermissionsExt, process::CommandExt};
use std::path::{Path, PathBuf};
use std::process::{Child, Command};

pub struct Family(libc::pid_t);

impl Family {
    pub fn start(command: &mut Command) -> io::Result<(Child, Self)> {
        let child = command.process_group(0).spawn()?;
        // process_group(0) makes the child's pid the id of the group.
        let group = child.id() as libc::pid_t;
        Ok((child, Self(group)))
    }

    pub fn kill(&self) {
        // SAFETY: plain syscall.
        unsafe { libc::killpg(self.0, libc::SIGKILL) };
    }
}

pub fn neutral_directory() -> PathBuf {
    "/".into()
}

pub fn file_names(program: &str) -> Vec<String> {
    vec![program.into()]
}

pub fn is_executable(path: &Path) -> bool {
    path.metadata()
        .is_ok_and(|m| m.is_file() && m.permissions().mode() & 0o111 != 0)
}
