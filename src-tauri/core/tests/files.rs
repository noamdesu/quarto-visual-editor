//! Replacing a file while another program changes it.
#![cfg(target_os = "linux")]

use std::io;
use std::path::Path;

use qve_core::files;
use tempfile::TempDir;

/// Accepts only a file that still says `expected`, then lets another program act: the
/// moment between the last look at the file and the write.
fn replace(path: &Path, expected: &str, mut others: Vec<Box<dyn FnOnce()>>) -> io::Result<()> {
    files::replace(path, "שלי".as_bytes(), |file| {
        let found = std::fs::read_to_string(file)?;
        if !others.is_empty() {
            others.remove(0)();
        }
        if found == expected {
            Ok(())
        } else {
            Err(io::Error::other("changed"))
        }
    })
}

fn names(dir: &TempDir) -> Vec<String> {
    let entries = std::fs::read_dir(dir.path()).unwrap();
    entries
        .map(|e| e.unwrap().file_name().into_string().unwrap())
        .collect()
}

#[test]
fn a_change_between_the_check_and_the_write_survives() {
    for (name, theirs) in [("פרק.qmd", "שונה"), ("فصل.qmd", "مختلف")] {
        // Written in place, and put in place by a rename as many editors do.
        for renamed in [false, true] {
            let dir = TempDir::new().unwrap();
            let path = dir.path().join(name);
            std::fs::write(&path, "opened").unwrap();
            let target = path.clone();
            let change = Box::new(move || {
                if renamed {
                    let new = target.with_extension("new");
                    std::fs::write(&new, theirs).unwrap();
                    std::fs::rename(new, target).unwrap();
                } else {
                    std::fs::write(target, theirs).unwrap();
                }
            });
            replace(&path, "opened", vec![change]).unwrap_err();
            assert_eq!(std::fs::read_to_string(&path).unwrap(), theirs);
            assert_eq!(names(&dir), [name]);
        }
    }
}

#[test]
fn of_several_changes_the_last_one_survives() {
    for (name, first, last) in [("פרק.qmd", "ראשון", "אחרון"), ("فصل.qmd", "أول", "أخير")]
    {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join(name);
        std::fs::write(&path, "opened").unwrap();
        let write = |text: &'static str| -> Box<dyn FnOnce()> {
            let path = path.clone();
            Box::new(move || std::fs::write(path, text).unwrap())
        };
        replace(&path, "opened", vec![write(first), write(last)]).unwrap_err();
        assert_eq!(std::fs::read_to_string(&path).unwrap(), last);
        assert_eq!(names(&dir), [name]);
    }
}

#[test]
fn a_file_deleted_between_the_check_and_the_write_stays_deleted() {
    for name in ["פרק.qmd", "فصل.qmd"] {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join(name);
        std::fs::write(&path, "opened").unwrap();
        let target = path.clone();
        let delete = Box::new(move || std::fs::remove_file(target).unwrap());
        replace(&path, "opened", vec![delete]).unwrap_err();
        assert!(names(&dir).is_empty());
    }
}
