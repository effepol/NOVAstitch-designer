//! NOVAstitch (contract rev 1891, «soglie dei collegamenti automatici», decided by Signor
//! the human decision-maker): a connection nobody chose is sewn through up to 3 mm always; from 3 to 10 mm
//! sewn when what is sewn later covers it, trimmed when in view; over 10 mm trimmed. Both
//! lengths are machine settings saved in the design (`sewThrough`, new; `trimDistance`,
//! 10 mm instead of 3): a value saved in a design is kept, a missing one is the new one.

use filum_core::*;

/// A design from its JSON: two lines on one thread, `gap` mm apart; `cover`: the second
/// line runs back over the gap first. `machine`: the design's machine settings, as saved.
fn design(gap: f64, cover: bool, machine: &str, link: Option<&str>) -> Document {
    let x = 20.0 + gap;
    let second = if cover { format!("[[{x},0],[15,0],[15,10]]") } else { format!("[[{x},0],[{},0]]", x + 20.0) };
    let line = |id: &str, pts: &str, extra: &str| {
        let nodes: Vec<String> = serde_json::from_str::<Vec<[f64; 2]>>(pts).unwrap().iter().map(|p| format!(r#"{{"p":[{},{}],"kind":"corner"}}"#, p[0], p[1])).collect();
        format!(r#"{{"id":"{id}","name":"{id}","thread":"a","visible":true,"locked":false,"paths":[{{"nodes":[{}],"closed":false}}],"stitch":{{"type":"running"}}{extra}}}"#, nodes.join(","))
    };
    let extra = link.map(|l| format!(r#","link":"{l}""#)).unwrap_or_default();
    let json = format!(
        r#"{{"version":1,"name":"t","threads":[{{"id":"a","name":"Red","color":"","brand":"","code":""}}],{machine}"objects":[{},{}]}}"#,
        line("1", "[[0,0],[20,0]]", &extra),
        line("2", &second, "")
    );
    serde_json::from_str(&json).unwrap_or_else(|e| panic!("{e}: {json}"))
}

/// Trims between the two lines (the design's own last trim left out).
fn trims(d: &Document) -> usize {
    let plan = Engine::new().plan(d);
    let end = plan.stitches.iter().rposition(|s| s.object == 1 && s.flags == 0).unwrap();
    plan.stitches[..end].iter().filter(|s| s.flags & flags::TRIM != 0).count()
}

const NEW: &str = "";

#[test]
fn up_to_3_mm_a_connection_is_always_sewn_through() {
    assert_eq!(trims(&design(2.5, false, NEW, None)), 0, "2.5 mm in view: sewn");
}

#[test]
fn from_3_to_10_mm_it_is_sewn_when_covered_and_trimmed_in_view() {
    assert_eq!(trims(&design(6.0, true, NEW, None)), 0, "6 mm covered: sewn");
    assert_eq!(trims(&design(6.0, false, NEW, None)), 1, "6 mm in view: trimmed");
}

#[test]
fn over_10_mm_it_is_trimmed() {
    assert_eq!(trims(&design(12.0, true, NEW, None)), 1, "12 mm, even covered: trimmed");
}

#[test]
fn a_jump_chosen_by_hand_is_not_trimmed() {
    assert_eq!(trims(&design(12.0, false, NEW, Some("jump"))), 0);
}

#[test]
fn the_values_saved_in_a_design_are_kept() {
    // a design saved with Filum's trim distance (3 mm) and no sewThrough: 6 mm covered is over
    // its trim distance (trimmed), 2.5 mm in view is under the new 3 mm (sewn)
    let old = r#""machine":{"trimDistance":3,"ties":true,"minStitch":0.3,"maxStitch":12.1,"spm":800,"trimSeconds":6,"colorChangeSeconds":12},"#;
    assert_eq!(trims(&design(6.0, true, old, None)), 1, "saved 3 mm: trimmed");
    assert_eq!(trims(&design(2.5, false, old, None)), 0, "no sewThrough saved: 3 mm");
    // both saved
    let both = r#""machine":{"trimDistance":8,"sewThrough":2,"ties":true,"minStitch":0.3,"maxStitch":12.1,"spm":800,"trimSeconds":6,"colorChangeSeconds":12},"#;
    assert_eq!(trims(&design(2.5, false, both, None)), 1, "saved 2 mm: 2.5 mm in view trimmed");
    assert_eq!(trims(&design(9.0, true, both, None)), 1, "saved 8 mm: 9 mm trimmed");
    assert_eq!(trims(&design(7.0, true, both, None)), 0, "7 mm covered: sewn");
    // and written back
    let d = design(2.5, false, both, None);
    let back = serde_json::to_value(&d.machine).unwrap();
    assert_eq!((back["trimDistance"].as_f64(), back["sewThrough"].as_f64()), (Some(8.0), Some(2.0)));
}

#[test]
fn a_design_without_machine_settings_takes_the_new_ones() {
    let d = design(2.5, false, NEW, None);
    assert_eq!((d.machine.trim_distance, d.machine.sew_through), (10.0, 3.0));
}

/// The longest stitch between the end of line 1 and the start of line 2.
fn longest_between(d: &Document) -> f64 {
    let plan = Engine::new().plan(d);
    let pts: Vec<&Stitch> = plan.stitches.iter().filter(|s| s.flags == 0).collect();
    let end1 = pts.iter().rposition(|s| s.object == 0).unwrap();
    pts[end1..=end1 + 1 + pts[end1 + 1..].iter().position(|s| s.object == 1 && (s.x - 15.0).abs() > 1e-6).unwrap_or(0)]
        .windows(2)
        .map(|w| ((w[1].x - w[0].x).powi(2) + (w[1].y - w[0].y).powi(2)).sqrt())
        .fold(0.0, f64::max)
}

#[test]
fn a_covered_connection_over_3_mm_is_sewn_in_running_stitches_of_2_5_mm() {
    // choice A of the the human decision-maker (contract rev 1891): not one long stitch under the cover
    let d = design(6.0, true, NEW, None);
    assert_eq!(trims(&d), 0, "6 mm covered: sewn");
    let l = longest_between(&d);
    assert!(l <= 2.5 + 1e-9, "the way sewn in stitches of at most 2.5 mm, not one of 6: {l}");
}

/// One running object with two lines `gap` mm apart; `cover`: a third line of a later object
/// runs back over the gap.
fn islands(gap: f64, cover: bool) -> Document {
    let x = 20.0 + gap;
    let node = |p: [f64; 2]| format!(r#"{{"p":[{},{}],"kind":"corner"}}"#, p[0], p[1]);
    let path = |a: [f64; 2], b: [f64; 2]| format!(r#"{{"nodes":[{},{}],"closed":false}}"#, node(a), node(b));
    let mut objects = vec![format!(
        r#"{{"id":"1","name":"1","thread":"a","visible":true,"locked":false,"paths":[{},{}],"stitch":{{"type":"running"}}}}"#,
        path([0.0, 0.0], [20.0, 0.0]),
        path([x, 0.0], [x + 20.0, 0.0])
    )];
    if cover {
        objects.push(format!(r#"{{"id":"2","name":"2","thread":"a","visible":true,"locked":false,"paths":[{}],"stitch":{{"type":"running"}}}}"#, path([x + 20.0, 1.0], [10.0, 0.0])));
    }
    let json = format!(r#"{{"version":1,"name":"t","threads":[{{"id":"a","name":"Red","color":"","brand":"","code":""}}],"objects":[{}]}}"#, objects.join(","));
    serde_json::from_str(&json).unwrap_or_else(|e| panic!("{e}: {json}"))
}

#[test]
fn within_an_object_too_a_way_in_view_over_3_mm_is_trimmed() {
    // the trim distance of 10 mm must not leave a visible 6 mm stitch inside an object
    let trims_in = |d: &Document| {
        let plan = Engine::new().plan(d);
        let last = plan.stitches.iter().rposition(|s| s.object == 0 && s.flags == 0).unwrap();
        plan.stitches[..last].iter().filter(|s| s.flags & flags::TRIM != 0).count()
    };
    assert_eq!(trims_in(&islands(2.5, false)), 0, "2.5 mm: sewn");
    assert_eq!(trims_in(&islands(6.0, false)), 1, "6 mm in view: trimmed");
    assert_eq!(trims_in(&islands(6.0, true)), 0, "6 mm covered by the next object: sewn");
}
