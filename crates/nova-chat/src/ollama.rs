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

/// The conversation as Ollama reads it. A tool's picture goes in a user message right after the results
/// (Ollama's tool messages carry text only).
pub(crate) fn messages(system: &str, msgs: &[crate::turn::Msg]) -> Vec<Value> {
    use crate::turn::{Msg, Part};
    let mut out = vec![json!({ "role": "system", "content": system })];
    for m in msgs {
        match m {
            Msg::User { content } => {
                let text = content.iter().filter_map(|p| if let Part::Text { text } = p { Some(text.as_str()) } else { None }).collect::<Vec<_>>().join("\n\n");
                let images: Vec<&str> = content.iter().filter_map(|p| if let Part::Image(i) = p { Some(i.data.as_str()) } else { None }).collect();
                let mut u = json!({ "role": "user", "content": text });
                if !images.is_empty() {
                    u["images"] = json!(images);
                }
                out.push(u);
            }
            Msg::Assistant { text, calls, raw } => out.push(match raw {
                Some(r @ Value::Object(_)) => r.clone(),
                _ => json!({
                    "role": "assistant",
                    "content": text,
                    "tool_calls": calls.iter().map(|k| json!({ "function": { "name": k.name, "arguments": k.args } })).collect::<Vec<_>>(),
                }),
            }),
            Msg::Tool { results } => {
                for r in results {
                    out.push(json!({ "role": "tool", "tool_name": r.name, "content": r.text }));
                }
                for r in results.iter().filter(|r| r.image.is_some()) {
                    let i = r.image.as_ref().unwrap();
                    out.push(json!({ "role": "user", "content": format!("[the picture returned by {}]", r.name), "images": [i.data] }));
                }
            }
        }
    }
    out
}

pub(crate) fn turn_body(model: &str, turn: &crate::turn::Turn) -> Value {
    json!({
        "model": model,
        "stream": false,
        "messages": messages(&turn.system, &turn.messages),
        "tools": turn.tools.iter().map(|t| json!({ "type": "function", "function": { "name": t.name, "description": t.description, "parameters": t.input_schema } })).collect::<Vec<_>>(),
    })
}

/// One turn of the chat. A model's first answer can be slow (it is loaded): five minutes.
pub async fn turn(http: &reqwest::Client, base: &str, model: &str, turn: &crate::turn::Turn) -> Result<crate::turn::Answer, ChatError> {
    use crate::turn::{Answer, Call, Stop};
    let resp = http.post(format!("{base}/api/chat")).json(&turn_body(model, turn)).timeout(Duration::from_secs(300)).send().await.map_err(sent_error)?;
    let msg = read_json(resp, api_error).await?;
    if let Some(e) = msg.get("error").and_then(Value::as_str) {
        return Err(ChatError::new(ErrorCode::Http).with_detail(e));
    }
    let message = msg.get("message").filter(|m| m.is_object()).ok_or_else(|| ChatError::new(ErrorCode::BadAnswer).with_detail(msg.to_string()))?;
    let text = message.get("content").and_then(Value::as_str).unwrap_or("");
    let calls: Vec<Call> = message
        .get("tool_calls")
        .and_then(Value::as_array)
        .map(|cs| {
            cs.iter()
                .enumerate()
                .filter_map(|(n, c)| {
                    let f = c.get("function")?;
                    let name = f.get("name")?.as_str()?.to_string();
                    // arguments: an object, or (some models) the object as text
                    let args = match f.get("arguments") {
                        Some(Value::String(s)) => serde_json::from_str(s).unwrap_or(json!({})),
                        Some(v @ Value::Object(_)) => v.clone(),
                        _ => json!({}),
                    };
                    let id = c.get("id").and_then(Value::as_str).map(str::to_string).unwrap_or_else(|| format!("ollama-{n}"));
                    Some(Call { id, name, args })
                })
                .collect()
        })
        .unwrap_or_default();
    let stop = if !calls.is_empty() {
        Stop::Tools
    } else if msg.get("done_reason").and_then(Value::as_str) == Some("length") {
        Stop::MaxTokens
    } else {
        Stop::End
    };
    Ok(Answer { text: text.trim().to_string(), calls, stop, model: msg.get("model").and_then(Value::as_str).unwrap_or(model).to_string(), raw: message.clone() })
}
