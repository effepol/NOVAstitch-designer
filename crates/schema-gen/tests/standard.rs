//! The schema is the NSD standard's (decision of 04/12): our schema/core.schema.json
//! and schema/nsd.schema.json are byte for byte the ones of effepol/nsd-format,
//! folder schema/, at a fixed commit. A change of the model goes first through a
//! pull request on the standard; then this commit moves forward.
//!
//! The files are fetched with git at the commit below (the CI has the network);
//! NSD_FORMAT_DIR may point to a local checkout instead.

use std::path::{Path, PathBuf};
use std::process::Command;

/// effepol/nsd-format: main with PR #4, #6, #17, #18, #19, #21 and #24, plus the optimizer fields of module r, «De-ottimizza» (rev 1911), the thresholds (rev 1912) and the order constraints (rev 1904), plus the satin visits of #337 and before optional (rev 2031, as b8f3839) (branch designer/satin-a-tratti with designer/de-ottimizza merged; draft PR #23, branch designer/ottimizzatore, also has the jump fields of module 0's #335; merged at the go of module r's final PR: then this commit moves to main's).
pub const NSD_FORMAT_COMMIT: &str = "9288904fa8b400c031d07f3ea4251ad0154c81e6";
/// For nsd.schema.json only: effepol/nsd-format 78c125f (draft PR #23, branch designer/ottimizzatore:
/// coverMinWidth of the optimizer is nova.optimizer.coverMinWidth, contract rev 2051). Its core.schema.json
/// also has the jump fields of module 0's #335, which our model does not have; so, until the standard has
/// one commit with both files as ours, each file has its own commit.
pub const NSD_SCHEMA_COMMIT: &str = "78c125f7450b4854d0d298bd9136557fdce915ca";
const NSD_FORMAT_URL: &str = "https://github.com/effepol/nsd-format.git";

fn root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn git(dir: &Path, args: &[&str]) -> Vec<u8> {
    let out = Command::new("git").current_dir(dir).args(args).output().expect("git runs");
    assert!(out.status.success(), "git {args:?}: {}", String::from_utf8_lossy(&out.stderr));
    out.stdout
}

/// The commit each file is fixed at.
fn commit_of(file: &str) -> &'static str {
    if file == "nsd.schema.json" { NSD_SCHEMA_COMMIT } else { NSD_FORMAT_COMMIT }
}

/// The standard's file at its fixed commit.
fn standard(file: &str) -> Vec<u8> {
    let commit = commit_of(file);
    if let Ok(dir) = std::env::var("NSD_FORMAT_DIR") {
        return git(Path::new(&dir), &["show", &format!("{commit}:schema/{file}")]);
    }
    let dir = std::env::temp_dir().join(format!("nsd-format-{commit}"));
    if !dir.join(".git").is_dir() || Command::new("git").current_dir(&dir).args(["cat-file", "-e", &format!("{commit}^{{commit}}")]).status().map(|s| !s.success()).unwrap_or(true) {
        std::fs::create_dir_all(&dir).unwrap();
        git(&dir, &["init", "-q"]);
        git(&dir, &["fetch", "-q", "--depth", "1", NSD_FORMAT_URL, commit]);
    }
    git(&dir, &["show", &format!("{commit}:schema/{file}")])
}

#[test]
fn our_two_schemas_are_the_standards() {
    for file in ["core.schema.json", "nsd.schema.json"] {
        let ours = std::fs::read(root().join("schema").join(file)).unwrap_or_else(|e| panic!("schema/{file}: {e}"));
        let theirs = standard(file);
        assert!(
            ours == theirs,
            "schema/{file} differs from effepol/nsd-format {}: a change of the model goes first through a pull request on the standard",
            commit_of(file)
        );
    }
}

#[test]
fn the_identifiers_are_the_standards() {
    assert_eq!(nova_schema_gen::CORE_ID, "urn:nsd:schema:core");
    assert_eq!(nova_schema_gen::CORE_PATH, "schema/core.schema.json");
}
