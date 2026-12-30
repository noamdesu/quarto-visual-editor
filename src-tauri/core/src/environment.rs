//! The startup environment check.

use std::io::Read;
use std::path::{Path, PathBuf};
use std::thread;
use std::time::Duration;

use serde::Serialize;

use crate::host::{Host, Tool, ToolStatus};
use crate::process;
use crate::quarto::{self, Quarto, Status};
use crate::settings::Settings;

#[derive(Debug, Clone, Copy)]
pub struct BundledFont {
    /// What the user sees when it is missing.
    pub display_name: &'static str,
    /// Path inside the fonts directory.
    pub file: &'static str,
}

pub const FONTS: [BundledFont; 6] = [
    BundledFont {
        display_name: "Noto Serif",
        file: "NotoSerif/NotoSerif-Regular.ttf",
    },
    BundledFont {
        display_name: "Noto Serif Bold",
        file: "NotoSerif/NotoSerif-Bold.ttf",
    },
    BundledFont {
        display_name: "Noto Serif Hebrew",
        file: "NotoSerifHebrew/NotoSerifHebrew-Regular.ttf",
    },
    BundledFont {
        display_name: "Noto Serif Hebrew Bold",
        file: "NotoSerifHebrew/NotoSerifHebrew-Bold.ttf",
    },
    BundledFont {
        display_name: "Noto Naskh Arabic",
        file: "NotoNaskhArabic/NotoNaskhArabic-Regular.ttf",
    },
    BundledFont {
        display_name: "Noto Naskh Arabic Bold",
        file: "NotoNaskhArabic/NotoNaskhArabic-Bold.ttf",
    },
];

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Font {
    pub name: String,
    pub readable: bool,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct R {
    pub path: Option<PathBuf>,
    pub version: Option<String>,
    pub knitr: Option<String>,
    pub rmarkdown: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Environment {
    pub quarto: Quarto,
    pub pandoc: Tool,
    pub typst: Tool,
    pub r: R,
    pub fonts: Vec<Font>,
    /// False until Quarto, Pandoc and Typst are all present and supported. Editing
    /// and saving never depend on it.
    pub can_render: bool,
}

pub fn check(settings: &Settings, fonts_dir: &Path, host: &Host, timeout: Duration) -> Environment {
    thread::scope(|scope| {
        let r = scope.spawn(|| check_r(host, timeout));
        let pandoc = scope.spawn(|| host.check_pandoc(timeout));
        let typst = host.check_typst(timeout);
        let quarto = quarto::check(settings, host, timeout);
        let pandoc = pandoc.join().expect("the Pandoc check does not panic");
        Environment {
            can_render: quarto.status == Status::Ok
                && pandoc.status == ToolStatus::Ok
                && typst.status == ToolStatus::Ok,
            quarto,
            pandoc,
            typst,
            r: r.join().unwrap_or_default(),
            fonts: check_fonts(fonts_dir),
        }
    })
}

pub fn check_fonts(dir: &Path) -> Vec<Font> {
    FONTS
        .iter()
        .map(|font| Font {
            name: font.display_name.to_string(),
            readable: is_truetype(&dir.join(font.file)),
        })
        .collect()
}

fn is_truetype(path: &Path) -> bool {
    let mut magic = [0u8; 4];
    std::fs::File::open(path)
        .and_then(|mut f| f.read_exact(&mut magic))
        .is_ok()
        && magic == [0, 1, 0, 0]
}

fn check_r(host: &Host, timeout: Duration) -> R {
    const SCRIPT: &str = "v <- function(p) tryCatch(as.character(packageVersion(p)), error = function(e) ''); \
         cat(paste0('\\nqve:', c(as.character(getRversion()), v('knitr'), v('rmarkdown'))), sep = '')";
    // No --vanilla: the user's own startup files may say where packages are. They may
    // also print, so the answers are marked.
    let Some(path) = host.find("Rscript") else {
        return R::default();
    };
    let lines: Vec<String> = process::run(
        &path,
        &["-e", SCRIPT],
        Path::new(process::PROBE_DIRECTORY),
        timeout,
    )
    .ok()
    .filter(|out| out.success)
    .map(|out| {
        out.stdout
            .lines()
            .filter_map(|l| l.strip_prefix("qve:"))
            .map(str::to_string)
            .collect()
    })
    .unwrap_or_default();
    let line = |i: usize| lines.get(i).filter(|l| !l.is_empty()).cloned();
    R {
        path: Some(path),
        version: line(0),
        knitr: line(1),
        rmarkdown: line(2),
    }
}
