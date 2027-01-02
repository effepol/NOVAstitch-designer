//! The bridge's key: 32 random bytes, new each time the bridge opens, written as 64 hex digits.

use std::fmt;

#[derive(Clone, PartialEq, Eq)]
pub struct Key([u8; 32]);

impl Key {
    /// A new key from the system's random source.
    pub fn new() -> Result<Key, String> {
        let mut b = [0u8; 32];
        getrandom::fill(&mut b).map_err(|e| format!("no random source for the bridge's key: {e}"))?;
        Ok(Key(b))
    }

    pub fn from_bytes(b: [u8; 32]) -> Key {
        Key(b)
    }

    pub fn to_hex(&self) -> String {
        self.0.iter().map(|b| format!("{b:02x}")).collect()
    }

    /// A key written as 64 hex digits (either case).
    pub fn from_hex(s: &str) -> Option<Key> {
        let s = s.as_bytes();
        if s.len() != 64 {
            return None;
        }
        let digit = |c: u8| (c as char).to_digit(16).map(|d| d as u8);
        let mut b = [0u8; 32];
        for (i, pair) in s.chunks(2).enumerate() {
            b[i] = digit(pair[0])? << 4 | digit(pair[1])?;
        }
        Some(Key(b))
    }

    /// Whether `given` (hex) is this key, in a time that does not depend on where they differ.
    pub fn matches(&self, given: &str) -> bool {
        let Some(other) = Key::from_hex(given) else { return false };
        self.0.iter().zip(other.0.iter()).fold(0u8, |acc, (a, b)| acc | (a ^ b)) == 0
    }
}

/// The key is never printed by accident (logs, panics).
impl fmt::Debug for Key {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("Key(…)")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_new_key_each_time() {
        let a = Key::new().unwrap();
        let b = Key::new().unwrap();
        assert_ne!(a, b);
        assert_eq!(a.to_hex().len(), 64);
    }

    #[test]
    fn hex_round_trip_and_matching() {
        let k = Key::new().unwrap();
        let hex = k.to_hex();
        assert_eq!(Key::from_hex(&hex), Some(k.clone()));
        assert!(k.matches(&hex));
        assert!(k.matches(&hex.to_uppercase()));
        let mut wrong = hex.clone().into_bytes();
        wrong[63] = if wrong[63] == b'0' { b'1' } else { b'0' };
        assert!(!k.matches(std::str::from_utf8(&wrong).unwrap()));
        for bad in ["", "abc", &hex[..62], &format!("{hex}00"), &"zz".repeat(32)] {
            assert!(!k.matches(bad), "{bad:?}");
        }
    }

    #[test]
    fn the_key_is_not_printed() {
        let k = Key::new().unwrap();
        assert!(!format!("{k:?}").contains(&k.to_hex()[..8]));
    }
}
