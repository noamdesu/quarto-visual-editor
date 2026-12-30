//! Replacing a file so that a failure at any point leaves the previous one intact.

use std::fs::{File, OpenOptions, Permissions};
use std::io::{self, Write};
use std::path::Path;

/// Writes a temporary file beside `path`, then renames it over `path`. A symlink keeps
/// pointing where it did. `check` runs last, once the new content is safely on disk;
/// an error from it cancels the write.
pub fn replace(
    path: &Path,
    bytes: &[u8],
    check: impl FnOnce() -> io::Result<()>,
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
    let shared: Permissions = std::os::unix::fs::PermissionsExt::from_mode(0o666);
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
    check()?;
    // No portable call replaces a file only if it is unchanged, so a change in the instant
    // since `check` is lost. A new file has no such gap.
    if existing.is_some() {
        temp.persist(target)?;
    } else {
        temp.persist_noclobber(target)?;
    }
    // Makes the rename itself survive a power cut. The file is already in place, so
    // a file system that can't do this is no reason to report a failed save.
    #[cfg(unix)]
    let _ = File::open(dir).and_then(|d| d.sync_all());
    Ok(())
}
