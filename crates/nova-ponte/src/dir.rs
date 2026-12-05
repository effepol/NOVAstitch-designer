//! The app's data folder, as Tauri's `appConfigDir` names it (the system's config folder, then the
//! app's identifier), worked out without Tauri so the command line finds it too.

use std::ffi::OsString;
use std::path::PathBuf;

/// The app's identifier (src-tauri/tauri.conf.json): the name of its data folder.
pub const IDENTIFIER: &str = "app.novastitch.designer";
/// The bridge's file in the data folder: port and key, only while the bridge is open.
pub const BRIDGE_FILE: &str = "ponte.json";
/// The folder of the instructions for the model, in the data folder (the user fills it).
pub const ASSISTANT_DIR: &str = "ASSISTENTE";

/// The system's config folder, from the environment `var` gives (the same rules as Tauri's,
/// through the `dirs` crate): Windows `%APPDATA%`; macOS `$HOME/Library/Application Support`;
/// elsewhere an absolute `$XDG_CONFIG_HOME`, else `$HOME/.config`.
pub fn config_dir_from(os: &str, var: impl Fn(&str) -> Option<OsString>) -> Option<PathBuf> {
    let abs = |v: Option<OsString>| v.map(PathBuf::from).filter(|p| p.is_absolute());
    match os {
        "windows" => abs(var("APPDATA")),
        "macos" => abs(var("HOME")).map(|h| h.join("Library").join("Application Support")),
        _ => abs(var("XDG_CONFIG_HOME")).or_else(|| abs(var("HOME")).map(|h| h.join(".config"))),
    }
}

/// The app's data folder from the environment `var` gives (see [`config_dir_from`]).
pub fn data_dir_from(os: &str, var: impl Fn(&str) -> Option<OsString>) -> Option<PathBuf> {
    config_dir_from(os, var).map(|d| d.join(IDENTIFIER))
}

/// The app's data folder on this computer; None if the environment does not say where it is.
pub fn data_dir() -> Option<PathBuf> {
    data_dir_from(std::env::consts::OS, |k| std::env::var_os(k))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn env(pairs: &[(&str, &str)]) -> impl Fn(&str) -> Option<OsString> {
        let m: HashMap<String, OsString> = pairs.iter().map(|(k, v)| (k.to_string(), OsString::from(v))).collect();
        move |k| m.get(k).cloned()
    }

    #[test]
    fn the_data_folder_on_each_system() {
        let linux = data_dir_from("linux", env(&[("HOME", "/home/anna")])).unwrap();
        assert_eq!(linux, PathBuf::from("/home/anna/.config/app.novastitch.designer"));
        let xdg = data_dir_from("linux", env(&[("HOME", "/home/anna"), ("XDG_CONFIG_HOME", "/cfg")])).unwrap();
        assert_eq!(xdg, PathBuf::from("/cfg/app.novastitch.designer"));
        let mac = data_dir_from("macos", env(&[("HOME", "/Users/anna")])).unwrap();
        assert_eq!(mac, PathBuf::from("/Users/anna/Library/Application Support/app.novastitch.designer"));
        #[cfg(windows)]
        {
            let win = data_dir_from("windows", env(&[("APPDATA", r"C:\Users\anna\AppData\Roaming")])).unwrap();
            assert_eq!(win, PathBuf::from(r"C:\Users\anna\AppData\Roaming\app.novastitch.designer"));
        }
    }

    #[test]
    fn a_relative_or_missing_folder_is_not_used() {
        assert_eq!(data_dir_from("linux", env(&[])), None);
        // a relative XDG_CONFIG_HOME is ignored, as the XDG rules say
        let rel = data_dir_from("linux", env(&[("HOME", "/home/anna"), ("XDG_CONFIG_HOME", "cfg")])).unwrap();
        assert_eq!(rel, PathBuf::from("/home/anna/.config/app.novastitch.designer"));
        assert_eq!(data_dir_from("linux", env(&[("HOME", "anna")])), None);
        assert_eq!(data_dir_from("windows", env(&[("HOME", "/home/anna")])), None);
    }
}
