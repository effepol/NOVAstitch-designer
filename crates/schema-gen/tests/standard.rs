//! The schema is the NSD standard's (decision of 04/12): our schema/core.schema.json
//! and schema/nsd.schema.json are byte for byte the ones of effepol/nsd-format,
//! folder schema/, at a fixed commit. A change of the model goes first through a
//! pull request on the standard; then this commit moves forward.
//!
//! The files are fetched with git at the commit below (the CI has the network);
//! NSD_FORMAT_DIR may point to a local checkout instead.

use std::path::{Path, PathBuf};
use std::process::Command;

/// effepol/nsd-format ae8c131 (branch designer/salti-senza-preset: 560b1ed, the satin corners (f9bb303), Object.along and
/// the split group's contourUnderlayIds; without the presets of PR #26): one commit
/// for both schemas (contract rev 2051, 2070, 2073, 2078/2079, 2093, 2094, 2096/2097, 2138, 2155). core.schema.json: the model without hidden-stitch removal
/// (standard ec6d4b3), with the satin visits (rev 1908–1911), their underlay "column" (rev 2070), the sparse passage span.sparse (rev 2093) and
/// the jump fields jumpUpTo / jumpLockOver (module 0's #335, rev 2138) and the satin corners SatinParams.cornerStyle / Node.corner
/// (rev 2180–2183) and the passage along a line Object.along (rev 2185–2186); nsd.schema.json: the optimizer's coverMinWidth in nova.optimizer
/// (as 78c125f), optimizeRuns (rev 2078), hiddenAlongLines / hiddenAlongOtherLines (rev 2094, 2096/2097), the licence comment MIT (611c258),
/// the split group's contourUnderlayId (rev 2150, 2151) and contourUnderlayIds (module m), and Optimization.fabric, the fabric an
/// optimization was made for (rev 2222, 2225; twin 2e46e99), and the doc of Node.corner (the group's source, the node nearest
/// the inner vertex; rev 2205, TM; twin on main 8fdc3d3). When the program has the presets, the pin goes back to branch
/// designer/ottimizzatore (now 1684fab).
pub const NSD_FORMAT_COMMIT: &str = "ae8c131a29b8891bfa07c5b516a76e88bdac0c88";
const NSD_FORMAT_URL: &str = "https://github.com/effepol/nsd-format.git";

fn root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn git(dir: &Path, args: &[&str]) -> Vec<u8> {
    let out = Command::new("git").current_dir(dir).args(args).output().expect("git runs");
    assert!(out.status.success(), "git {args:?}: {}", String::from_utf8_lossy(&out.stderr));
    out.stdout
}

/// The standard's file at its fixed commit.
fn standard(file: &str) -> Vec<u8> {
    let commit = NSD_FORMAT_COMMIT;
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
            NSD_FORMAT_COMMIT
        );
    }
}

#[test]
fn the_identifiers_are_the_standards() {
    assert_eq!(nova_schema_gen::CORE_ID, "urn:nsd:schema:core");
    assert_eq!(nova_schema_gen::CORE_PATH, "schema/core.schema.json");
}
