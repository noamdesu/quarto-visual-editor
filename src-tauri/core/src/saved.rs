//! The record of files saved in the app. Later it tells the user's own documents from
//! unfamiliar ones before any code runs, so it may miss a file but never claim one wrongly.

use std::collections::BTreeMap;
use std::fs::OpenOptions;
use std::io;
use std::path::Path;

use crate::files;

/// Records that `path` was just saved with content that has this hash. The file is found by its
/// canonical path. One that anything else has written since has another hash.
pub fn record(record: &Path, path: &Path, hash: &str) -> io::Result<()> {
    let path = path.canonicalize()?;
    let path = path
        .to_str()
        .ok_or_else(|| io::Error::other("the file's full path is not valid Unicode"))?;
    let dir = record
        .parent()
        .ok_or_else(|| io::Error::other("the record has no folder"))?;
    std::fs::create_dir_all(dir)?;
    // Another window, or the app started twice, may be recording too. The lock goes with the file.
    let lock = OpenOptions::new()
        .create(true)
        .truncate(false)
        .write(true)
        .open(record.with_extension("lock"))?;
    lock.lock()?;
    let mut saved: BTreeMap<String, String> = match std::fs::read(record) {
        // A damaged record is an error, so that it isn't silently replaced.
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(io::Error::other)?,
        Err(e) if e.kind() == io::ErrorKind::NotFound => BTreeMap::new(),
        Err(e) => return Err(e),
    };
    saved.insert(path.into(), hash.into());
    let mut bytes = serde_json::to_vec_pretty(&saved).map_err(io::Error::other)?;
    bytes.push(b'\n');
    files::replace(record, &bytes, |_| Ok(()))
}
