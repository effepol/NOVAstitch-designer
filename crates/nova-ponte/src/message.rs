//! The two lines of a call: the request `novastitch mcp` sends, the reply the app sends back.
//!
//! ```text
//! → {"protocol":1,"key":"<64 hex>","id":7,"tool":"add_shape","args":{…}}
//! ← {"id":7,"ok":true,"result":{…}}
//! ← {"id":7,"ok":false,"code":"out_of_range","field":"width","reason":"…"}
//! ```

use serde_json::{json, Value};

use crate::key::Key;
use crate::PROTOCOL;

#[derive(Debug, Clone, PartialEq)]
pub struct Request {
    pub id: u64,
    pub tool: String,
    pub args: Value,
}

impl Request {
    /// The line `novastitch mcp` sends.
    pub fn to_line(&self, key: &Key) -> String {
        json!({ "protocol": PROTOCOL, "key": key.to_hex(), "id": self.id, "tool": self.tool, "args": self.args }).to_string()
    }
}

/// What the app answers: a result, or a refusal with its reason.
#[derive(Debug, Clone, PartialEq)]
pub enum Reply {
    Ok(Value),
    Refused(Refusal),
}

/// A refusal: a code programs can read ("out_of_range", "not_found", "locked", "switch_off"…),
/// the field concerned if any, and the reason in words (already translated when it comes from the app).
#[derive(Debug, Clone, PartialEq)]
pub struct Refusal {
    pub code: String,
    pub field: Option<String>,
    pub reason: String,
}

impl Refusal {
    pub fn new(code: &str, reason: impl Into<String>) -> Refusal {
        Refusal { code: code.into(), field: None, reason: reason.into() }
    }
}

impl Reply {
    pub fn to_line(&self, id: u64) -> String {
        match self {
            Reply::Ok(v) => json!({ "id": id, "ok": true, "result": v }),
            Reply::Refused(r) => json!({ "id": id, "ok": false, "code": r.code, "field": r.field, "reason": r.reason }),
        }
        .to_string()
    }

    /// The reply to request `id`; Err if the line is not one.
    pub fn from_line(line: &str, id: u64) -> Result<Reply, String> {
        let v: Value = serde_json::from_str(line).map_err(|e| format!("reply is not JSON: {e}"))?;
        if v["id"].as_u64() != Some(id) {
            return Err(format!("reply to another request ({})", v["id"]));
        }
        match v["ok"].as_bool() {
            Some(true) => Ok(Reply::Ok(v.get("result").cloned().unwrap_or(Value::Null))),
            Some(false) => Ok(Reply::Refused(Refusal {
                code: v["code"].as_str().unwrap_or("refused").into(),
                field: v["field"].as_str().map(String::from),
                reason: v["reason"].as_str().unwrap_or("").into(),
            })),
            None => Err("reply without ok".into()),
        }
    }
}

/// Why a request line was refused before reaching the app's window.
#[derive(Debug, Clone, PartialEq)]
pub enum LineError {
    /// A web browser's request (a page trying the port): no answer at all.
    Browser,
    /// Answered with a refusal (the id, if the line had one, and the refusal).
    Refused(u64, Refusal),
}

/// Checks a request line against the bridge's key: a browser's request, broken JSON, another
/// protocol, a wrong key or a malformed request are refused before anything runs.
pub fn parse_request(line: &str, key: &Key) -> Result<Request, LineError> {
    let t = line.trim_start();
    if looks_like_http(t) {
        return Err(LineError::Browser);
    }
    let v: Value = serde_json::from_str(t).map_err(|_| LineError::Refused(0, Refusal::new("bad_json", "the request is not JSON")))?;
    let id = v["id"].as_u64().unwrap_or(0);
    let refuse = |code: &str, reason: &str| Err(LineError::Refused(id, Refusal::new(code, reason)));
    if v["protocol"].as_u64() != Some(PROTOCOL as u64) {
        return refuse("protocol", "the command line and the program are different versions: install the same version of both");
    }
    if !v["key"].as_str().is_some_and(|k| key.matches(k)) {
        return refuse("key", "wrong key: the program was restarted, or the switch turned off and on again");
    }
    if v["id"].as_u64().is_none() {
        return refuse("bad_request", "the request has no id");
    }
    let Some(tool) = v["tool"].as_str().filter(|t| !t.is_empty()) else { return refuse("bad_request", "the request names no tool") };
    let args = match v.get("args") {
        None | Some(Value::Null) => json!({}),
        Some(a @ Value::Object(_)) => a.clone(),
        Some(_) => return refuse("bad_request", "the arguments are not an object"),
    };
    Ok(Request { id, tool: tool.into(), args })
}

fn looks_like_http(t: &str) -> bool {
    const METHODS: [&str; 9] = ["GET ", "POST ", "PUT ", "DELETE ", "HEAD ", "OPTIONS ", "PATCH ", "CONNECT ", "TRACE "];
    METHODS.iter().any(|m| t.starts_with(m)) || t.contains(" HTTP/")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_request_goes_through() {
        let k = Key::new().unwrap();
        let r = Request { id: 7, tool: "add_shape".into(), args: json!({"kind":"rect"}) };
        assert_eq!(parse_request(&r.to_line(&k), &k), Ok(r));
        // no arguments: an empty object
        let line = json!({"protocol":1,"key":k.to_hex(),"id":1,"tool":"read_design"}).to_string();
        assert_eq!(parse_request(&line, &k).unwrap().args, json!({}));
    }

    fn code(e: Result<Request, LineError>) -> String {
        match e {
            Err(LineError::Refused(_, r)) => r.code,
            other => panic!("{other:?}"),
        }
    }

    #[test]
    fn refused_with_the_reason() {
        let k = Key::new().unwrap();
        let other = Key::new().unwrap();
        let req = Request { id: 3, tool: "x".into(), args: json!({}) };
        assert_eq!(code(parse_request(&req.to_line(&other), &k)), "key");
        assert_eq!(code(parse_request("{nope", &k)), "bad_json");
        let ln = |v: Value| v.to_string();
        assert_eq!(code(parse_request(&ln(json!({"protocol":2,"key":k.to_hex(),"id":1,"tool":"x"})), &k)), "protocol");
        assert_eq!(code(parse_request(&ln(json!({"protocol":1,"key":k.to_hex(),"tool":"x"})), &k)), "bad_request");
        assert_eq!(code(parse_request(&ln(json!({"protocol":1,"key":k.to_hex(),"id":1})), &k)), "bad_request");
        assert_eq!(code(parse_request(&ln(json!({"protocol":1,"key":k.to_hex(),"id":1,"tool":"x","args":[1]})), &k)), "bad_request");
        // the wrong key is checked before the rest: a stranger learns nothing about the request's form
        assert_eq!(code(parse_request(&ln(json!({"protocol":1,"key":"00","tool":""})), &k)), "key");
        // every refusal says why
        if let Err(LineError::Refused(id, r)) = parse_request(&req.to_line(&other), &k) {
            assert_eq!(id, 3);
            assert!(!r.reason.is_empty());
        }
    }

    #[test]
    fn a_browser_gets_nothing() {
        let k = Key::new().unwrap();
        for l in ["GET / HTTP/1.1", "POST /mcp HTTP/1.1", "OPTIONS * HTTP/1.1", "  GET /x HTTP/1.0"] {
            assert_eq!(parse_request(l, &k), Err(LineError::Browser), "{l}");
        }
    }

    #[test]
    fn replies_round_trip() {
        let ok = Reply::Ok(json!({"ids":["o1"]}));
        assert_eq!(Reply::from_line(&ok.to_line(5), 5), Ok(ok));
        let no = Reply::Refused(Refusal { code: "out_of_range".into(), field: Some("width".into()), reason: "0,5–12 mm".into() });
        assert_eq!(Reply::from_line(&no.to_line(5), 5), Ok(no.clone()));
        assert!(Reply::from_line(&no.to_line(5), 6).is_err(), "a reply to another request");
        assert!(Reply::from_line("{}", 0).is_err());
    }
}
