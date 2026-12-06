//! NOVAstitch (module 0, «novastitch font crea» for module t; Architect, 06/12): the Font Creator's
//! engine (module k's bundle: font-crea.cjs and filum_wasm_bg.wasm, made by
//! ui/src/nova/font-creator/headless/build.mjs) goes into the binary when NOVASTITCH_FONT_CREA names
//! the folder holding both. Without it (a plain cargo build or cargo test) nothing changes: «font crea»
//! says the binary was built without the font engine, every other command is the same.

use std::path::Path;

fn main() {
    println!("cargo:rerun-if-env-changed=NOVASTITCH_FONT_CREA");
    println!("cargo:rustc-check-cfg=cfg(font_crea)");
    let Some(dir) = std::env::var_os("NOVASTITCH_FONT_CREA").filter(|d| !d.is_empty()) else {
        return;
    };
    let dir = Path::new(&dir);
    let js = dir.join("font-crea.cjs");
    let wasm = dir.join("filum_wasm_bg.wasm");
    for f in [&js, &wasm] {
        if !f.is_file() {
            panic!("NOVASTITCH_FONT_CREA={}: {} is missing (build it with node ui/src/nova/font-creator/headless/build.mjs)", dir.display(), f.display());
        }
        println!("cargo:rerun-if-changed={}", f.display());
    }
    println!("cargo:rustc-cfg=font_crea");
    println!("cargo:rustc-env=FONT_CREA_JS={}", js.display());
    println!("cargo:rustc-env=FONT_CREA_WASM={}", wasm.display());
}
