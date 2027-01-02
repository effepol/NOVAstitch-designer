//! `ponte.json`: where the open bridge listens, and its key. Written only while the bridge is
//! open, readable by the user only (on Linux and macOS), removed when it closes.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use serde_json::{json, Value};

use crate::dir::BRIDGE_FILE;
use crate::key::Key;
use crate::PROTOCOL;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BridgeInfo {
    pub port: u16,
    pub key: Key,
    /// The app's process (to tell a file of this run from the leftover of another).
    pub pid: u32,
    pub protocol: u32,
}

impl BridgeInfo {
    pub fn to_json(&self) -> Value {
        json!({ "protocol": self.protocol, "port": self.port, "key": self.key.to_hex(), "pid": self.pid })
    }

    pub fn from_json(v: &Value) -> Result<BridgeInfo, String> {
        let port = v["port"].as_u64().filter(|p| (1..=65535).contains(p)).ok_or("no port")? as u16;
        let key = v["key"].as_str().and_then(Key::from_hex).ok_or("no key")?;
        let pid = v["pid"].as_u64().unwrap_or(0) as u32;
        let protocol = v["protocol"].as_u64().ok_or("no protocol")? as u32;
        Ok(BridgeInfo { port, key, pid, protocol })
    }
}

pub fn path(data_dir: &Path) -> PathBuf {
    data_dir.join(BRIDGE_FILE)
}

/// Writes the file in two steps (a temporary file, then renamed over it), readable by the user only.
pub fn write(data_dir: &Path, info: &BridgeInfo) -> std::io::Result<()> {
    fs::create_dir_all(data_dir)?;
    let tmp = data_dir.join(format!(".{BRIDGE_FILE}.{}.tmp", std::process::id()));
    let _ = fs::remove_file(&tmp);
    let mut opts = fs::OpenOptions::new();
    opts.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        opts.mode(0o600);
    }
    let result = (|| {
        let mut f = opts.open(&tmp)?;
        f.write_all(serde_json::to_string_pretty(&info.to_json()).unwrap().as_bytes())?;
        f.sync_all()?;
        fs::rename(&tmp, path(data_dir))
    })();
    if result.is_err() {
        let _ = fs::remove_file(&tmp);
    }
    result
}

/// Why the file could not be used.
#[derive(Debug, PartialEq, Eq)]
pub enum ReadError {
    /// No file: the app is closed, or its switch is off.
    Missing,
    /// A file that is not a bridge's.
    Damaged(String),
    /// A bridge of another version of the program.
    OtherProtocol(u32),
}

pub fn read(data_dir: &Path) -> Result<BridgeInfo, ReadError> {
    let text = match fs::read_to_string(path(data_dir)) {
        Ok(t) => t,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Err(ReadError::Missing),
        Err(e) => return Err(ReadError::Damaged(e.to_string())),
    };
    let v: Value = serde_json::from_str(&text).map_err(|e| ReadError::Damaged(e.to_string()))?;
    let info = BridgeInfo::from_json(&v).map_err(|e| ReadError::Damaged(e.to_string()))?;
    if info.protocol != PROTOCOL {
        return Err(ReadError::OtherProtocol(info.protocol));
    }
    Ok(info)
}

/// Removes the file if it is still the one with `key` (a newer bridge's file stays).
pub fn remove_if_ours(data_dir: &Path, key: &Key) {
    if let Ok(info) = read(data_dir) {
        if &info.key == key {
            let _ = fs::remove_file(path(data_dir));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_dir;

    fn sample() -> BridgeInfo {
        BridgeInfo { port: 40123, key: Key::new().unwrap(), pid: 77, protocol: PROTOCOL }
    }

    #[test]
    fn write_then_read() {
        let d = test_dir("info-rw");
        let i = sample();
        write(&d, &i).unwrap();
        assert_eq!(read(&d), Ok(i));
        // no temporary file left behind
        assert_eq!(fs::read_dir(&d).unwrap().count(), 1);
    }

    #[cfg(unix)]
    #[test]
    fn readable_by_the_user_only() {
        use std::os::unix::fs::PermissionsExt;
        let d = test_dir("info-mode");
        write(&d, &sample()).unwrap();
        let mode = fs::metadata(path(&d)).unwrap().permissions().mode() & 0o777;
        assert_eq!(mode, 0o600);
    }

    #[test]
    fn missing_damaged_or_of_another_version() {
        let d = test_dir("info-bad");
        assert_eq!(read(&d), Err(ReadError::Missing));
        fs::write(path(&d), "not json").unwrap();
        assert!(matches!(read(&d), Err(ReadError::Damaged(_))));
        fs::write(path(&d), r#"{"protocol":1,"port":0,"key":"x"}"#).unwrap();
        assert!(matches!(read(&d), Err(ReadError::Damaged(_))));
        let mut other = sample();
        other.protocol = PROTOCOL + 1;
        write(&d, &other).unwrap();
        assert_eq!(read(&d), Err(ReadError::OtherProtocol(PROTOCOL + 1)));
    }

    #[test]
    fn only_our_own_file_is_removed() {
        let d = test_dir("info-remove");
        let mine = sample();
        let newer = sample();
        write(&d, &newer).unwrap();
        remove_if_ours(&d, &mine.key);
        assert!(path(&d).exists(), "another bridge's file stays");
        remove_if_ours(&d, &newer.key);
        assert!(!path(&d).exists());
    }
}
