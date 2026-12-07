//! NOVAstitch module p (05/12): `novastitch mcp` as an assistant app sees it. The command is started
//! with its own data folder (a temporary one, through HOME, XDG_CONFIG_HOME and APPDATA), spoken to
//! on stdin and stdout, and, where the test needs the program, a real bridge on 127.0.0.1 stands in
//! for the open NOVAstitch Designer.

use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use nova_ponte::message::{Refusal, Reply};
use nova_ponte::server::Bridge;
use serde_json::{json, Value};

struct Home {
    root: PathBuf,
}

impl Home {
    fn new(name: &str) -> Home {
        let root = std::env::temp_dir().join(format!("novastitch-mcp-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&root).unwrap();
        Home { root }
    }

    fn env(&self) -> Vec<(&'static str, PathBuf)> {
        vec![("HOME", self.root.clone()), ("XDG_CONFIG_HOME", self.root.join("cfg")), ("APPDATA", self.root.join("cfg"))]
    }

    /// The program's data folder the command will use (the same rules, the same environment).
    fn data_dir(&self) -> PathBuf {
        let env = self.env();
        nova_ponte::dir::data_dir_from(std::env::consts::OS, |k| env.iter().find(|(n, _)| *n == k).map(|(_, v)| v.clone().into_os_string())).unwrap()
    }

    fn assistant(&self) -> PathBuf {
        self.data_dir().join("ASSISTENTE")
    }
}

struct Mcp {
    child: Child,
    input: ChildStdin,
    output: BufReader<ChildStdout>,
    next: u64,
}

impl Mcp {
    fn start(home: &Home) -> Mcp {
        let mut cmd = Command::new(env!("CARGO_BIN_EXE_novastitch"));
        cmd.arg("mcp").stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::inherit());
        for (k, v) in home.env() {
            cmd.env(k, v);
        }
        let mut child = cmd.spawn().unwrap();
        let input = child.stdin.take().unwrap();
        let output = BufReader::new(child.stdout.take().unwrap());
        Mcp { child, input, output, next: 1 }
    }

    fn send_raw(&mut self, line: &str) -> Value {
        writeln!(self.input, "{line}").unwrap();
        self.input.flush().unwrap();
        let mut reply = String::new();
        self.output.read_line(&mut reply).unwrap();
        serde_json::from_str(&reply).unwrap_or_else(|e| panic!("not JSON ({e}): {reply:?}"))
    }

    fn request(&mut self, method: &str, params: Value) -> Value {
        let id = self.next;
        self.next += 1;
        let reply = self.send_raw(&json!({ "jsonrpc": "2.0", "id": id, "method": method, "params": params }).to_string());
        assert_eq!(reply["id"], json!(id), "{reply}");
        reply
    }

    fn notify(&mut self, method: &str) {
        writeln!(self.input, "{}", json!({ "jsonrpc": "2.0", "method": method })).unwrap();
    }

    fn init(home: &Home) -> Mcp {
        let mut m = Mcp::start(home);
        let r = m.request("initialize", json!({ "protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": { "name": "test", "version": "1" } }));
        assert_eq!(r["result"]["protocolVersion"], "2025-06-18");
        m.notify("notifications/initialized");
        m
    }

    fn call(&mut self, tool: &str, args: Value) -> Value {
        self.request("tools/call", json!({ "name": tool, "arguments": args }))["result"].clone()
    }

    /// Closes stdin: the command ends by itself, successfully.
    fn finish(mut self) {
        drop(self.input);
        let status = self.child.wait().unwrap();
        assert!(status.success(), "{status}");
    }
}

fn text(result: &Value) -> String {
    result["content"][0]["text"].as_str().unwrap_or_default().to_string()
}

/// The tools the stand-in program was asked, with their arguments.
type Seen = Arc<Mutex<Vec<(String, Value)>>>;

fn program(data_dir: &Path, answer: impl Fn(&str, &Value) -> Reply + Send + Sync + 'static) -> (Bridge, Seen) {
    let seen = Arc::new(Mutex::new(Vec::new()));
    let s = seen.clone();
    let bridge = Bridge::start(
        data_dir,
        Arc::new(move |req| {
            s.lock().unwrap().push((req.tool.clone(), req.args.clone()));
            answer(&req.tool, &req.args)
        }),
    )
    .unwrap();
    (bridge, seen)
}

#[test]
fn mcp_is_a_command_not_the_help() {
    // module 0's check (0-D): `novastitch mcp` is its own command; with nothing on stdin it ends at once
    let out = Command::new(env!("CARGO_BIN_EXE_novastitch")).arg("mcp").stdin(Stdio::null()).output().unwrap();
    assert!(out.status.success());
    assert!(!String::from_utf8_lossy(&out.stderr).contains("USAGE"));
    assert!(out.stdout.is_empty(), "nothing is written before the app speaks");
}

#[test]
fn initialize_agrees_on_a_version() {
    let home = Home::new("init");
    let mut m = Mcp::start(&home);
    let r = m.request("initialize", json!({ "protocolVersion": "2025-03-26", "capabilities": {}, "clientInfo": { "name": "t", "version": "1" } }));
    assert_eq!(r["result"]["protocolVersion"], "2025-03-26", "a version the server speaks is kept");
    assert_eq!(r["result"]["serverInfo"]["name"], "novastitch");
    for cap in ["tools", "prompts", "resources"] {
        assert!(r["result"]["capabilities"][cap].is_object(), "{cap}");
    }
    assert!(r["result"]["instructions"].as_str().unwrap().contains("read_instructions"));
    let r = m.request("initialize", json!({ "protocolVersion": "1999-01-01" }));
    assert_eq!(r["result"]["protocolVersion"], "2025-06-18", "else the newest it speaks");
    assert_eq!(m.request("ping", json!({}))["result"], json!({}));
    m.finish();
}

#[test]
fn the_tools_are_the_catalogue() {
    let home = Home::new("list");
    let mut m = Mcp::init(&home);
    let tools = m.request("tools/list", json!({}))["result"]["tools"].as_array().unwrap().clone();
    let catalogue: Value = serde_json::from_str(include_str!("../../../ui/src/nova/assistente/strumenti.json")).unwrap();
    let names: Vec<_> = tools.iter().map(|t| t["name"].as_str().unwrap().to_string()).collect();
    let expected: Vec<_> = catalogue["tools"].as_array().unwrap().iter().map(|t| t["name"].as_str().unwrap().to_string()).collect();
    assert_eq!(names, expected);
    assert!(names.contains(&"read_instructions".to_string()));
    for t in &tools {
        assert!(t["description"].as_str().is_some_and(|d| !d.is_empty()), "{t}");
        assert_eq!(t["inputSchema"]["type"], "object", "{t}");
        assert!(t.get("where").is_none(), "the server's own field is not shown: {t}");
    }
    m.finish();
}

#[test]
fn with_the_program_closed_nothing_is_done() {
    let home = Home::new("closed");
    let mut m = Mcp::init(&home);
    let r = m.call("program_status", json!({}));
    assert_eq!(r["isError"], true);
    assert!(text(&r).contains("non è aperto") && text(&r).contains("nothing was done"), "{r}");
    // the command wrote nothing in the data folder (no bridge, no folder of its own)
    assert!(!home.data_dir().join("ponte.json").exists());
    m.finish();
}

#[test]
fn a_tool_reaches_the_open_program_and_its_answer_comes_back() {
    let home = Home::new("open");
    let (_bridge, seen) = program(&home.data_dir(), |tool, _| match tool {
        "program_status" => Reply::Ok(json!({ "open": true, "design": "Stemma" })),
        _ => Reply::Refused(Refusal::new("unknown_tool", "no such tool")),
    });
    let mut m = Mcp::init(&home);
    let r = m.call("program_status", json!({}));
    assert_eq!(r["isError"], false, "{r}");
    assert_eq!(r["structuredContent"], json!({ "open": true, "design": "Stemma" }));
    assert!(text(&r).contains("Stemma"));
    assert_eq!(seen.lock().unwrap().as_slice(), &[("program_status".to_string(), json!({}))]);
    m.finish();
}

#[test]
fn a_picture_comes_back_as_an_image() {
    let home = Home::new("picture");
    let (_bridge, _seen) = program(&home.data_dir(), |tool, _| match tool {
        "look_at_design" => Reply::Ok(json!({ "image": { "mime_type": "image/png", "data": "iVBORw0KGgo=" }, "kind": "realistic", "width": 1024, "height": 512 })),
        _ => Reply::Refused(Refusal::new("unknown_tool", "no such tool")),
    });
    let mut m = Mcp::init(&home);
    let r = m.call("look_at_design", json!({}));
    assert_eq!(r["isError"], false, "{r}");
    let content = r["content"].as_array().unwrap();
    assert_eq!(content.len(), 2, "{r}");
    assert_eq!(content[0], json!({ "type": "image", "data": "iVBORw0KGgo=", "mimeType": "image/png" }));
    assert_eq!(content[1]["type"], "text");
    assert!(text(&json!({ "content": [content[1].clone()] })).contains("1024"));
    assert!(!content[1]["text"].as_str().unwrap().contains("iVBORw0KGgo"), "no base64 in the text");
    assert_eq!(r["structuredContent"], json!({ "kind": "realistic", "width": 1024, "height": 512 }));
    m.finish();
}

#[test]
fn a_refusal_comes_back_with_its_reason() {
    let home = Home::new("refused");
    let _p = program(&home.data_dir(), |_, _| {
        Reply::Refused(Refusal { code: "out_of_range".into(), field: Some("width".into()), reason: "La larghezza va da 0,5 a 12 mm.".into() })
    });
    let mut m = Mcp::init(&home);
    let r = m.call("program_status", json!({}));
    assert_eq!(r["isError"], true);
    assert_eq!(r["structuredContent"]["code"], "out_of_range");
    assert_eq!(r["structuredContent"]["field"], "width");
    assert!(text(&r).contains("La larghezza va da 0,5 a 12 mm.") && text(&r).contains("Nothing was changed"), "{r}");
    m.finish();
}

#[test]
fn unknown_tools_and_bad_arguments_reach_nothing() {
    let home = Home::new("unknown");
    let calls = Arc::new(AtomicUsize::new(0));
    let c = calls.clone();
    let _p = program(&home.data_dir(), move |_, _| {
        c.fetch_add(1, Ordering::SeqCst);
        Reply::Ok(json!(null))
    });
    let mut m = Mcp::init(&home);
    let r = m.request("tools/call", json!({ "name": "delete_everything", "arguments": {} }));
    assert_eq!(r["error"]["code"], -32602, "{r}");
    let r = m.request("tools/call", json!({ "name": "program_status", "arguments": [1, 2] }));
    assert_eq!(r["result"]["isError"], true, "{r}");
    assert_eq!(calls.load(Ordering::SeqCst), 0);
    m.finish();
}

#[test]
fn the_instructions_come_from_the_assistente_folder() {
    let home = Home::new("instructions");
    std::fs::create_dir_all(home.assistant()).unwrap();
    std::fs::write(home.assistant().join("manuale-modelli.md"), "# Manuale\nUsa i millimetri.").unwrap();
    let mut m = Mcp::init(&home);

    // the tool, with the program closed: the manual is there, the rules are missing and say where they go
    let r = m.call("read_instructions", json!({}));
    assert_eq!(r["isError"], false);
    let t = text(&r);
    assert!(t.contains("Usa i millimetri."), "{t}");
    assert!(t.contains("regole-digitalizzatore.md") && t.contains("ASSISTENTE"), "{t}");
    let r = m.call("read_instructions", json!({ "which": "manual" }));
    assert!(text(&r).contains("Usa i millimetri.") && !text(&r).contains("regole-digitalizzatore"));
    let r = m.call("read_instructions", json!({ "which": "everything" }));
    assert_eq!(r["isError"], true);

    // prompts
    let prompts = m.request("prompts/list", json!({}))["result"]["prompts"].clone();
    assert_eq!(prompts.as_array().unwrap().len(), 2);
    let r = m.request("prompts/get", json!({ "name": "manuale_per_modelli" }));
    assert!(r["result"]["messages"][0]["content"]["text"].as_str().unwrap().contains("Usa i millimetri."));
    assert_eq!(m.request("prompts/get", json!({ "name": "x" }))["error"]["code"], -32602);

    // resources: read from the disk each time (a file changed while the server runs is read anew)
    let list = m.request("resources/list", json!({}))["result"]["resources"].clone();
    let uris: Vec<_> = list.as_array().unwrap().iter().map(|r| r["uri"].as_str().unwrap().to_string()).collect();
    assert_eq!(uris, ["novastitch://assistente/manuale-modelli.md", "novastitch://assistente/regole-digitalizzatore.md"]);
    std::fs::write(home.assistant().join("regole-digitalizzatore.md"), "Tatami 0,4 mm.").unwrap();
    let r = m.request("resources/read", json!({ "uri": "novastitch://assistente/regole-digitalizzatore.md" }));
    assert_eq!(r["result"]["contents"][0]["text"], "Tatami 0,4 mm.");
    std::fs::remove_file(home.assistant().join("manuale-modelli.md")).unwrap();
    let r = m.request("resources/read", json!({ "uri": "novastitch://assistente/manuale-modelli.md" }));
    assert_eq!(r["error"]["code"], -32002);
    // nothing outside the two files can be read
    for uri in ["novastitch://assistente/../ponte.json", "file:///etc/passwd", "novastitch://assistente/LEGGIMI.txt"] {
        assert_eq!(m.request("resources/read", json!({ "uri": uri }))["error"]["code"], -32002, "{uri}");
    }
    m.finish();
}

#[test]
fn broken_messages_get_an_error_and_the_server_goes_on() {
    let home = Home::new("broken");
    let mut m = Mcp::init(&home);
    assert_eq!(m.send_raw("{not json")["error"]["code"], -32700);
    assert_eq!(m.request("no/such/method", json!({}))["error"]["code"], -32601);
    // a batch gets its answers in one array (notifications in it get none)
    let r = m.send_raw(&json!([{ "jsonrpc": "2.0", "id": 90, "method": "ping" }, { "jsonrpc": "2.0", "method": "notifications/initialized" }]).to_string());
    assert_eq!(r, json!([{ "jsonrpc": "2.0", "id": 90, "result": {} }]));
    assert_eq!(m.request("ping", json!({}))["result"], json!({}));
    m.finish();
}
