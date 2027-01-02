//! Programs in a job object of their own, which Windows also puts everything they start in.

use std::io;
use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command};
use std::ptr::null;

use windows_sys::Win32::Foundation::{HANDLE, INVALID_HANDLE_VALUE};
use windows_sys::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, TH32CS_SNAPTHREAD, THREADENTRY32, Thread32First, Thread32Next,
};
use windows_sys::Win32::System::JobObjects::{
    AssignProcessToJobObject, CreateJobObjectW, TerminateJobObject,
};
use windows_sys::Win32::System::Threading::{
    CREATE_NO_WINDOW, CREATE_SUSPENDED, OpenThread, ResumeThread, THREAD_SUSPEND_RESUME,
};

pub struct Family(OwnedHandle);

impl Family {
    /// The program starts suspended, so that it can't start another before it is in the job.
    pub fn start(command: &mut Command) -> io::Result<(Child, Self)> {
        // SAFETY: both pointers may be null. The handle is checked, and nothing else owns it.
        let job = unsafe { own(CreateJobObjectW(null(), null())) }?;
        // Without CREATE_NO_WINDOW, a console window would appear for each program.
        let mut child = command
            .creation_flags(CREATE_SUSPENDED | CREATE_NO_WINDOW)
            .spawn()?;
        // SAFETY: both handles are open.
        let joined =
            unsafe { AssignProcessToJobObject(job.as_raw_handle(), child.as_raw_handle()) };
        let started = match joined {
            0 => Err(io::Error::last_os_error()),
            _ => resume(child.id()),
        };
        if let Err(e) = started {
            let _ = child.kill();
            let _ = child.wait();
            return Err(e);
        }
        Ok((child, Self(job)))
    }

    pub fn kill(&self) {
        // SAFETY: the handle is open.
        unsafe { TerminateJobObject(self.0.as_raw_handle(), 1) };
    }
}

/// Lets a suspended process run. It has one thread until then, whose handle `Command` doesn't give.
fn resume(process: u32) -> io::Result<()> {
    // SAFETY: the handles are checked, and nothing else owns them. The entry has the size it says.
    unsafe {
        let threads = own(CreateToolhelp32Snapshot(TH32CS_SNAPTHREAD, 0))?;
        let mut entry = THREADENTRY32 {
            dwSize: size_of::<THREADENTRY32>() as u32,
            ..Default::default()
        };
        let mut more = Thread32First(threads.as_raw_handle(), &mut entry);
        while more != 0 {
            if entry.th32OwnerProcessID == process {
                let thread = own(OpenThread(THREAD_SUSPEND_RESUME, 0, entry.th32ThreadID))?;
                return match ResumeThread(thread.as_raw_handle()) {
                    u32::MAX => Err(io::Error::last_os_error()),
                    _ => Ok(()),
                };
            }
            more = Thread32Next(threads.as_raw_handle(), &mut entry);
        }
    }
    Err(io::Error::other("the program has no thread to start"))
}

/// # Safety
/// `handle` is the result of a call that just failed, or a handle that nothing else owns.
unsafe fn own(handle: HANDLE) -> io::Result<OwnedHandle> {
    if handle.is_null() || handle == INVALID_HANDLE_VALUE {
        return Err(io::Error::last_os_error());
    }
    // SAFETY: promised by the caller.
    Ok(unsafe { OwnedHandle::from_raw_handle(handle) })
}

/// Not `/`, which is another folder on each drive.
pub fn neutral_directory() -> PathBuf {
    std::env::var_os("SystemRoot").map_or_else(|| r"C:\".into(), PathBuf::from)
}

/// The kinds of file that Windows starts as programs, in the order it looks for them.
const PROGRAMS: [&str; 4] = ["com", "exe", "bat", "cmd"];

pub fn file_names(program: &str) -> Vec<String> {
    PROGRAMS.map(|kind| format!("{program}.{kind}")).into()
}

pub fn is_executable(path: &Path) -> bool {
    let kind = path.extension().unwrap_or_default();
    PROGRAMS.iter().any(|p| kind.eq_ignore_ascii_case(p)) && path.is_file()
}
