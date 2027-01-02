//! Opening and saving documents through the tool surface.

use std::path::{Path, PathBuf};

use qve_core::document::from_command_line;
use qve_core::tools::{self, Context};
use serde_json::{Value, json};
use tempfile::TempDir;

fn call(name: &str, args: Value) -> Result<Value, String> {
    call_recording(None, name, args)
}

/// As the app calls the tools: with a record of the files it saves.
fn call_recording(record: Option<&Path>, name: &str, args: Value) -> Result<Value, String> {
    let context = Context {
        settings_file: "/nonexistent/settings.json".into(),
        fonts_dir: "/nonexistent".into(),
        saved_files: record.map(Into::into),
    };
    tools::call(&context, name, &args)
}

fn file(dir: &TempDir, name: &str, bytes: &[u8]) -> PathBuf {
    let path = dir.path().join(name);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(&path, bytes).unwrap();
    path
}

#[test]
fn opening_returns_the_exact_text_and_its_sha256() {
    let dir = TempDir::new().unwrap();
    for (folder, name) in [("מחקר", "פרק א.qmd"), ("بحث", "فصل١.qmd")] {
        let path = file(
            &dir,
            &format!("{folder}/{name}"),
            "\u{feff}abc\r\nשָׁלוֹם مرحبًا \u{200f}\t \r\n".as_bytes(),
        );
        let opened = call("document_open", json!({ "path": path })).unwrap();
        assert_eq!(opened["path"], json!(path));
        assert_eq!(opened["name"], name);
        assert_eq!(opened["text"], "\u{feff}abc\r\nשָׁלוֹם مرحبًا \u{200f}\t \r\n");
    }
    // The published SHA-256 test vector for "abc".
    let path = file(&dir, "abc.qmd", b"abc");
    assert_eq!(
        call("document_open", json!({ "path": path })).unwrap()["hash"],
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
}

fn open(path: &Path) -> Value {
    call("document_open", json!({ "path": path })).unwrap()
}

#[test]
fn opening_brings_the_metadata_the_document_inherits_outermost_first() {
    for name in ["פרק.qmd", "فصل.qmd"] {
        let dir = TempDir::new().unwrap();
        let inherited = |path: &Path| open(path)["projectMetadata"].clone();
        let path = file(&dir, &format!("a/b/{name}"), b"x");
        assert_eq!(inherited(&path), json!([]));

        // Outside a project, only the document's own folder counts.
        file(&dir, "a/_metadata.yml", b"lang: ur");
        file(&dir, "a/b/_metadata.yaml", b"dir: rtl");
        assert_eq!(inherited(&path), json!(["dir: rtl"]));

        file(&dir, "_quarto.yml", b"lang: fa");
        file(&dir, "a/_quarto.yaml", "lang: he # עברית عربية".as_bytes());
        let layers = json!(["lang: he # עברית عربية", "lang: ur", "dir: rtl"]);
        assert_eq!(inherited(&path), layers, "the nearest project");

        // Of the two spellings Quarto takes .yml. One that can't be read must not keep the document closed.
        file(&dir, "a/_quarto.yml", b"lang: ar");
        file(&dir, "a/_metadata.yml", b"caf\xe9");
        assert_eq!(inherited(&path), json!(["lang: ar", "dir: rtl"]));
    }
}

fn save(path: &Path, text: &Value, expected: &Value) -> Result<Value, String> {
    call(
        "document_save",
        json!({ "path": path, "text": text, "expectedHash": expected }),
    )
}

/// The names of everything in a folder, to catch leftover temporary files.
fn names(dir: &Path) -> Vec<String> {
    let mut names: Vec<String> = std::fs::read_dir(dir)
        .unwrap()
        .map(|e| e.unwrap().file_name().into_string().unwrap())
        .collect();
    names.sort();
    names
}

#[test]
fn every_corpus_file_opens_and_saves_byte_for_byte() {
    let corpus = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../fixtures/corpus");
    let names = names(&corpus);
    assert!(names.len() >= 30, "only {} files", names.len());
    for folder in ["מחקר", "بحث"] {
        let dir = TempDir::new().unwrap();
        for name in &names {
            let original = std::fs::read(corpus.join(name)).unwrap();
            let path = file(&dir, &format!("{folder}/{name}"), &original);
            let opened = open(&path);
            let saved = save(&path, &opened["text"], &opened["hash"]).unwrap();
            assert_eq!(std::fs::read(&path).unwrap(), original, "{name}");
            assert_eq!(saved["hash"], opened["hash"], "{name}");
        }
    }
}

#[test]
fn saving_again_uses_the_hash_the_last_save_returned() {
    let dir = TempDir::new().unwrap();
    let path = file(&dir, "פרק.qmd", "ישן".as_bytes());
    let first = save(&path, &json!("חדש"), &open(&path)["hash"]).unwrap();
    save(&path, &json!("جديد"), &first["hash"]).unwrap();
    assert_eq!(std::fs::read_to_string(&path).unwrap(), "جديد");
    assert_eq!(names(dir.path()), ["פרק.qmd"]);
}

#[test]
fn saving_refuses_a_file_that_no_longer_matches() {
    let dir = TempDir::new().unwrap();
    for name in ["פרק.qmd", "فصل.qmd"] {
        let path = file(&dir, name, b"opened");
        let hash = open(&path)["hash"].clone();
        std::fs::write(&path, "שונה مختلف").unwrap();
        let error = save(&path, &json!("mine"), &hash).unwrap_err();
        assert!(error.contains("changed"), "{error}");
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "שונה مختلف");

        // This version can't be opened for a comparison, so the refusal has to say why.
        std::fs::write(&path, b"caf\xe9").unwrap();
        let error = save(&path, &json!("mine"), &hash).unwrap_err();
        assert!(
            error.contains("changed") && error.contains("UTF-8"),
            "{error}"
        );
        assert_eq!(std::fs::read(&path).unwrap(), b"caf\xe9");

        std::fs::remove_file(&path).unwrap();
        let error = save(&path, &json!("mine"), &hash).unwrap_err();
        assert!(error.contains("no longer exists"), "{error}");
        assert!(!path.exists(), "a deleted file must not come back silently");
    }
}

#[test]
fn without_an_expected_hash_saving_only_creates() {
    let dir = TempDir::new().unwrap();
    for name in ["חדש.qmd", "جديد.qmd"] {
        let path = dir.path().join(name);
        save(&path, &json!("ראשון أول"), &Value::Null).unwrap();
        save(&path, &json!("second"), &Value::Null).unwrap_err();
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "ראשון أول");
    }
}

#[test]
fn only_absolute_qmd_text_files_are_touched() {
    let dir = TempDir::new().unwrap();
    let notes = file(&dir, "הערות.txt", b"private");
    let latin1 = file(&dir, "قديم.qmd", b"caf\xe9");
    let folder = dir.path().join("תיקייה.qmd");
    std::fs::create_dir(&folder).unwrap();
    for path in [&notes, &latin1, &folder, Path::new("relative.qmd")] {
        call("document_open", json!({ "path": path })).unwrap_err();
    }
    save(&notes, &json!("x"), &Value::Null).unwrap_err();
    assert_eq!(std::fs::read(&notes).unwrap(), b"private");
}

#[cfg(unix)]
#[test]
fn saving_keeps_permissions_and_links() {
    use std::os::unix::fs::{PermissionsExt, symlink};
    for name in ["פרק.qmd", "فصل.qmd"] {
        let dir = TempDir::new().unwrap();
        let path = file(&dir, &format!("real/{name}"), b"old");
        std::fs::set_permissions(&path, PermissionsExt::from_mode(0o640)).unwrap();
        let link = dir.path().join("קישור.qmd");
        symlink(&path, &link).unwrap();
        save(&link, &json!("new"), &open(&link)["hash"]).unwrap();
        assert!(link.is_symlink());
        assert_eq!(std::fs::read(&path).unwrap(), b"new");
        let mode = || path.metadata().unwrap().permissions().mode() & 0o777;
        assert_eq!(mode(), 0o640);

        // A link to a file that is gone stays a link.
        std::fs::remove_file(&path).unwrap();
        save(&link, &json!("new"), &Value::Null).unwrap_err();
        assert!(link.is_symlink());
    }
}

#[test]
fn saving_respects_read_only() {
    for name in ["פרק.qmd", "فصل.qmd"] {
        let dir = TempDir::new().unwrap();
        let path = file(&dir, name, b"old");
        let writable = path.metadata().unwrap().permissions();
        let mut read_only = writable.clone();
        read_only.set_readonly(true);
        std::fs::set_permissions(&path, read_only).unwrap();
        save(&path, &json!("new"), &open(&path)["hash"]).unwrap_err();
        assert_eq!(std::fs::read(&path).unwrap(), b"old");
        assert_eq!(names(dir.path()), [name], "no temporary file is left");
        std::fs::set_permissions(&path, writable).unwrap();
        save(&path, &json!("new"), &open(&path)["hash"]).unwrap();
        assert_eq!(std::fs::read(&path).unwrap(), b"new");
    }
}

/// A real failure part way through: the kernel stops the server's writes at 64 KiB.
#[cfg(unix)]
#[test]
fn a_write_that_fails_part_way_leaves_the_previous_file() {
    use std::io::Write;
    use std::os::unix::process::CommandExt;
    use std::process::{Command, Stdio};

    for name in ["פרק.qmd", "فصل.qmd"] {
        let dir = TempDir::new().unwrap();
        let path = file(&dir, name, "המקור الأصل".as_bytes());
        let mut command = Command::new(env!("CARGO_BIN_EXE_qve-mcp"));
        command
            .args(["--settings", "/nonexistent", "--fonts", "/nonexistent"])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped());
        // SAFETY: both calls are async-signal-safe and touch only the child.
        unsafe {
            command.pre_exec(|| {
                let limit = libc::rlimit {
                    rlim_cur: 65536,
                    rlim_max: 65536,
                };
                libc::signal(libc::SIGXFSZ, libc::SIG_IGN);
                libc::setrlimit(libc::RLIMIT_FSIZE, &limit);
                Ok(())
            });
        }
        let mut server = command.spawn().unwrap();
        let request = json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {
            "name": "document_save",
            "arguments": { "path": path, "text": "ש".repeat(100_000), "expectedHash": open(&path)["hash"] },
        } });
        writeln!(server.stdin.take().unwrap(), "{request}").unwrap();
        let out = server.wait_with_output().unwrap();
        let reply: Value = serde_json::from_slice(&out.stdout).unwrap();
        assert_eq!(reply["result"]["isError"], true, "{reply}");
        assert!(reply.to_string().contains("too large"), "{reply}");
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "המקור الأصل");
        assert_eq!(names(dir.path()), [name], "no temporary file is left");
    }
}

#[test]
fn a_command_line_path_starts_from_the_folder_the_app_was_started_in() {
    let dir = TempDir::new().unwrap();
    for (folder, name) in [("מחקר א", "פרק א.qmd"), ("بحث", "فصل١.qmd")] {
        let path = file(&dir, &format!("{folder}/{name}"), b"x");
        let inner = dir.path().join(folder).join("b");
        std::fs::create_dir(&inner).unwrap();
        let resolve =
            |from: &Path, arg: &str| from_command_line(from, arg.as_ref()).map(PathBuf::from);
        assert_eq!(resolve(path.parent().unwrap(), name), Ok(path.clone()));
        let dotted = format!("./{folder}/./{name}");
        assert_eq!(resolve(dir.path(), &dotted), Ok(path.clone()));
        assert_eq!(resolve(&inner, path.to_str().unwrap()), Ok(path.clone()));

        // Settings are inherited from the real folders above the file, not from the ones passed on the way.
        file(&dir, &format!("{folder}/b/_metadata.yml"), b"lang: fa");
        let up = resolve(&inner, &format!("../{name}")).unwrap();
        assert_eq!(up.canonicalize().unwrap(), path.canonicalize().unwrap());
        assert_eq!(open(&up)["path"], json!(up));
        assert_eq!(open(&up)["projectMetadata"], json!([]));
        assert!(!up.to_str().unwrap().contains(".."), "{up:?}");
        // The long form that Windows gives for a canonical path is no path to show.
        assert!(!up.to_str().unwrap().starts_with(r"\\?\"), "{up:?}");

        // A missing file keeps its full path, for the message.
        let missing = resolve(dir.path(), &format!("אין/../{name}")).unwrap();
        let error = call("document_open", json!({ "path": missing })).unwrap_err();
        let shown = error.starts_with(dir.path().to_str().unwrap());
        assert!(error.contains(name) && shown, "{error}");
    }
}

#[cfg(unix)]
#[test]
fn a_command_line_path_that_is_not_unicode_is_refused_by_name() {
    use std::ffi::OsStr;
    use std::os::unix::ffi::OsStrExt;
    let mut arg = "פרק فصل ".as_bytes().to_vec();
    arg.extend(b"\xe9.qmd");
    let error = from_command_line(Path::new("/work"), OsStr::from_bytes(&arg)).unwrap_err();
    assert_eq!(
        error,
        "/work/פרק فصل \u{fffd}.qmd: this file's name is not valid Unicode"
    );
}

/// Two windows with the same document, saving at the same moment.
#[test]
fn of_two_saves_at_once_only_one_wins() {
    for name in ["פרק.qmd", "فصل.qmd"] {
        let dir = TempDir::new().unwrap();
        for round in 0..50 {
            let path = file(&dir, name, format!("{round}").as_bytes());
            let hash = open(&path)["hash"].clone();
            let start = std::sync::Barrier::new(2);
            let texts = ["ראשון", "ثانٍ"].map(|text| json!(text));
            let saved = std::thread::scope(|scope| {
                texts
                    .each_ref()
                    .map(|text| {
                        scope.spawn(|| {
                            start.wait();
                            save(&path, text, &hash).is_ok()
                        })
                    })
                    .map(|thread| thread.join().unwrap())
            });
            assert_eq!(saved.iter().filter(|ok| **ok).count(), 1, "round {round}");
            let winner = usize::from(saved[1]);
            assert_eq!(open(&path)["text"], texts[winner]);
        }
    }
}

fn target(path: &Path, current: Option<&Path>) -> Result<Value, String> {
    call(
        "document_save_target",
        json!({ "path": path, "current": current }),
    )
}

#[test]
fn a_save_target_says_what_is_there_and_touches_nothing() {
    for name in ["פרק א", "فصل١"] {
        let dir = TempDir::new().unwrap();
        let path = dir.path().join(format!("{name}.qmd"));
        let answer = |hash: Value, renamed: bool, current: bool| json!({ "path": path, "name": format!("{name}.qmd"), "hash": hash, "renamed": renamed, "isCurrent": current });
        assert_eq!(
            target(&path, None).unwrap(),
            answer(Value::Null, false, false)
        );
        // A name without the extension gets one. Any other extension is part of the name.
        let bare = dir.path().join(name);
        assert_eq!(
            target(&bare, None).unwrap(),
            answer(Value::Null, true, false)
        );
        let other = target(&dir.path().join(format!("{name}.v2")), None).unwrap();
        assert_eq!(
            other["path"],
            json!(dir.path().join(format!("{name}.v2.qmd")))
        );
        assert_eq!(names(dir.path()), [""; 0]);

        std::fs::write(&path, b"abc").unwrap();
        let abc = json!("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        assert_eq!(
            target(&bare, None).unwrap(),
            answer(abc.clone(), true, false)
        );
        assert_eq!(
            target(&path, Some(&path)).unwrap(),
            answer(abc, false, true)
        );
    }
}

#[test]
fn a_save_target_knows_the_open_file_by_any_name_and_refuses_a_folder() {
    let dir = TempDir::new().unwrap();
    std::fs::create_dir(dir.path().join("sub")).unwrap();
    for name in ["פרק.qmd", "فصل.qmd"] {
        let path = file(&dir, name, b"x");
        let around = dir.path().join("sub").join("..").join(name);
        assert_eq!(target(&around, Some(&path)).unwrap()["isCurrent"], true);
        // On Windows, making a link needs a right that most users don't have.
        #[cfg(unix)]
        {
            let link = dir.path().join(format!("link-{name}"));
            std::os::unix::fs::symlink(&path, &link).unwrap();
            assert_eq!(target(&link, Some(&path)).unwrap()["isCurrent"], true);
        }
        let copy = file(&dir, &format!("copy-{name}"), b"x");
        assert_eq!(target(&copy, Some(&path)).unwrap()["isCurrent"], false);
        let folder = dir.path().join(format!("folder-{name}"));
        std::fs::create_dir(&folder).unwrap();
        target(&folder, None).unwrap_err();
    }
    target(Path::new("relative.qmd"), None).unwrap_err();
}

#[test]
fn a_file_that_appears_or_changes_after_it_was_chosen_is_not_replaced() {
    let dir = TempDir::new().unwrap();
    for name in ["פרק.qmd", "فصل.qmd"] {
        let path = dir.path().join(name);
        for there in ["appeared", "changed"] {
            let chosen = target(&path, None).unwrap();
            std::fs::write(&path, there).unwrap();
            save(&path, &json!("mine"), &chosen["hash"]).unwrap_err();
            assert_eq!(std::fs::read_to_string(&path).unwrap(), there);
        }
        let chosen = target(&path, None).unwrap();
        save(&path, &json!("mine"), &chosen["hash"]).unwrap();
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "mine");
    }
}

fn recorded(record: &Path) -> Value {
    serde_json::from_slice(&std::fs::read(record).unwrap()).unwrap()
}

#[test]
fn each_save_in_the_app_is_recorded_by_canonical_path_and_hash() {
    let dir = TempDir::new().unwrap();
    let root = dir.path().canonicalize().unwrap();
    let record = root.join("נתונים بيانات/saved-files.json");
    let save = |path: &Path, text: &str, expected: Value| {
        let args = json!({ "path": path, "text": text, "expectedHash": expected });
        call_recording(Some(&record), "document_save", args)
    };
    let abc = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
    let [hebrew, arabic] = ["פרק א.qmd", "فصل١.qmd"].map(|name| root.join(name));

    let first = save(&hebrew, "x", Value::Null).unwrap();
    assert_eq!(first["notRecorded"], Value::Null);
    assert_eq!(
        recorded(&record),
        json!({ hebrew.to_str().unwrap(): first["hash"] })
    );
    save(&hebrew, "abc", first["hash"].clone()).unwrap();
    // The folder has another name here, but the record holds the canonical one.
    std::fs::create_dir(root.join("sub")).unwrap();
    save(&root.join("sub/../فصل١.qmd"), "abc", Value::Null).unwrap();
    let both = json!({ hebrew.to_str().unwrap(): abc, arabic.to_str().unwrap(): abc });
    assert_eq!(recorded(&record), both);
    assert_eq!(
        std::fs::read(&hebrew).unwrap(),
        b"abc",
        "nothing is written to it"
    );

    // Neither a refused save, nor opening, nor looking at a file claims it.
    let outside = file(&dir, "אחר.qmd", b"abc");
    save(&outside, "mine", Value::Null).unwrap_err();
    for tool in ["document_open", "document_save_target"] {
        call_recording(Some(&record), tool, json!({ "path": outside })).unwrap();
    }
    save(&hebrew, "mine", json!("stale")).unwrap_err();
    assert_eq!(recorded(&record), both);
}

#[test]
fn a_damaged_record_is_kept_and_does_not_fail_the_save() {
    let dir = TempDir::new().unwrap();
    let record = file(&dir, "saved-files.json", b"{ damaged");
    for name in ["פרק.qmd", "فصل.qmd"] {
        let path = dir.path().join(name);
        let args = json!({ "path": path, "text": "abc", "expectedHash": null });
        let saved = call_recording(Some(&record), "document_save", args).unwrap();
        assert!(
            saved["notRecorded"]
                .as_str()
                .unwrap()
                .contains("saved-files.json"),
            "{saved}"
        );
        assert_eq!(saved["hash"], open(&path)["hash"]);
        assert_eq!(std::fs::read(&record).unwrap(), b"{ damaged");
    }
}

#[test]
fn saves_at_the_same_moment_are_all_recorded() {
    let dir = TempDir::new().unwrap();
    let record = dir.path().join("saved-files.json");
    std::thread::scope(|scope| {
        for i in 0..24 {
            let (record, dir) = (&record, dir.path());
            scope.spawn(move || {
                let path = dir.join(format!("פרק فصل {i}.qmd"));
                let args = json!({ "path": path, "text": "x", "expectedHash": null });
                call_recording(Some(record), "document_save", args).unwrap();
            });
        }
    });
    assert_eq!(recorded(&record).as_object().unwrap().len(), 24);
}
