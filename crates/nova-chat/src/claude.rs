//! Claude, through Anthropic's API (raw HTTP: Rust has no official SDK). The key goes in `x-api-key`,
//! the API version in `anthropic-version`; no sampling fields (the 2026-10-21 version refuses them).

use std::time::Duration;

use serde_json::{json, Value};

use crate::{read_json, sent_error, ChatError, ErrorCode, ModelInfo};

pub const CLAUDE_BASE: &str = "https://api.anthropic.com";
pub const ANTHROPIC_VERSION: &str = "2026-10-21";
/// The model when the user has not chosen one.
pub const CLAUDE_DEFAULT_MODEL: &str = "claude-opus-5-5";

fn get(http: &reqwest::Client, url: String, key: &str) -> reqwest::RequestBuilder {
    http.get(url).header("x-api-key", key).header("anthropic-version", ANTHROPIC_VERSION)
}

/// Anthropic's error, by status and `error.type` (never by its words); the message as the detail.
fn api_error(status: u16, json: &Value, text: &str) -> ChatError {
    let kind = json.pointer("/error/type").and_then(Value::as_str).unwrap_or("");
    let message = json.pointer("/error/message").and_then(Value::as_str).unwrap_or(text);
    let code = match (status, kind) {
        (401, _) | (403, _) | (_, "authentication_error") | (_, "permission_error") => ErrorCode::BadKey,
        (402, _) | (_, "billing_error") => ErrorCode::NoCredit,
        (404, _) | (_, "not_found_error") => ErrorCode::NoModel,
        (429, _) | (529, _) | (_, "rate_limit_error") | (_, "overloaded_error") => ErrorCode::Busy,
        (504, _) | (_, "timeout_error") => ErrorCode::Timeout,
        _ => ErrorCode::Http,
    };
    ChatError::new(code).with_status(status).with_detail(message)
}

/// The account's models, newest first (as the API gives them).
pub async fn models(http: &reqwest::Client, base: &str, key: &str) -> Result<Vec<ModelInfo>, ChatError> {
    let mut out = Vec::new();
    let mut after: Option<String> = None;
    // a few pages at most: a list of models is short
    for _ in 0..10 {
        let mut url = format!("{base}/v1/models?limit=100");
        if let Some(a) = &after {
            url.push_str("&after_id=");
            url.push_str(a);
        }
        let resp = get(http, url, key).timeout(Duration::from_secs(20)).send().await.map_err(sent_error)?;
        let page = read_json(resp, api_error).await?;
        let data = page.get("data").and_then(Value::as_array).ok_or_else(|| ChatError::new(ErrorCode::BadAnswer).with_detail(page.to_string()))?;
        for m in data {
            let Some(id) = m.get("id").and_then(Value::as_str) else { continue };
            let name = m.get("display_name").and_then(Value::as_str).unwrap_or(id);
            let vision = m.pointer("/capabilities/image_input/supported").and_then(Value::as_bool).or(Some(true));
            out.push(ModelInfo { id: id.to_string(), name: name.to_string(), vision, tools: Some(true) });
        }
        let more = page.get("has_more").and_then(Value::as_bool).unwrap_or(false);
        after = page.get("last_id").and_then(Value::as_str).map(str::to_string);
        if !more || after.is_none() {
            break;
        }
    }
    Ok(out)
}

/// One question, one answer: the model that answered and its text.
pub async fn ask(http: &reqwest::Client, base: &str, key: &str, model: &str, question: &str) -> Result<(String, String), ChatError> {
    let body = json!({
        "model": model,
        "max_tokens": 256,
        "messages": [{ "role": "user", "content": question }],
    });
    let resp = http
        .post(format!("{base}/v1/messages"))
        .header("x-api-key", key)
        .header("anthropic-version", ANTHROPIC_VERSION)
        .json(&body)
        .timeout(Duration::from_secs(60))
        .send()
        .await
        .map_err(sent_error)?;
    let msg = read_json(resp, api_error).await?;
    if msg.get("stop_reason").and_then(Value::as_str) == Some("refusal") {
        let why = msg.pointer("/stop_details/explanation").and_then(Value::as_str).unwrap_or("");
        return Err(ChatError::new(ErrorCode::Refused).with_detail(why));
    }
    let content = msg.get("content").and_then(Value::as_array).ok_or_else(|| ChatError::new(ErrorCode::BadAnswer).with_detail(msg.to_string()))?;
    let text: String = content
        .iter()
        .filter(|b| b.get("type").and_then(Value::as_str) == Some("text"))
        .filter_map(|b| b.get("text").and_then(Value::as_str))
        .collect::<Vec<_>>()
        .join("");
    let answered = msg.get("model").and_then(Value::as_str).unwrap_or(model);
    Ok((answered.to_string(), text.trim().to_string()))
}

/// The models that take Anthropic's server-side fallback: if the model declines, the same request goes on
/// with another model inside the same call (`fallbacks: "default"`, which picks it by the kind of refusal).
const WITH_FALLBACK: [&str; 5] = ["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1"];
const FALLBACK_BETA: &str = "server-side-fallback-2026-07-01";

fn image_block(i: &crate::turn::Image) -> Value {
    json!({ "type": "image", "source": { "type": "base64", "media_type": i.mime_type, "data": i.data } })
}

/// The conversation as Claude reads it.
pub(crate) fn messages(msgs: &[crate::turn::Msg]) -> Vec<Value> {
    use crate::turn::{Msg, Part};
    msgs.iter()
        .map(|m| match m {
            Msg::User { content } => json!({
                "role": "user",
                "content": content.iter().map(|p| match p {
                    Part::Text { text } => json!({ "type": "text", "text": text }),
                    Part::Image(i) => image_block(i),
                }).collect::<Vec<_>>(),
            }),
            Msg::Assistant { text, calls, raw } => {
                let content = match raw {
                    Some(r @ Value::Array(_)) => r.clone(),
                    _ => {
                        let mut c = Vec::new();
                        if !text.is_empty() {
                            c.push(json!({ "type": "text", "text": text }));
                        }
                        c.extend(calls.iter().map(|k| json!({ "type": "tool_use", "id": k.id, "name": k.name, "input": k.args })));
                        Value::Array(c)
                    }
                };
                json!({ "role": "assistant", "content": content })
            }
            Msg::Tool { results } => json!({
                "role": "user",
                "content": results.iter().map(|r| {
                    let mut content = vec![json!({ "type": "text", "text": r.text })];
                    if let Some(i) = &r.image {
                        content.push(image_block(i));
                    }
                    json!({ "type": "tool_result", "tool_use_id": r.id, "content": content, "is_error": !r.ok })
                }).collect::<Vec<_>>(),
            }),
        })
        .collect()
}

/// The request of one turn (separate from the call, for the tests).
pub(crate) fn turn_body(model: &str, turn: &crate::turn::Turn) -> Value {
    let mut body = json!({
        "model": model,
        "max_tokens": 16000,
        // the instructions and the tools are the same at every turn: cached
        "cache_control": { "type": "ephemeral" },
        "system": turn.system,
        "tools": turn.tools.iter().map(|t| json!({ "name": t.name, "description": t.description, "input_schema": t.input_schema })).collect::<Vec<_>>(),
        "messages": messages(&turn.messages),
    });
    if WITH_FALLBACK.contains(&model) {
        body["fallbacks"] = json!("default");
    }
    body
}

/// One turn of the chat.
pub async fn turn(http: &reqwest::Client, base: &str, key: &str, model: &str, turn: &crate::turn::Turn) -> Result<crate::turn::Answer, ChatError> {
    use crate::turn::{Answer, Call, Stop};
    let mut req = http
        .post(format!("{base}/v1/messages"))
        .header("x-api-key", key)
        .header("anthropic-version", ANTHROPIC_VERSION)
        .json(&turn_body(model, turn))
        .timeout(Duration::from_secs(300));
    if WITH_FALLBACK.contains(&model) {
        req = req.header("anthropic-beta", FALLBACK_BETA);
    }
    let resp = req.send().await.map_err(sent_error)?;
    let msg = read_json(resp, api_error).await?;
    if msg.get("stop_reason").and_then(Value::as_str) == Some("refusal") {
        let why = msg.pointer("/stop_details/explanation").and_then(Value::as_str).unwrap_or("");
        return Err(ChatError::new(ErrorCode::Refused).with_detail(why));
    }
    let content = msg.get("content").and_then(Value::as_array).ok_or_else(|| ChatError::new(ErrorCode::BadAnswer).with_detail(msg.to_string()))?;
    let kind = |b: &Value, k: &str| b.get("type").and_then(Value::as_str) == Some(k);
    let text = content.iter().filter(|b| kind(b, "text")).filter_map(|b| b.get("text").and_then(Value::as_str)).collect::<Vec<_>>().join("");
    let calls: Vec<Call> = content
        .iter()
        .filter(|b| kind(b, "tool_use"))
        .filter_map(|b| Some(Call { id: b.get("id")?.as_str()?.to_string(), name: b.get("name")?.as_str()?.to_string(), args: b.get("input").cloned().unwrap_or(json!({})) }))
        .collect();
    let stop = match msg.get("stop_reason").and_then(Value::as_str) {
        Some("max_tokens") => Stop::MaxTokens,
        _ if !calls.is_empty() => Stop::Tools,
        _ => Stop::End,
    };
    Ok(Answer { text: text.trim().to_string(), calls, stop, model: msg.get("model").and_then(Value::as_str).unwrap_or(model).to_string(), raw: Value::Array(content.clone()) })
}
