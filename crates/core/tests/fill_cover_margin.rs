//! NOVAstitch (module 0, contract rev 1951, 2294): the fills' cover margin is the design's
//! `nova.optimizer.fillMargin`, given to the engine (`fill_margin_of`, `Engine::set_cover_margin`):
//! the way in from the user's S keeps that far from the drawn outline, not always 1 mm.

use filum_core::geom::{pt, Point};
use filum_core::*;

/// b's rectangle «com'è», a tatami with the user's S by its top edge.
fn design(margin: Option<f64>) -> String {
    let p = FillParams { method: FillMethod::Tatami, row_spacing: 0.25, underlay: true, underlay_auto: false, underlay_angle: 90.0, underlay_spacing: 0.75, underlay_inset: 0.0, travel_length: 2.5, expand: 0.4, ..FillParams::default() };
    let rect = SubPath::polyline(&[pt(43.1, 60.29), pt(80.73, 60.29), pt(80.73, 80.6), pt(43.1, 80.6)], true);
    let obj = Object {
        id: "f".into(), name: "f".into(), thread: "a".into(), visible: true, locked: false, paths: vec![rect], stitch: StitchParams::Fill(p),
        trim_after: false, stop_after: false, ties: Default::default(), force_lock: false, min_stitch: None, min_jump: None, clone: None, lock: None,
        color_sort_index: None, lettering: None, sewn_for: None, patterns: vec![], start: Some([60.55, 60.59]), end: None, link: None, span: None, along: None, visit_of: None,
    };
    let mut d = Document::default();
    d.fabric = Fabric::Pique;
    d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
    d.objects = vec![obj];
    let mut v = serde_json::to_value(&d).unwrap();
    if let Some(m) = margin {
        v["nova"] = serde_json::json!({ "optimizer": { "fillMargin": m, "hiddenRuns": true } });
    }
    v.to_string()
}

/// The fill's stitches as the engine sews the design (its margin given as the wasm and the cli give it).
fn sewn(json: &str) -> Vec<(Point, u8)> {
    let doc: Document = serde_json::from_str(json).unwrap();
    let mut e = Engine::new();
    e.set_cover_margin(fill_margin_of(json));
    e.object_runs(&doc, 0).into_iter().flatten().collect()
}

/// mm of the way in (the travel before the first sewn stitch) nearer the drawn outline than `margin`.
fn near_the_edge(all: &[(Point, u8)], margin: f64) -> f64 {
    let (x0, y0, x1, y1) = (43.1, 60.29, 80.73, 80.6);
    let k = all.iter().position(|q| q.1 & 128 == 0).expect("stitches");
    let mut l = 0.0;
    for w in all[..k].windows(2) {
        let n = ((w[0].0.dist(w[1].0) / 0.1).ceil() as usize).max(1);
        for j in 0..n {
            let q = w[0].0.lerp(w[1].0, (j as f64 + 0.5) / n as f64);
            let d = (q.x - x0).min(x1 - q.x).min(q.y - y0).min(y1 - q.y);
            if d < margin - 1e-6 {
                l += w[0].0.dist(w[1].0) / n as f64;
            }
        }
    }
    l
}

#[test]
fn the_designs_fill_margin_is_read_from_its_nova() {
    assert_eq!(fill_margin_of(&design(Some(2.0))), 2.0);
    assert_eq!(fill_margin_of(&design(Some(0.0))), 0.0);
    // missing, not a number, below 0, not a design: 1 mm
    assert_eq!(fill_margin_of(&design(None)), 1.0);
    assert_eq!(fill_margin_of(r#"{"nova":{"optimizer":{"fillMargin":"2"}}}"#), 1.0);
    assert_eq!(fill_margin_of(r#"{"nova":{"optimizer":{"fillMargin":-1}}}"#), 1.0);
    assert_eq!(fill_margin_of("not json"), 1.0);
}

#[test]
fn the_way_in_keeps_the_designs_fill_margin() {
    let two = sewn(&design(Some(2.0)));
    assert!(two[0].0.dist(pt(60.55, 60.59)) < 1e-6, "first stitch at S");
    // only the way's ends, from S in and out to where the sewing begins, lie nearer than 2 mm
    let l = near_the_edge(&two, 2.0);
    assert!(l <= 5.0, "{l:.2} mm of the way in within 2 mm of the edge");
    // without the design's margin: 1 mm, as before
    let one = sewn(&design(None));
    assert!(near_the_edge(&one, 1.0) <= 3.0);
    assert!(near_the_edge(&one, 2.0) > l, "the 1 mm way runs nearer the edge than the 2 mm one");
}
