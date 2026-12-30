//! M0-startup-check and M0-PDF-01-main. Cases with a configured path use Hebrew and
//! Arabic folder names.

use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{Duration, Instant};

use qve_core::environment::{self, FONTS};
use qve_core::host::{Host, ToolStatus, Version};
use qve_core::process::{self, PROBE_TIMEOUT};
use qve_core::quarto::{self, Source, Status};
use qve_core::settings::Settings;
use tempfile::TempDir;

const NAMES: [&str; 2] = ["כלי עבודה", "أدوات العمل"];

fn script(dir: &Path, name: &str, body: &str) -> PathBuf {
    fs::create_dir_all(dir).unwrap();
    let path = dir.join(name);
    // Written by another process. If this one held the file open for writing while a
    // parallel test forked, starting the script could fail with "text file busy".
    let written = Command::new("sh")
        .args(["-c", "printf '#!/bin/sh\\n%s\\n' \"$2\" > \"$1\"", "sh"])
        .arg(&path)
        .arg(body)
        .status()
        .unwrap();
    assert!(written.success());
    fs::set_permissions(&path, fs::Permissions::from_mode(0o755)).unwrap();
    path
}

const NIGHTLY: &str = "2.0.56-nightly.20261229";

fn fake_quarto(dir: &Path, version: &str) -> PathBuf {
    script(dir, "q2", &format!("echo 'q2 (quarto 2) {version}'"))
}

/// Folders where Quarto 2 would look for its tools.
fn host(dirs: &[&Path]) -> Host {
    Host {
        path: Some(std::env::join_paths(dirs).unwrap()),
        ..Host::default()
    }
}

fn configured(path: &Path) -> Settings {
    Settings {
        quarto_path: Some(path.to_path_buf()),
    }
}

fn bundled_fonts() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../resources/fonts")
}

#[test]
fn versions() {
    let v = |text: &str| Version::parse(text).unwrap();
    assert!(v("2.0.56") > v(NIGHTLY), "a release follows its nightlies");
    assert!(v("2.0.57-nightly.20270102") > v("2.0.56"));
    assert!(v("2.0.56-nightly.20261228") < v(NIGHTLY));
    assert!(v("2.0.9") < v(NIGHTLY));
    assert!(v("1.11.10\n") < v(NIGHTLY));
    assert!(v("3.9") < v("3.13"));
    for bad in ["", "2", "banana", "v2.0.56", "99.x.1", "2.0.", "2..1"] {
        assert_eq!(Version::parse(bad), None, "{bad}");
    }
}

#[test]
fn path_detection_uses_the_first_match() {
    for name in NAMES {
        let tmp = TempDir::new().unwrap();
        let [empty, named, second] = ["empty", name, "second"].map(|d| tmp.path().join(d));
        // Quarto 1 is never picked up in place of Quarto 2.
        script(&empty, "quarto", "echo 1.11.10");
        let first = fake_quarto(&named, NIGHTLY);
        fake_quarto(&second, "2.1.0");
        let host = host(&[&empty, &named, &second]);
        let q = quarto::check(&Settings::default(), &host, PROBE_TIMEOUT);
        assert_eq!((q.status, q.source), (Status::Ok, Some(Source::Path)));
        assert_eq!(q.path, Some(first));
        assert_eq!(q.version.as_deref(), Some(NIGHTLY));
    }
}

#[test]
fn configured_path_wins_and_is_never_silently_replaced() {
    for name in NAMES {
        let tmp = TempDir::new().unwrap();
        let on_path = tmp.path().join("path");
        fake_quarto(&on_path, NIGHTLY);
        let dir = tmp.path().join(name);
        let check = |p: &Path| quarto::check(&configured(p), &host(&[&on_path]), PROBE_TIMEOUT);

        let good = fake_quarto(&dir.join("good"), "2.1.4");
        let q = check(&good);
        assert_eq!((q.status, q.source), (Status::Ok, Some(Source::Configured)));
        assert_eq!(q.version.as_deref(), Some("2.1.4"));

        let plain = dir.join("plain");
        fs::write(&plain, "x").unwrap();
        for (path, status) in [
            (dir.join("missing"), Status::Missing),
            (dir.clone(), Status::Missing),
            (plain, Status::NotExecutable),
            (script(&dir, "other", "echo hello"), Status::NotQuarto),
            (script(&dir, "silent", "exit 0"), Status::NotQuarto),
            (
                script(&dir, "fails", "echo 'q2 (quarto 2) 2.1.4'; exit 3"),
                Status::Failed,
            ),
            (script(&dir, "one", "echo 1.11.10"), Status::TooOld),
            (
                fake_quarto(&dir.join("old"), "2.0.56-nightly.20261228"),
                Status::TooOld,
            ),
        ] {
            let q = check(&path);
            assert_eq!(q.status, status, "{}", path.display());
            assert_eq!(q.path, Some(path));
        }
    }
}

#[test]
fn pandoc_and_typst_are_found_where_quarto_looks() {
    for name in NAMES {
        let tmp = TempDir::new().unwrap();
        let bin = tmp.path().join(name);
        let quarto = fake_quarto(&bin, NIGHTLY);
        let check = |host: &Host| {
            environment::check(&configured(&quarto), &bundled_fonts(), host, PROBE_TIMEOUT)
        };

        let env = check(&host(&[&bin]));
        assert_eq!(env.pandoc.status, ToolStatus::NotFound);
        assert_eq!(env.typst.status, ToolStatus::NotFound);
        assert!(!env.can_render, "Quarto 2 supplies neither");

        let pandoc = script(&bin, "pandoc", "printf 'pandoc 3.13\\nFeatures: +lua\\n'");
        script(&bin, "typst", "echo 'typst 0.15.1 (abc)'");
        let env = check(&host(&[&bin]));
        assert_eq!(env.pandoc.path, Some(pandoc));
        assert_eq!(env.pandoc.version.as_deref(), Some("3.13"));
        assert_eq!(env.typst.version.as_deref(), Some("0.15.1"));
        assert!(env.can_render);

        // Quarto's own variables come first, unless they name no file.
        let old = script(&tmp.path().join("old"), "pandoc", "echo pandoc 3.9.9");
        let env = check(&Host {
            pandoc: Some(old.clone().into()),
            typst: Some(tmp.path().join("nowhere").into()),
            ..host(&[&bin])
        });
        assert_eq!(env.pandoc.status, ToolStatus::TooOld);
        assert_eq!(env.pandoc.path, Some(old));
        assert_eq!(env.typst.status, ToolStatus::Ok);
        assert!(!env.can_render);

        script(&bin, "typst", "echo typst 0.15.1; exit 1");
        assert_eq!(check(&host(&[&bin])).typst.status, ToolStatus::NotWorking);
    }
}

#[test]
fn programs_start_in_the_directory_they_are_given() {
    for name in NAMES {
        let tmp = TempDir::new().unwrap();
        let dir = tmp.path().canonicalize().unwrap().join(name);
        let pwd = script(&dir, "where", "pwd -P");
        let out = process::run(&pwd, &[] as &[&str], &dir, PROBE_TIMEOUT).unwrap();
        assert_eq!(Path::new(&out.stdout), dir);
    }
}

#[test]
fn a_hanging_version_command_is_killed_with_its_children() {
    let tmp = TempDir::new().unwrap();
    let marker = tmp.path().join("marker");
    let hang = script(
        &tmp.path().join(NAMES[0]),
        "quarto",
        &format!("(sleep 2; touch '{}') & sleep 60", marker.display()),
    );
    let start = Instant::now();
    let q = quarto::check(
        &configured(&hang),
        &Host::default(),
        Duration::from_millis(300),
    );
    assert_eq!(q.status, Status::TimedOut);
    assert!(start.elapsed() < Duration::from_millis(1500));
    std::thread::sleep(Duration::from_millis(2300));
    assert!(!marker.exists(), "a child outlived the timeout");
    assert_eq!(PROBE_TIMEOUT, Duration::from_secs(5));
}

#[test]
fn missing_tools_are_reported_and_disable_only_rendering() {
    let tmp = TempDir::new().unwrap();
    let empty = host(&[tmp.path()]);
    let env = environment::check(
        &Settings::default(),
        &bundled_fonts(),
        &empty,
        PROBE_TIMEOUT,
    );
    assert_eq!(env.quarto.status, Status::NotFound);
    assert_eq!(env.r.path, None);
    assert!(!env.can_render);

    // R without its packages is found, and the gap is visible.
    script(
        tmp.path(),
        "Rscript",
        "printf 'qve:4.6.1\\nqve:1.51\\nqve:\\n'",
    );
    let env = environment::check(
        &Settings::default(),
        &bundled_fonts(),
        &empty,
        PROBE_TIMEOUT,
    );
    assert_eq!(env.r.version.as_deref(), Some("4.6.1"));
    assert_eq!(env.r.knitr.as_deref(), Some("1.51"));
    assert_eq!(env.r.rmarkdown, None);
}

#[test]
fn a_missing_or_damaged_font_is_named() {
    let tmp = TempDir::new().unwrap();
    for font in FONTS {
        let to = tmp.path().join(font.file);
        fs::create_dir_all(to.parent().unwrap()).unwrap();
        fs::copy(bundled_fonts().join(font.file), to).unwrap();
    }
    assert!(
        environment::check_fonts(tmp.path())
            .iter()
            .all(|f| f.readable)
    );

    fs::remove_file(
        tmp.path()
            .join("NotoSerifHebrew/NotoSerifHebrew-Regular.ttf"),
    )
    .unwrap();
    fs::write(
        tmp.path().join("NotoNaskhArabic/NotoNaskhArabic-Bold.ttf"),
        "",
    )
    .unwrap();
    let broken: Vec<_> = environment::check_fonts(tmp.path())
        .into_iter()
        .filter(|f| !f.readable)
        .map(|f| f.name)
        .collect();
    assert_eq!(broken, ["Noto Serif Hebrew", "Noto Naskh Arabic Bold"]);

    let bin = tmp.path().join(NAMES[1]);
    let quarto = fake_quarto(&bin, NIGHTLY);
    script(&bin, "pandoc", "echo pandoc 3.15");
    script(&bin, "typst", "echo typst 0.15.1");
    let env = environment::check(
        &configured(&quarto),
        tmp.path(),
        &host(&[&bin]),
        PROBE_TIMEOUT,
    );
    assert!(env.can_render, "a missing font must not block rendering");
}

#[test]
fn settings_persist_and_damage_is_not_overwritten() {
    for name in NAMES {
        let tmp = TempDir::new().unwrap();
        let file = tmp.path().join(name).join("settings.json");
        assert_eq!(Settings::load(&file).unwrap(), Settings::default());
        let settings = configured(&tmp.path().join(name).join("quarto"));
        settings.save(&file).unwrap();
        assert_eq!(Settings::load(&file).unwrap(), settings);
        Settings::default().save(&file).unwrap();
        assert_eq!(Settings::load(&file).unwrap(), Settings::default());
        assert_eq!(fs::read_dir(file.parent().unwrap()).unwrap().count(), 1);

        fs::write(&file, "{ broken").unwrap();
        assert!(Settings::load(&file).is_err());
    }
}
