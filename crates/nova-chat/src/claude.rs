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
