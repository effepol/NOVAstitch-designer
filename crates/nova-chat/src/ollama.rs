//! Ollama, on the computer: no key. The installed models come from `/api/tags`, what each can do
//! (tools, images) from `/api/show`; the questions go to `/api/chat`, not streamed.

use std::time::Duration;

use serde_json::{json, Value};

use crate::{read_json, sent_error, ChatError, ErrorCode, ModelInfo};

pub const OLLAMA_BASE: &str = "http://localhost:11434";

fn api_error(status: u16, json: &Value, text: &str) -> ChatError {
    let message = json.get("error").and_then(Value::as_str).unwrap_or(text);
    let code = match status {
        404 => ErrorCode::NoModel,
        429 | 503 => ErrorCode::Busy,
        _ => ErrorCode::Http,
    };
    ChatError::new(code).with_status(status).with_detail(message)
}

/// The installed models, in Ollama's order, with what each can do (`None` when Ollama does not say:
/// an older Ollama has no «capabilities»).
pub async fn models(http: &reqwest::Client, base: &str) -> Result<Vec<ModelInfo>, ChatError> {
    let resp = http.get(format!("{base}/api/tags")).timeout(Duration::from_secs(10)).send().await.map_err(sent_error)?;
    let tags = read_json(resp, api_error).await?;
    let list = tags.get("models").and_then(Value::as_array).ok_or_else(|| ChatError::new(ErrorCode::BadAnswer).with_detail(tags.to_string()))?;
    let mut out = Vec::new();
    for m in list {
        let Some(id) = m.get("name").or_else(|| m.get("model")).and_then(Value::as_str) else { continue };
        let caps = capabilities(http, base, id).await;
        let has = |c: &str| caps.as_ref().map(|cs| cs.iter().any(|x| x == c));
        out.push(ModelInfo { id: id.to_string(), name: id.to_string(), vision: has("vision"), tools: has("tools") });
    }
    Ok(out)
}

async fn capabilities(http: &reqwest::Client, base: &str, model: &str) -> Option<Vec<String>> {
    let resp = http.post(format!("{base}/api/show")).json(&json!({ "model": model })).timeout(Duration::from_secs(10)).send().await.ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let shown: Value = resp.json().await.ok()?;
    let caps = shown.get("capabilities")?.as_array()?;
    Some(caps.iter().filter_map(Value::as_str).map(str::to_string).collect())
}

/// One question, one answer. A model loading for the first time can take a while: two minutes.
pub async fn ask(http: &reqwest::Client, base: &str, model: &str, question: &str) -> Result<(String, String), ChatError> {
    let body = json!({
        "model": model,
        "stream": false,
        "messages": [{ "role": "user", "content": question }],
    });
    let resp = http.post(format!("{base}/api/chat")).json(&body).timeout(Duration::from_secs(120)).send().await.map_err(sent_error)?;
    let msg = read_json(resp, api_error).await?;
    if let Some(e) = msg.get("error").and_then(Value::as_str) {
        return Err(ChatError::new(ErrorCode::Http).with_detail(e));
    }
    let text = msg.pointer("/message/content").and_then(Value::as_str).ok_or_else(|| ChatError::new(ErrorCode::BadAnswer).with_detail(msg.to_string()))?;
    let answered = msg.get("model").and_then(Value::as_str).unwrap_or(model);
    Ok((answered.to_string(), text.trim().to_string()))
}
