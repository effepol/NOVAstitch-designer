//! NOVAstitch (module 0, for module t; Architect, 06/12): `novastitch font crea …` makes an embroidery
//! font as the Font Creator does. The work is module k's own TypeScript (ui/src/nova/font-creator/
//! headless), bundled into one script for Node with the stitch engine beside it; the binary carries
//! both (build.rs, NOVASTITCH_FONT_CREA), writes them into a folder of the temporary directory and
//! runs the script with Node ≥ 20, the arguments after «font crea» passed as they are. Its exit code
//! is the command's: 0 done, 1 error (nothing written), 2 with --rigoroso when there are warnings.
//! A binary built without the bundle says so and exits with 1. No other command uses Node.

use std::process::ExitCode;

/// The line of the command in the usage.
pub const USAGE: &str =
    "novastitch font crea --sorgente <font.ttf|font.otf|folder of .svg> [--specifiche <file.json>] --uscita <folder> [--rigoroso] [--json] [--lingua it|en]";

/// The oldest Node the bundle runs on.
#[cfg_attr(not(font_crea), allow(dead_code))]
pub const NODE_MIN: u32 = 20;

#[cfg(font_crea)]
const JS: &[u8] = include_bytes!(env!("FONT_CREA_JS"));
#[cfg(font_crea)]
const WASM: &[u8] = include_bytes!(env!("FONT_CREA_WASM"));

#[cfg(font_crea)]
pub fn run(args: &[String]) -> ExitCode {
    match engine::run(args, JS, WASM) {
        Ok(code) => code,
        Err(e) => {
            eprintln!("error: {e}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(not(font_crea))]
pub fn run(_args: &[String]) -> ExitCode {
    eprintln!(
        "error: this novastitch was built without the font engine, so «font crea» is not available. Use the novastitch of the release cli-v{}, or build it with NOVASTITCH_FONT_CREA (see COMMAND-LINE.md).",
        env!("CARGO_PKG_VERSION")
    );
    ExitCode::FAILURE
}

/// Node's major version from `node --version` ("v22.11.0" → 22).
#[cfg_attr(not(font_crea), allow(dead_code))]
pub fn node_major(version: &str) -> Option<u32> {
    version.trim().trim_start_matches('v').split('.').next()?.parse().ok()
}

#[cfg(font_crea)]
mod engine {
    use std::path::{Path, PathBuf};
    use std::process::{Command, ExitCode};

    /// The Node to run: NOVASTITCH_NODE, else `node` on the PATH; at least NODE_MIN.
    fn node() -> Result<PathBuf, String> {
        let node = std::env::var_os("NOVASTITCH_NODE").filter(|n| !n.is_empty()).map(PathBuf::from).unwrap_or_else(|| PathBuf::from("node"));
        let need = |what: String| format!("«font crea» needs Node {} or newer ({what}); install it, or name it with NOVASTITCH_NODE", super::NODE_MIN);
        let out = Command::new(&node).arg("--version").output().map_err(|e| need(format!("{}: {e}", node.display())))?;
        let version = String::from_utf8_lossy(&out.stdout).trim().to_string();
        match super::node_major(&version) {
            Some(major) if out.status.success() && major >= super::NODE_MIN => Ok(node),
            _ => Err(need(format!("{} is {}", node.display(), if version.is_empty() { "not working".into() } else { version }))),
        }
    }

    /// `bytes` at `path`, unless the file there already holds them; written beside and renamed, so a
    /// command running at the same time never reads half a file.
    fn put(path: &Path, bytes: &[u8]) -> Result<(), String> {
        if std::fs::read(path).map(|b| b == bytes).unwrap_or(false) {
            return Ok(());
        }
        let part = path.with_extension(format!("part{}", std::process::id()));
        std::fs::write(&part, bytes).map_err(|e| format!("{}: {e}", part.display()))?;
        std::fs::rename(&part, path).map_err(|e| {
            let _ = std::fs::remove_file(&part);
            format!("{}: {e}", path.display())
        })
    }

    pub fn run(args: &[String], js: &[u8], wasm: &[u8]) -> Result<ExitCode, String> {
        let node = node()?;
        // one folder per version: the script finds the engine beside it
        let dir = std::env::temp_dir().join(format!("novastitch-font-crea-{}", env!("CARGO_PKG_VERSION")));
        std::fs::create_dir_all(&dir).map_err(|e| format!("{}: {e}", dir.display()))?;
        let script = dir.join("font-crea.cjs");
        put(&script, js)?;
        put(&dir.join("filum_wasm_bg.wasm"), wasm)?;
        let status = Command::new(&node).arg(&script).args(args).status().map_err(|e| format!("{}: {e}", node.display()))?;
        // the script's exit code as it is (0, 1, 2); stopped by a signal: an error
        Ok(match status.code() {
            Some(c) => ExitCode::from(u8::try_from(c).unwrap_or(1)),
            None => ExitCode::FAILURE,
        })
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn node_versions() {
        assert_eq!(super::node_major("v22.11.0\n"), Some(22));
        assert_eq!(super::node_major("v18.0.0"), Some(18));
        assert_eq!(super::node_major("20.1"), Some(20));
        assert_eq!(super::node_major(""), None);
        assert_eq!(super::node_major("garbage"), None);
    }
}
