//! NOVAstitch (module 0, board B92): the radius of a rectangular hoop's rounded corners goes through the
//! engine: read, written back, and not written when there is none (files as before, byte for byte).

use filum_core::model::Document;

fn through(hoop: &str) -> serde_json::Value {
    let mut doc = serde_json::to_value(Document::default()).unwrap();
    doc["hoop"] = serde_json::from_str(hoop).unwrap();
    let read: Document = serde_json::from_value(doc).unwrap();
    serde_json::to_value(&read).unwrap()["hoop"].clone()
}

#[test]
fn a_hoops_corner_radius_is_kept() {
    let hoop = through(r#"{"name":"130 × 180 mm","width":130.0,"height":180.0,"cornerRadius":25.0}"#);
    assert_eq!(hoop["cornerRadius"], 25.0, "{hoop}");
}

#[test]
fn a_hoop_with_square_corners_is_written_as_before() {
    for r in ["", r#","cornerRadius":0"#] {
        let hoop = through(&format!(r#"{{"name":"100","width":100.0,"height":100.0{r}}}"#));
        assert_eq!(hoop, serde_json::json!({"name": "100", "width": 100.0, "height": 100.0}));
    }
}
