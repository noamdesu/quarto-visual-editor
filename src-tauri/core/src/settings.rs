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
    pub fn load(file: &Path) -> io::Result<Self> {
        files::read_json(file)
    }

    pub fn save(&self, file: &Path) -> io::Result<()> {
        let dir = file
            .parent()
            .ok_or_else(|| io::Error::other("settings path has no parent"))?;
        std::fs::create_dir_all(dir)?;
        files::write_json(file, self)
    }
}
