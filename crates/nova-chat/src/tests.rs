//! Module p, phase 4, block 1: the connections, against fake providers on 127.0.0.1. What is checked:
//! the requests as each provider wants them (address, key and version headers, body), the answers read,
//! and every error with its code (wrong key, no credit, model missing, busy, Ollama off, a bad address).
//! Claude and Ollama themselves: not verifiable from here (Signor Poletti's test).

use serde_json::json;

use crate::fake::{start, Seen};
use crate::*;

fn claude(base: &str, model: Option<&str>) -> Connection {
    Connection { provider: Provider::Claude, base_url: Some(base.to_string()), model: model.map(str::to_string) }
}
fn ollama(base: &str, model: Option<&str>) -> Connection {
    Connection { provider: Provider::Ollama, base_url: Some(base.to_string()), model: model.map(str::to_string) }
}
fn err(code: ErrorCode, status: u16, kind: &str, msg: &str) -> (u16, String) {
    let _ = code;
    (status, json!({ "type": "error", "error": { "type": kind, "message": msg } }).to_string())
}

#[tokio::test]
async fn claude_models_and_try() {
    let fake = start(|s: &Seen| match (s.method.as_str(), s.path.as_str()) {
        ("GET", p) if p.starts_with("/v1/models") && !p.contains("after_id") => (
            200,
            json!({ "data": [
                { "id": "claude-opus-5-5", "display_name": "Claude Opus 5.5", "capabilities": { "image_input": { "supported": true } } },
                { "id": "claude-sonnet-5-5", "display_name": "Claude Sonnet 5.5" }
            ], "has_more": true, "last_id": "claude-sonnet-5-5" })
            .to_string(),
        ),
        ("GET", p) if p.contains("after_id=claude-sonnet-5-5") => {
            (200, json!({ "data": [{ "id": "claude-haiku-5-5", "display_name": "Claude Haiku 5.5", "capabilities": { "image_input": { "supported": false } } }], "has_more": false }).to_string())
        }
        ("POST", "/v1/messages") => (200, json!({ "model": s.body["model"], "stop_reason": "end_turn", "content": [{ "type": "thinking", "thinking": "" }, { "type": "text", "text": " ok " }] }).to_string()),
        _ => (500, "{}".into()),
    })
    .await;
    let http = client();

    let list = models(&http, &claude(&fake.base, None), Some("sk-ant-prova")).await.unwrap();
    assert_eq!(list.iter().map(|m| m.id.as_str()).collect::<Vec<_>>(), ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"], "the models, every page");
    assert_eq!(list[0].name, "Claude Opus 5.5");
    assert_eq!((list[0].vision, list[0].tools), (Some(true), Some(true)));
    assert_eq!(list[2].vision, Some(false), "a model that does not see images, as the API says");

    let tried = try_it(&http, &claude(&fake.base, None), Some("sk-ant-prova")).await.unwrap();
    assert_eq!((tried.model.as_str(), tried.reply.as_str()), (CLAUDE_DEFAULT_MODEL, "ok"), "no model chosen: the default one; the text only");

    let seen = fake.seen.lock().unwrap().clone();
    for s in &seen {
        assert_eq!(s.header("x-api-key"), Some("sk-ant-prova"), "the key in x-api-key");
        assert_eq!(s.header("anthropic-version"), Some(ANTHROPIC_VERSION));
        assert!(s.header("authorization").is_none());
    }
    let ask = seen.iter().find(|s| s.method == "POST").unwrap();
    assert_eq!(ask.body["messages"], json!([{ "role": "user", "content": TRY_QUESTION }]));
    assert!(ask.body.get("temperature").is_none() && ask.body["max_tokens"].as_u64().unwrap() > 0, "no sampling fields (refused by the 2026-10-21 version)");

    let tried = try_it(&http, &claude(&fake.base, Some(" claude-haiku-5-5 ")), Some("k")).await.unwrap();
    assert_eq!(tried.model, "claude-haiku-5-5", "the chosen model, trimmed");
}

#[tokio::test]
async fn claude_errors() {
    let fake = start(|s: &Seen| {
        let model = s.body["model"].as_str().unwrap_or("");
        match model {
            _ if s.header("x-api-key") == Some("sbagliata") => err(ErrorCode::BadKey, 401, "authentication_error", "invalid x-api-key"),
            "senza-credito" => err(ErrorCode::NoCredit, 402, "billing_error", "Your credit balance is too low"),
            "claude-inesistente" => err(ErrorCode::NoModel, 404, "not_found_error", "model: claude-inesistente"),
            "occupato" => err(ErrorCode::Busy, 529, "overloaded_error", "Overloaded"),
            "rifiuta" => (200, json!({ "stop_reason": "refusal", "stop_details": { "type": "refusal", "category": null, "explanation": "no" }, "content": [] }).to_string()),
            "strano" => (200, "non è json".into()),
            _ => err(ErrorCode::Http, 500, "api_error", "Internal"),
        }
    })
    .await;
    let http = client();
    let code = |r: Result<Tried, ChatError>| r.unwrap_err();

    let e = code(try_it(&http, &claude(&fake.base, Some("claude-opus-5-5")), Some("sbagliata")).await);
    assert_eq!((e.code, e.status, e.detail.as_deref()), (ErrorCode::BadKey, Some(401), Some("invalid x-api-key")), "a wrong key, with the provider's message");
    assert!(!e.to_string().contains("sbagliata"), "the key is never in the error");
    let e = models(&http, &claude(&fake.base, None), Some("sbagliata")).await.unwrap_err();
    assert_eq!(e.code, ErrorCode::BadKey, "the list of models with a wrong key");
    assert_eq!(code(try_it(&http, &claude(&fake.base, Some("senza-credito")), Some("k")).await).code, ErrorCode::NoCredit);
    assert_eq!(code(try_it(&http, &claude(&fake.base, Some("claude-inesistente")), Some("k")).await).code, ErrorCode::NoModel);
    assert_eq!(code(try_it(&http, &claude(&fake.base, Some("occupato")), Some("k")).await).code, ErrorCode::Busy);
    assert_eq!(code(try_it(&http, &claude(&fake.base, Some("rifiuta")), Some("k")).await).code, ErrorCode::Refused);
    assert_eq!(code(try_it(&http, &claude(&fake.base, Some("strano")), Some("k")).await).code, ErrorCode::BadAnswer);
    let e = code(try_it(&http, &claude(&fake.base, Some("altro")), Some("k")).await);
    assert_eq!((e.code, e.status), (ErrorCode::Http, Some(500)));

    let before = fake.seen.lock().unwrap().len();
    assert_eq!(code(try_it(&http, &claude(&fake.base, None), None).await).code, ErrorCode::NoKey, "no key: refused before any call");
    assert_eq!(code(try_it(&http, &claude(&fake.base, None), Some("  ")).await).code, ErrorCode::NoKey);
    assert_eq!(fake.seen.lock().unwrap().len(), before, "  nothing sent");
}

#[tokio::test]
async fn ollama_models_and_try() {
    let fake = start(|s: &Seen| match (s.method.as_str(), s.path.as_str()) {
        ("GET", "/api/tags") => (200, json!({ "models": [{ "name": "qwen3-vl:8b" }, { "name": "llama3.2:3b" }, { "name": "vecchio:1b" }] }).to_string()),
        ("POST", "/api/show") => match s.body["model"].as_str() {
            Some("qwen3-vl:8b") => (200, json!({ "capabilities": ["completion", "tools", "vision"] }).to_string()),
            Some("llama3.2:3b") => (200, json!({ "capabilities": ["completion", "tools"] }).to_string()),
            _ => (200, json!({ "details": {} }).to_string()),
        },
        ("POST", "/api/chat") if s.body["model"] == "mancante:1b" => (404, json!({ "error": "model \"mancante:1b\" not found, try pulling it first" }).to_string()),
        ("POST", "/api/chat") => (200, json!({ "model": s.body["model"], "message": { "role": "assistant", "content": "ok\n" }, "done": true }).to_string()),
        _ => (500, "{}".into()),
    })
    .await;
    let http = client();

    let list = models(&http, &ollama(&format!("{}/", fake.base), None), None).await.unwrap();
    assert_eq!(list.len(), 3, "the installed models (the final «/» of the address is fine)");
    assert_eq!((list[0].id.as_str(), list[0].vision, list[0].tools), ("qwen3-vl:8b", Some(true), Some(true)));
    assert_eq!((list[1].vision, list[1].tools), (Some(false), Some(true)), "  a model without images");
    assert_eq!((list[2].vision, list[2].tools), (None, None), "  an older Ollama that does not say: unknown");

    let tried = try_it(&http, &ollama(&fake.base, Some("llama3.2:3b")), None).await.unwrap();
    assert_eq!((tried.model.as_str(), tried.reply.as_str()), ("llama3.2:3b", "ok"));
    let seen = fake.seen.lock().unwrap().clone();
    let chat = seen.iter().find(|s| s.path == "/api/chat").unwrap();
    assert_eq!(chat.body["stream"], json!(false), "not streamed");
    assert_eq!(chat.body["messages"][0]["content"], json!(TRY_QUESTION));
    assert!(seen.iter().all(|s| s.header("x-api-key").is_none() && s.header("authorization").is_none()), "  no key to Ollama");

    let e = try_it(&http, &ollama(&fake.base, Some("mancante:1b")), None).await.unwrap_err();
    assert_eq!((e.code, e.status), (ErrorCode::NoModel, Some(404)), "a model not installed");
    assert!(e.detail.unwrap().contains("not found"), "  with Ollama's message");
    assert_eq!(try_it(&http, &ollama(&fake.base, None), None).await.unwrap_err().code, ErrorCode::NoModelChosen, "no model chosen: refused");
}

#[tokio::test]
async fn ollama_off_and_bad_addresses() {
    // a port nobody listens on: Ollama not running
    let free = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
    let base = format!("http://{}", free.local_addr().unwrap());
    drop(free);
    let http = client();
    let e = models(&http, &ollama(&base, None), None).await.unwrap_err();
    assert_eq!(e.code, ErrorCode::Unreachable, "Ollama off: unreachable ({e})");
    assert_eq!(try_it(&http, &ollama(&base, Some("x")), None).await.unwrap_err().code, ErrorCode::Unreachable);

    for bad in ["localhost:11434", "ftp://localhost", "http://", "nonsense"] {
        assert_eq!(models(&http, &ollama(bad, None), None).await.unwrap_err().code, ErrorCode::BadAddress, "a bad address: {bad}");
    }
    let usual = Connection { provider: Provider::Ollama, base_url: Some("  ".into()), model: None };
    assert_eq!(base_of(&usual), OLLAMA_BASE, "an empty address: the usual one");
    assert_eq!(base_of(&Connection { provider: Provider::Claude, base_url: None, model: None }), CLAUDE_BASE);
}

fn base_of(c: &Connection) -> String {
    crate::base(c).unwrap()
}

#[test]
fn the_window_reads_errors_and_connections() {
    let e = ChatError::new(ErrorCode::NoModelChosen);
    assert_eq!(serde_json::to_value(&e).unwrap(), json!({ "code": "no_model_chosen" }), "an error for the window: its code");
    let c: Connection = serde_json::from_value(json!({ "provider": "ollama", "base_url": "http://localhost:11434" })).unwrap();
    assert_eq!((c.provider, c.model), (Provider::Ollama, None), "a connection from the window");
    assert_eq!(Provider::Claude.key_name(), Some("anthropic"));
    assert_eq!(Provider::Ollama.key_name(), None, "Ollama: no key");
    let long = ChatError::new(ErrorCode::Http).with_detail("x".repeat(5000));
    assert_eq!(long.detail.unwrap().len(), 300, "the provider's message, short");
}
