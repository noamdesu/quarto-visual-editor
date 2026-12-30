//! Reading and writing .qmd files.

use std::io;
use std::path::{Path, PathBuf};

use serde::Serialize;
use sha2::{Digest, Sha256};

use crate::files;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Opened {
    pub path: PathBuf,
    /// Everything in the file, including any byte order mark and its own line endings.
    pub text: String,
    pub hash: String,
    /// The YAML files the document inherits settings from, outermost first.
    pub project_metadata: Vec<String>,
}

pub fn open(path: &Path) -> io::Result<Opened> {
    let bytes = read(path)?;
    let hash = hash(&bytes);
    let text = String::from_utf8(bytes)
        .map_err(|_| io::Error::other("this file is not UTF-8 text, so it can't be edited here"))?;
    Ok(Opened {
        path: path.into(),
        text,
        hash,
        project_metadata: project_metadata(path),
    })
}

/// The nearest `_quarto.yml`, then the `_metadata.yml` of each folder from there down to the
/// document's. Without a project only the document's own folder counts, as in Quarto. A file
/// that can't be read is left out: the document can be edited without it.
fn project_metadata(path: &Path) -> Vec<String> {
    let yaml = |folder: &Path, name: &str| {
        let file = ["yml", "yaml"]
            .map(|extension| folder.join(format!("{name}.{extension}")))
            .into_iter()
            .find(|file| file.is_file())?;
        String::from_utf8(read(&file).ok()?).ok()
    };
    let is_project = |folder: &Path| {
        ["_quarto.yml", "_quarto.yaml"]
            .iter()
            .any(|name| folder.join(name).is_file())
    };
    let folders: Vec<&Path> = path.ancestors().skip(1).collect();
    let root = folders.iter().position(|folder| is_project(folder));
    let settings = root.and_then(|at| yaml(folders[at], "_quarto"));
    let inner = &folders[..folders.len().min(root.unwrap_or(0) + 1)];
    settings
        .into_iter()
        .chain(inner.iter().rev().filter_map(|f| yaml(f, "_metadata")))
        .collect()
}

/// Replaces the document atomically and returns the new hash. Refuses unless what is on
/// disk still has the hash `expected`; `None` means there must be no file there yet.
pub fn save(path: &Path, text: &str, expected: Option<&str>) -> io::Result<String> {
    files::replace(path, text.as_bytes(), || {
        let current = match read(path) {
            Ok(bytes) => Some(hash(&bytes)),
            Err(e) if e.kind() == io::ErrorKind::NotFound => None,
            Err(e) => return Err(e),
        };
        if current.as_deref() == expected {
            Ok(())
        } else {
            Err(io::Error::other(
                "not saved, because this file was changed outside the editor",
            ))
        }
    })?;
    Ok(hash(text.as_bytes()))
}

fn read(path: &Path) -> io::Result<Vec<u8>> {
    // Reading a pipe or a device could wait forever.
    if !std::fs::metadata(path)?.is_file() {
        return Err(io::Error::other("this is not a file"));
    }
    std::fs::read(path)
}

fn hash(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}
