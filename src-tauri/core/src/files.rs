//! Replacing a file so that a failure at any point leaves the previous one intact.

use std::fs::OpenOptions;
use std::io::{self, Write};
use std::path::Path;

use serde::{Serialize, de::DeserializeOwned};
#[cfg(windows)]
use sha2::{Digest, Sha256};
use tempfile::NamedTempFile;

/// Reads one of the app's own files. A missing one means defaults. A damaged one is an error,
/// so that saving can't silently replace it.
pub fn read_json<T: DeserializeOwned + Default>(path: &Path) -> io::Result<T> {
    match std::fs::read(path) {
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(io::Error::other),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(T::default()),
        Err(e) => Err(e),
    }
}

/// Writes one of the app's own files, whatever is there.
pub fn write_json(path: &Path, value: &impl Serialize) -> io::Result<()> {
    let mut bytes = serde_json::to_vec_pretty(value).map_err(io::Error::other)?;
    bytes.push(b'\n');
    replace(path, &bytes, |_| Ok(()))
}

/// Writes a temporary file beside `path`, then puts it in the place of `path`. A symlink
/// keeps pointing where it did. `check` looks at the file about to be replaced, once the
/// new content is safely on disk; an error from it cancels the write. On Linux it runs
/// again on the file that was in fact replaced, which comes back if it is refused.
pub fn replace(
    path: &Path,
    bytes: &[u8],
    mut check: impl FnMut(&Path) -> io::Result<()>,
) -> io::Result<()> {
    let existing = match path.canonicalize() {
        Ok(target) => Some(target),
        Err(e) if e.kind() == io::ErrorKind::NotFound && !path.is_symlink() => None,
        Err(e) => return Err(e),
    };
    let target = existing.as_deref().unwrap_or(path);
    let dir = target
        .parent()
        .ok_or_else(|| io::Error::other("this path has no folder"))?;

    let mut temp = tempfile::Builder::new();
    temp.prefix(".qve-");
    #[cfg(unix)]
    let shared: std::fs::Permissions = std::os::unix::fs::PermissionsExt::from_mode(0o666);
    #[cfg(unix)]
    temp.permissions(shared); // The umask narrows this, as for any new file.
    let mut temp = temp.tempfile_in(dir)?;
    if existing.is_some() {
        // A rename would replace even a read-only file, so ask for write access first.
        let current = OpenOptions::new().write(true).open(target)?;
        temp.as_file()
            .set_permissions(current.metadata()?.permissions())?;
    }
    temp.write_all(bytes)?;
    temp.as_file().sync_all()?;
    // Where files can't be exchanged, this still keeps two windows, or two copies of the app, from replacing
    // each other's version. A file system without locks is no reason to refuse to save.
    #[cfg(unix)]
    let folder = std::fs::File::open(dir).inspect(|d| drop(d.lock()));
    #[cfg(windows)]
    let _turn = Turn::take(target);
    check(target)?;
    if existing.is_none() {
        temp.persist_noclobber(target)?;
    } else if !swap(&mut temp, target, bytes, &mut check)? {
        // Nothing here replaces a file only if it is unchanged, so a change in the instant
        // since `check` is lost.
        temp.persist(target)?;
    }
    // Makes the rename itself survive a power cut. The file is already in place, so
    // a file system that can't do this is no reason to report a failed save.
    #[cfg(unix)]
    let _ = folder.and_then(|d| d.sync_all());
    Ok(())
}

/// Windows can't lock a folder, so each file has a mutex that every copy of the app the writer runs knows by the same name.
#[cfg(windows)]
struct Turn(std::os::windows::io::OwnedHandle);

#[cfg(windows)]
impl Turn {
    /// Waits for the file's mutex. It also comes free when the program that holds it ends.
    fn take(target: &Path) -> Option<Self> {
        use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle};
        use windows_sys::Win32::System::Threading::{CreateMutexW, INFINITE, WaitForSingleObject};
        // A mutex's name can't hold a backslash or be as long as a path.
        let hash = Sha256::digest(target.as_os_str().as_encoded_bytes());
        let name = format!(
            "Local\\quarto-visual-editor-{}\0",
            hash.iter().map(|b| format!("{b:02x}")).collect::<String>()
        );
        let name: Vec<u16> = name.encode_utf16().collect();
        // SAFETY: the name ends in a null and outlives the call. The handle is checked, and nothing else owns it.
        unsafe {
            let mutex = CreateMutexW(std::ptr::null(), 0, name.as_ptr());
            if mutex.is_null() {
                return None;
            }
            let mutex = OwnedHandle::from_raw_handle(mutex);
            WaitForSingleObject(mutex.as_raw_handle(), INFINITE);
            Some(Self(mutex))
        }
    }
}

#[cfg(windows)]
impl Drop for Turn {
    fn drop(&mut self) {
        use std::os::windows::io::AsRawHandle;
        // SAFETY: the handle is open, and this thread has waited for the mutex.
        unsafe { windows_sys::Win32::System::Threading::ReleaseMutex(self.0.as_raw_handle()) };
    }
}

/// Exchanges the two files in one step, so that whatever another program wrote until then
/// is still there to be checked. False if this file system can't.
///
/// One gap is left: a program that opened the old file before the exchange and writes to it
/// after `check` has read it. Its writes go to a file that is about to be deleted.
#[cfg(target_os = "linux")]
fn swap(
    temp: &mut NamedTempFile,
    target: &Path,
    bytes: &[u8],
    check: &mut impl FnMut(&Path) -> io::Result<()>,
) -> io::Result<bool> {
    if let Err(e) = exchange(temp.path(), target) {
        return match e.raw_os_error() {
            Some(libc::EINVAL | libc::ENOSYS | libc::EOPNOTSUPP) => Ok(false),
            // If the file has just gone, `check` says so in its own words.
            _ => check(target).and(Err(e)),
        };
    }
    let Err(refusal) = check(temp.path()) else {
        return Ok(true);
    };
    // Put theirs back. If something else than what was last put there comes out, it was
    // written in the meantime, so it is the newest and goes back in turn.
    let mut placed = Some(bytes.to_vec());
    loop {
        let newest = content(temp.path());
        if let Err(e) = exchange(temp.path(), target) {
            // Their version may now exist only here, so it must not be deleted.
            temp.disable_cleanup(true);
            let kept = temp.path().display();
            return Err(io::Error::other(format!(
                "{refusal}, and the changed version could not be put back ({e}). It is in {kept}"
            )));
        }
        if content(temp.path()) == placed {
            return Err(refusal);
        }
        placed = newest;
    }
}

#[cfg(not(target_os = "linux"))]
fn swap(
    _: &mut NamedTempFile,
    _: &Path,
    _: &[u8],
    _: &mut impl FnMut(&Path) -> io::Result<()>,
) -> io::Result<bool> {
    Ok(false)
}

#[cfg(target_os = "linux")]
fn content(path: &Path) -> Option<Vec<u8>> {
    // Reading a pipe or a device could wait forever.
    let is_file = std::fs::symlink_metadata(path).is_ok_and(|m| m.is_file());
    is_file.then(|| std::fs::read(path).ok()).flatten()
}

#[cfg(target_os = "linux")]
fn exchange(a: &Path, b: &Path) -> io::Result<()> {
    use std::ffi::CString;
    use std::os::unix::ffi::OsStrExt;
    let a = CString::new(a.as_os_str().as_bytes())?;
    let b = CString::new(b.as_os_str().as_bytes())?;
    let (here, flags) = (libc::AT_FDCWD, libc::RENAME_EXCHANGE);
    // SAFETY: both are strings that end in a null byte and outlive the call.
    match unsafe { libc::renameat2(here, a.as_ptr(), here, b.as_ptr(), flags) } {
        0 => Ok(()),
        _ => Err(io::Error::last_os_error()),
    }
}
