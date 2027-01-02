//! `novastitch mcp`: the MCP server an assistant app starts (NOVAstitch module p, the human decision-maker 05/12).
//!
//! The app (Claude for desktop, Claude Code, opencode, Gemini CLI…) starts `novastitch mcp` and talks
//! to it on stdin and stdout: one JSON-RPC message per line (the MCP stdio transport). This server
//! does nothing to a design by itself: every tool of the design is sent through the bridge
//! (crates/nova-ponte) to NOVAstitch Designer, open on this computer with its switch on
//! (Preferences ▸ Assisted). With the program closed those tools do nothing and say so.
//!
//! The instructions for the model (the manual for models, the digitizer's rules) are the user's
//! files in the ASSISTENTE folder of the program's data folder: offered as prompts, resources and
//! the tool `read_instructions`, read from the disk on every request, with the program closed too.
//!
//! The tools are listed in ui/src/nova/assistente/strumenti.json, which the program reads too.

use std::io::Write;
use std::path::PathBuf;
use std::time::Duration;

use nova_ponte::client::{self, CallError};
use nova_ponte::dir::{self, ASSISTANT_DIR};
use serde_json::{json, Value};

/// The MCP versions this server speaks, newest first.
const VERSIONS: [&str; 3] = ["2025-06-18", "2025-03-26", "2024-11-05"];

/// How long a tool may take in the program (the program has its own, shorter, limit).
const CALL_TIMEOUT: Duration = Duration::from_secs(60);

const CATALOGUE: &str = include_str!("../../../ui/src/nova/assistente/strumenti.json");

/// The two files of the ASSISTENTE folder: file name, prompt name, title, what it is.
const FILES: [(&str, &str, &str, &str); 2] = [
    ("manuale-modelli.md", "manuale_per_modelli", "Manuale per modelli", "How to work in NOVAstitch Designer: the tools, units and steps (the manual for models)."),
    ("regole-digitalizzatore.md", "regole_del_digitalizzatore", "Regole del digitalizzatore", "The digitizer's rules: densities, stitch choices, what to avoid."),
];

const INSTRUCTIONS: &str = "You work on the design open in NOVAstitch Designer, an embroidery digitizing program, through these tools. \
The user decides; you carry out what they ask. Every change you make is one step the user can undo (Ctrl Z). \
Before your first action, call read_instructions. The program must be open on this computer, with the assistant switched on \
(Preferences ▸ Assisted): otherwise the design tools do nothing and say so. A refused action changed nothing; its reason says why. \
Write plain text: no emoji. Do not apologize and do not comment on the user's feelings (no «I understand your frustration»); do not flatter the user or praise their requests. If a value looks wrong for the design, even when it is within the limits (a 5000 mm rectangle on a 100 mm hoop, a density far from the usual), ask the user before you use it.";

pub fn run() -> Result<(), String> {
    let server = Server::new(dir::data_dir());
    let stdin = std::io::stdin();
    let mut out = std::io::stdout().lock();
    let mut input = stdin.lock();
    loop {
        let line = match nova_ponte::read_line_limited(&mut input, nova_ponte::MAX_LINE) {
            Ok(Some(l)) => l,
            Ok(None) => return Ok(()),
            Err(e) => {
                // a line too long: answer it as a parse error and go on with the next
                if e.kind() == std::io::ErrorKind::InvalidData {
                    send(&mut out, &error(&Value::Null, -32700, "message too long"))?;
                    continue;
                }
                return Err(format!("mcp: {e}"));
            }
        };
        if line.trim().is_empty() {
            continue;
        }
        if let Some(reply) = server.handle_line(&line) {
            send(&mut out, &reply)?;
        }
    }
}

fn send(out: &mut impl Write, v: &Value) -> Result<(), String> {
    writeln!(out, "{v}").and_then(|_| out.flush()).map_err(|e| format!("mcp: {e}"))
}

fn result(id: &Value, r: Value) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "result": r })
}

fn error(id: &Value, code: i64, message: &str) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "error": { "code": code, "message": message } })
}

/// A tool's answer the model reads: text, and an error flag for a refusal.
fn tool_text(text: impl Into<String>, is_error: bool) -> Value {
    json!({ "content": [{ "type": "text", "text": text.into() }], "isError": is_error })
}

/// The program's answer as a tool result: its JSON as text and structured content. A picture
/// (`image: {mime_type, data}`, look_at_design) goes to the model as an image block, before the text;
/// its base64 is left out of the text and of the structured content.
fn program_answer(mut v: Value) -> Value {
    let image = match v.get_mut("image").and_then(|i| i.as_object_mut()) {
        Some(img) => match (img.remove("data"), img.get("mime_type").and_then(|m| m.as_str()).map(str::to_string)) {
            (Some(Value::String(data)), Some(mime)) => Some((data, mime)),
            _ => None,
        },
        None => None,
    };
    if image.is_some() {
        if let Some(o) = v.as_object_mut() {
            o.remove("image");
        }
    }
    let text = if let Value::String(s) = &v { s.clone() } else { v.to_string() };
    let mut r = tool_text(text, false);
    if let Some((data, mime)) = image {
        let content = r["content"].as_array_mut().expect("tool_text has content");
        content.insert(0, json!({ "type": "image", "data": data, "mimeType": mime }));
    }
    if v.is_object() {
        r["structuredContent"] = v;
    }
    r
}

pub struct Server {
    data_dir: Option<PathBuf>,
    tools: Vec<Value>,
    next_id: std::cell::Cell<u64>,
}

impl Server {
    pub fn new(data_dir: Option<PathBuf>) -> Server {
        let catalogue: Value = serde_json::from_str(CATALOGUE).expect("strumenti.json is JSON (checked by the tests)");
        let tools = catalogue["tools"].as_array().cloned().unwrap_or_default();
        Server { data_dir, tools, next_id: std::cell::Cell::new(1) }
    }

    /// The answer to one line from the app (None for a notification).
    pub fn handle_line(&self, line: &str) -> Option<Value> {
        match serde_json::from_str::<Value>(line) {
            Err(_) => Some(error(&Value::Null, -32700, "parse error: the message is not JSON")),
            // a batch (MCP 2025-03-26): the answers in one array
            Ok(Value::Array(batch)) => {
                if batch.is_empty() {
                    return Some(error(&Value::Null, -32600, "empty batch"));
                }
                let answers: Vec<Value> = batch.iter().filter_map(|m| self.handle(m)).collect();
                (!answers.is_empty()).then_some(Value::Array(answers))
            }
            Ok(m) => self.handle(&m),
        }
    }

    fn handle(&self, m: &Value) -> Option<Value> {
        let Some(method) = m.get("method").and_then(Value::as_str) else {
            // an answer from the app to a request of ours (we send none) or a malformed message
            return m.get("id").filter(|_| m.get("result").is_none() && m.get("error").is_none()).map(|id| error(id, -32600, "invalid request: no method"));
        };
        // a notification (no id): nothing to answer
        let id = m.get("id")?.clone();
        let p = m.get("params").cloned().unwrap_or(json!({}));
        Some(match method {
            "initialize" => result(&id, self.initialize(&p)),
            "ping" => result(&id, json!({})),
            "tools/list" => result(&id, json!({ "tools": self.tools.iter().map(public_tool).collect::<Vec<_>>() })),
            "tools/call" => match self.call_tool(&p) {
                Ok(r) => result(&id, r),
                Err((code, msg)) => error(&id, code, &msg),
            },
            "prompts/list" => result(&id, json!({ "prompts": FILES.iter().map(|(_, name, title, what)| json!({ "name": name, "title": title, "description": what })).collect::<Vec<_>>() })),
            "prompts/get" => match FILES.iter().find(|f| Some(f.1) == p["name"].as_str()) {
                Some(f) => result(&id, json!({ "description": f.3, "messages": [{ "role": "user", "content": { "type": "text", "text": self.instruction_text(f.0) } }] })),
                None => error(&id, -32602, "unknown prompt: the prompts are manuale_per_modelli and regole_del_digitalizzatore"),
            },
            "resources/list" => result(&id, json!({ "resources": FILES.iter().map(|(file, _, title, what)| json!({ "uri": uri(file), "name": file, "title": title, "description": what, "mimeType": "text/markdown" })).collect::<Vec<_>>() })),
            "resources/templates/list" => result(&id, json!({ "resourceTemplates": [] })),
            "resources/read" => match FILES.iter().find(|f| Some(uri(f.0).as_str()) == p["uri"].as_str()) {
                Some(f) => match self.read_instruction(f.0) {
                    Ok(text) => result(&id, json!({ "contents": [{ "uri": uri(f.0), "mimeType": "text/markdown", "text": text }] })),
                    Err(why) => error(&id, -32002, &why),
                },
                None => error(&id, -32002, "resource not found"),
            },
            _ => error(&id, -32601, &format!("method not found: {method}")),
        })
    }

    fn initialize(&self, p: &Value) -> Value {
        // the app's version if this server speaks it, else the newest this server speaks
        let asked = p["protocolVersion"].as_str().unwrap_or("");
        let version = VERSIONS.iter().find(|v| **v == asked).unwrap_or(&VERSIONS[0]);
        json!({
            "protocolVersion": version,
            "capabilities": { "tools": { "listChanged": false }, "prompts": { "listChanged": false }, "resources": { "listChanged": false, "subscribe": false } },
            "serverInfo": { "name": "novastitch", "title": "NOVAstitch Designer", "version": env!("CARGO_PKG_VERSION") },
            "instructions": INSTRUCTIONS,
        })
    }

    fn call_tool(&self, p: &Value) -> Result<Value, (i64, String)> {
        let name = p["name"].as_str().unwrap_or("");
        let Some(tool) = self.tools.iter().find(|t| t["name"] == name) else {
            return Err((-32602, format!("unknown tool «{name}»")));
        };
        let args = match p.get("arguments") {
            None | Some(Value::Null) => json!({}),
            Some(a @ Value::Object(_)) => a.clone(),
            Some(_) => return Ok(tool_text("Rifiutato: gli argomenti non sono un oggetto. / Refused: the arguments are not an object.", true)),
        };
        if tool["where"] == "local" {
            return Ok(self.local_tool(name, &args));
        }
        Ok(self.program_tool(name, args))
    }

    fn local_tool(&self, name: &str, args: &Value) -> Value {
        match name {
            "read_instructions" => {
                let which = args["which"].as_str().unwrap_or("all");
                let files: Vec<_> = match which {
                    "all" => FILES.iter().collect(),
                    "manual" => FILES.iter().take(1).collect(),
                    "rules" => FILES.iter().skip(1).collect(),
                    _ => return tool_text(format!("Rifiutato: which = «{which}»; valori validi: all, manual, rules. / Refused: which must be all, manual or rules."), true),
                };
                // each file under its name, as it is (its own headings stay its own)
                let text = files.iter().map(|f| format!("=== {} ===\n{}", f.0, self.instruction_text(f.0))).collect::<Vec<_>>().join("\n\n");
                tool_text(text, false)
            }
            _ => tool_text(format!("Strumento «{name}» senza risposta locale. / Tool «{name}» has no local answer."), true),
        }
    }

    fn program_tool(&self, name: &str, args: Value) -> Value {
        let Some(data_dir) = &self.data_dir else {
            return tool_text("Non trovo la cartella dei dati del programma su questo computer: niente è stato fatto. / The program's data folder cannot be found on this computer: nothing was done.", true);
        };
        let id = self.next_id.get();
        self.next_id.set(id + 1);
        match client::call(data_dir, id, name, args, CALL_TIMEOUT) {
            Ok(v) => program_answer(v),
            Err(CallError::NotOpen) => tool_text(
                "NOVAstitch Designer non è aperto, oppure l'assistente è spento (Preferenze ▸ Assistito): niente è stato fatto. Chiedi all'utente di aprire il programma e accendere l'assistente. \
                 / NOVAstitch Designer is not open, or the assistant is off (Preferences ▸ Assisted): nothing was done. Ask the user to open the program and switch the assistant on.",
                true,
            ),
            Err(CallError::Refused(r)) => {
                let field = r.field.as_deref().map(|f| format!(", campo / field «{f}»")).unwrap_or_default();
                let mut out = tool_text(format!("Rifiutato / Refused [{}{field}]: {}\nNiente è stato cambiato. / Nothing was changed.", r.code, r.reason), true);
                out["structuredContent"] = json!({ "refused": true, "code": r.code, "field": r.field, "reason": r.reason });
                out
            }
            Err(CallError::Timeout) => tool_text(
                "Il programma non ha risposto in tempo. L'azione potrebbe essere stata fatta comunque: leggi il disegno prima di riprovare. \
                 / The program did not answer in time. The action may have been done all the same: read the design before trying again.",
                true,
            ),
            Err(CallError::OtherProtocol(p)) => tool_text(
                format!("Il programma è di un'altra versione (protocollo {p}): installa la stessa versione di NOVAstitch Designer e di novastitch. / The program is another version (protocol {p}): install the same version of NOVAstitch Designer and novastitch."),
                true,
            ),
            Err(CallError::Broken(e)) => tool_text(format!("Collegamento con il programma non riuscito: {e}. Niente è stato fatto. / The connection to the program failed: {e}. Nothing was done."), true),
        }
    }

    fn assistant_dir(&self) -> Option<PathBuf> {
        self.data_dir.as_ref().map(|d| d.join(ASSISTANT_DIR))
    }

    fn read_instruction(&self, file: &str) -> Result<String, String> {
        let Some(dir) = self.assistant_dir() else { return Err("the program's data folder cannot be found on this computer".into()) };
        let path = dir.join(file);
        std::fs::read_to_string(&path).map_err(|e| {
            if e.kind() == std::io::ErrorKind::NotFound {
                format!("{} non c'è: mettilo nella cartella {} / {} is missing: put it in the folder {}", file, dir.display(), file, dir.display())
            } else {
                format!("{}: {e}", path.display())
            }
        })
    }

    /// The file's text, or what to do when it is missing (prompts and the tool always give text).
    fn instruction_text(&self, file: &str) -> String {
        self.read_instruction(file).unwrap_or_else(|why| format!("({why})"))
    }
}

fn uri(file: &str) -> String {
    format!("novastitch://assistente/{file}")
}

/// A tool as the app sees it (without this server's own field `where`).
fn public_tool(t: &Value) -> Value {
    let mut t = t.clone();
    if let Some(o) = t.as_object_mut() {
        o.remove("where");
    }
    t
}
