//! Reading and writing .qmd files.

use std::ffi::OsStr;
use std::io;
use std::path::{Path, PathBuf};

use serde::Serialize;
use sha2::{Digest, Sha256};

use crate::files;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Opened {
    pub path: PathBuf,
    /// The file's name alone, for showing. The window never works it out of the path.
    pub name: String,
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
        name: name_of(path),
        text,
        hash,
        project_metadata: project_metadata(path),
    })
}

/// The absolute path a command line argument names, for an app started in the folder `from`.
/// Paths reach the editor window as text, so one that isn't valid Unicode is refused.
pub fn from_command_line(from: &Path, arg: &OsStr) -> Result<String, String> {
    let path = without_dots(from.join(arg));
    path.into_os_string().into_string().map_err(|path| {
        let shown = path.display();
        format!("{shown}: this file's name is not valid Unicode")
    })
}

/// `..` would hide which folders the document is in. A missing folder is reported when the file is opened.
#[cfg(unix)]
fn without_dots(path: PathBuf) -> PathBuf {
    use std::path::Component;
    let path: PathBuf = path.components().collect();
    if path.components().any(|part| part == Component::ParentDir)
        && let (Some(name), Some(folder)) = (path.file_name(), path.parent())
        && let Ok(folder) = folder.canonicalize()
    {
        return folder.join(name);
    }
    path
}

/// Windows itself takes `..` away before it looks for a file. A canonical path would start with `\\?\`,
/// which nobody can read.
#[cfg(windows)]
fn without_dots(path: PathBuf) -> PathBuf {
    std::path::absolute(&path).unwrap_or(path)
}

/// The nearest `_quarto.yml`, then the `_metadata.yml` of each folder from there down to the
/// document's. Without a project only the document's own folder counts, as in Quarto. A file
/// that can't be read is left out: the document can be edited without it.
fn project_metadata(path: &Path) -> Vec<String> {
    let find = |folder: &Path, name: &str| {
        ["yml", "yaml"]
            .map(|extension| folder.join(format!("{name}.{extension}")))
            .into_iter()
            .find(|file| file.is_file())
    };
    let yaml = |folder: &Path, name: &str| String::from_utf8(read(&find(folder, name)?).ok()?).ok();
    let folders: Vec<&Path> = path.ancestors().skip(1).collect();
    let root = folders
        .iter()
        .position(|folder| find(folder, "_quarto").is_some());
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
    files::replace(path, text.as_bytes(), |path| {
        let refuse = |why: &str| Err(io::Error::other(format!("not saved, because {why}")));
        let bytes = match read(path) {
            Err(e) if e.kind() == io::ErrorKind::NotFound => {
                return match expected {
                    None => Ok(()),
                    Some(_) => refuse("this file no longer exists"),
                };
            }
            read => read?,
        };
        if expected == Some(&hash(&bytes)) {
            Ok(())
        } else if std::str::from_utf8(&bytes).is_ok() {
            refuse("this file was changed outside the editor")
        } else {
            refuse("this file was changed outside the editor and is not UTF-8 text any more")
        }
    })?;
    Ok(hash(text.as_bytes()))
}

/// What a save under a new name would meet.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Target {
    /// The chosen path, with `.qmd` added if it was missing.
    pub path: PathBuf,
    /// The name alone, for showing.
    pub name: String,
    /// Whether it was added, so that whoever chose the path hasn't seen this one.
    pub renamed: bool,
    /// The hash of the file that is already there.
    pub hash: Option<String>,
    /// Whether that file is the document's present one, by whatever name.
    pub is_current: bool,
}

pub fn save_target(chosen: &Path, current: Option<&Path>) -> io::Result<Target> {
    let renamed = !is_document(chosen);
    let mut path = chosen.as_os_str().to_owned();
    if renamed {
        path.push(".qmd");
    }
    let path = PathBuf::from(path);
    let hash = hash_of(&path)?;
    let is_current = hash.is_some()
        && current
            .and_then(|current| current.canonicalize().ok())
            .is_some_and(|current| path.canonicalize().is_ok_and(|path| path == current));
    Ok(Target {
        name: name_of(&path),
        path,
        renamed,
        hash,
        is_current,
    })
}

fn name_of(path: &Path) -> String {
    let name = path.file_name().unwrap_or(path.as_os_str());
    name.to_string_lossy().into_owned()
}

pub fn is_document(path: &Path) -> bool {
    path.extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("qmd"))
}

/// `None` if there is no file.
fn hash_of(path: &Path) -> io::Result<Option<String>> {
    match read(path) {
        Ok(bytes) => Ok(Some(hash(&bytes))),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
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
