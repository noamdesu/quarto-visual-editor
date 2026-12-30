//! App-side settings. Never written into a document.

use std::io;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::files;

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    /// Takes precedence over PATH when set (PDF-01.AC10).
    pub quarto_path: Option<PathBuf>,
}

impl Settings {
    /// A missing file means defaults. A damaged file is an error, so that saving
    /// can't silently replace it.
    pub fn load(file: &Path) -> io::Result<Self> {
        match std::fs::read(file) {
            Ok(bytes) => serde_json::from_slice(&bytes).map_err(io::Error::other),
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(Self::default()),
            Err(e) => Err(e),
        }
    }

    pub fn save(&self, file: &Path) -> io::Result<()> {
        let dir = file
            .parent()
            .ok_or_else(|| io::Error::other("settings path has no parent"))?;
        std::fs::create_dir_all(dir)?;
        let mut bytes = serde_json::to_vec_pretty(self).map_err(io::Error::other)?;
        bytes.push(b'\n');
        files::replace(file, &bytes, |_| Ok(()))
    }
}
