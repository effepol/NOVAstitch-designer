//! NOVAstitch (module 0, contract rev 1908–1911): a satin sewn in several visits. Each visit is an
//! object (a copy of the column with `span`), in the sewing order; it sews the stretch of the column
//! from `span.from` to `span.to`, either way. The rows are those of the whole column: the visits of
//! one column sew every stitch of it once (no hole, no stitch twice at the joints). Without `span`
//! nothing changes (the fingerprints of `satin_links.rs`), and a span from end to end along the
//! column is the column as before.

use filum_core::geom::{pt, Point};
use filum_core::*;
use std::collections::BTreeMap;

fn line(pts: &[(f64, f64)]) -> SubPath {
    SubPath::polyline(&pts.iter().map(|&(x, y)| pt(x, y)).collect::<Vec<_>>(), false)
}

fn obj(id: &str, paths: Vec<SubPath>, stitch: StitchParams) -> Object {
    let json = serde_json::json!({ "id": id, "name": id, "thread": "a", "paths": [] });
    let mut o: Object = serde_json::from_value(json).unwrap();
    o.paths = paths;
    o.stitch = stitch;
    o
}

/// A straight satin column `w` mm wide along y = 0, from x = 0 to x = 50.
fn column_w(w: f64, p: SatinParams) -> Object {
    obj("c", vec![line(&[(0.0, -w / 2.0), (50.0, -w / 2.0)]), line(&[(0.0, w / 2.0), (50.0, w / 2.0)])], StitchParams::Satin(p))
}

fn column(p: SatinParams) -> Object {
    column_w(4.0, p)
}

fn visit(o: &Object, from: f64, to: f64, underlay: SpanUnderlay) -> Object {
    let mut v = o.clone();
    v.id = format!("{}-v{from}-{to}", o.id);
    v.span = Some(Span { from: [from, 0.0], to: [to, 0.0], underlay });
    v.visit_of = Some(o.id.clone());
    v
}

fn fabric() -> FabricProfile {
    Fabric::Cotton.profile()
}

fn sewn(o: &Object) -> Vec<(Point, u8)> {
    stitches::generate(o, &fabric()).into_iter().flatten().collect()
}

const OFF: u8 = flags::UNDERLAY | flags::TRAVEL;

/// The cover stitches of a run (from one cover point to the next), without their direction,
/// to 1/1000 mm, counted.
fn cover_stitches(run: &[(Point, u8)]) -> BTreeMap<[i64; 4], usize> {
    let r = |v: f64| (v * 1000.0).round() as i64;
    let mut out = BTreeMap::new();
    let cover: Vec<Point> = run.iter().filter(|q| q.1 & OFF == 0).map(|q| q.0).collect();
    for w in cover.windows(2) {
        let (a, b) = ([r(w[0].x), r(w[0].y)], [r(w[1].x), r(w[1].y)]);
        if a == b {
            continue;
        }
        let k = if a <= b { [a[0], a[1], b[0], b[1]] } else { [b[0], b[1], a[0], a[1]] };
        *out.entry(k).or_insert(0) += 1;
    }
    out
}

fn union(runs: &[Vec<(Point, u8)>]) -> BTreeMap<[i64; 4], usize> {
    let mut out = BTreeMap::new();
    for r in runs {
        for (k, n) in cover_stitches(r) {
            *out.entry(k).or_insert(0) += n;
        }
    }
    out
}

fn no_underlay() -> SatinParams {
    SatinParams { underlay_auto: false, center_walk: false, contour_underlay: false, zigzag_underlay: false, ..SatinParams::default() }
}

#[test]
fn a_span_from_end_to_end_along_the_column_is_the_column_as_before() {
    for p in [SatinParams::default(), no_underlay()] {
        let c = column(p);
        assert_eq!(sewn(&visit(&c, 0.0, 50.0, SpanUnderlay::Own)), sewn(&c));
    }
}

#[test]
fn two_visits_sew_every_stitch_of_the_column_once() {
    let c = column(SatinParams::default());
    let whole = cover_stitches(&sewn(&c));
    let parts = union(&[sewn(&visit(&c, 0.0, 25.0, SpanUnderlay::Own)), sewn(&visit(&c, 25.0, 50.0, SpanUnderlay::Own))]);
    assert!(whole.len() > 50);
    assert_eq!(parts, whole);
}

#[test]
fn three_visits_both_ways_sew_every_stitch_once() {
    let c = column(SatinParams::default());
    let whole = cover_stitches(&sewn(&c));
    let parts = union(&[
        sewn(&visit(&c, 12.3, 0.0, SpanUnderlay::Own)),
        sewn(&visit(&c, 12.3, 31.7, SpanUnderlay::None)),
        sewn(&visit(&c, 50.0, 31.7, SpanUnderlay::Own)),
    ]);
    assert_eq!(parts, whole);
}

#[test]
fn every_satin_method_joins_without_holes_or_doubles() {
    for m in [SatinMethod::Satin, SatinMethod::EStitch, SatinMethod::SStitch, SatinMethod::Zigzag] {
        let c = column(SatinParams { method: m, ..no_underlay() });
        let whole = cover_stitches(&sewn(&c));
        let parts = union(&[sewn(&visit(&c, 20.0, 0.0, SpanUnderlay::None)), sewn(&visit(&c, 20.0, 50.0, SpanUnderlay::None))]);
        assert_eq!(parts, whole, "{m:?}");
    }
}

#[test]
fn a_visit_goes_from_from_to_to() {
    let c = column(no_underlay());
    for (from, to) in [(10.0, 40.0), (40.0, 10.0)] {
        let r = sewn(&visit(&c, from, to, SpanUnderlay::None));
        let (first, last) = (r.first().unwrap().0, r.last().unwrap().0);
        // the first and last stitches are on the rows at `from` and `to` (a row is one spacing wide)
        assert!((first.x - from).abs() < 1.0, "{from}→{to}: starts at {first:?}");
        assert!((last.x - to).abs() < 1.0, "{from}→{to}: ends at {last:?}");
        assert!(r.iter().all(|q| q.0.x > from.min(to) - 1.0 && q.0.x < from.max(to) + 1.0), "nothing outside the stretch");
    }
}

#[test]
fn its_own_underlay_lies_under_its_stretch_and_comes_back_to_from() {
    let c = column(SatinParams::default());
    for (from, to) in [(10.0, 30.0), (30.0, 10.0)] {
        let r = sewn(&visit(&c, from, to, SpanUnderlay::Own));
        let under: Vec<Point> = r.iter().take_while(|q| q.1 & flags::UNDERLAY != 0).map(|q| q.0).collect();
        assert!(!under.is_empty(), "the underlay first");
        assert!(under.iter().all(|q| q.x > from.min(to) - 0.6 && q.x < from.max(to) + 0.6), "under its stretch only");
        assert!((under.last().unwrap().x - from).abs() < 1.0, "back at from: {:?}", under.last());
        assert!(r.iter().skip(under.len()).all(|q| q.1 & flags::UNDERLAY == 0), "then the cover");
    }
}

#[test]
fn without_underlay_only_the_cover() {
    let c = column(SatinParams::default());
    let r = sewn(&visit(&c, 10.0, 30.0, SpanUnderlay::None));
    assert!(r.iter().all(|q| q.1 & flags::UNDERLAY == 0));
}

#[test]
fn a_column_under_the_underlay_threshold_has_none_even_with_its_own() {
    // contract rev 1910: a visit of a column under the underlay threshold (1.2 mm) has none,
    // even when the column sewn whole has one set by hand
    let c = column_w(1.0, SatinParams::default());
    assert!(sewn(&c).iter().any(|q| q.1 & flags::UNDERLAY != 0), "the column itself has its centre walk");
    assert!(sewn(&visit(&c, 10.0, 30.0, SpanUnderlay::Own)).iter().all(|q| q.1 & flags::UNDERLAY == 0));
}

fn doc(objects: Vec<Object>) -> Document {
    let mut d = Document::default();
    d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None }];
    d.objects = objects;
    d
}

fn plan_cover(d: &Document, objects: &[u32]) -> BTreeMap<[i64; 4], usize> {
    let plan = Engine::new().plan(d);
    let runs: Vec<Vec<(Point, u8)>> = objects.iter().map(|&o| plan.stitches.iter().filter(|s| s.object == o).map(|s| (pt(s.x, s.y), s.flags)).collect()).collect();
    union(&runs)
}

#[test]
fn in_the_plan_two_visits_with_a_letter_between_sew_the_column_once() {
    let c = column(SatinParams::default());
    let whole = plan_cover(&doc(vec![c.clone()]), &[0]);
    let mut a = visit(&c, 0.0, 25.0, SpanUnderlay::Own);
    a.link = Some(ObjectLink::Join);
    let mut between = obj("r", vec![line(&[(25.0, 1.0), (25.0, 6.0), (26.0, 6.0), (26.0, 1.0)])], StitchParams::Running(RunningParams::default()));
    between.link = Some(ObjectLink::Join);
    let b = visit(&c, 25.0, 50.0, SpanUnderlay::Own);
    assert_eq!(plan_cover(&doc(vec![a, between, b]), &[0, 2]), whole);
}

#[test]
fn a_saved_design_without_visits_writes_nothing_new() {
    let s = serde_json::to_string(&column(SatinParams::default())).unwrap();
    assert!(!s.contains("span") && !s.contains("visitOf"), "{s}");
    let v = serde_json::to_value(visit(&column(SatinParams::default()), 0.0, 25.0, SpanUnderlay::Own)).unwrap();
    assert_eq!(v["span"], serde_json::json!({ "from": [0.0, 0.0], "to": [25.0, 0.0], "underlay": "own" }));
    assert_eq!(v["visitOf"], "c");
}

#[test]
fn a_curved_column_with_random_texture_and_split_stitches_joins_without_holes_or_doubles() {
    // an arc 9 mm wide (stitches split over the max length), random width, spacing and split points
    let arc = |r: f64| line(&(0..=24).map(|k| { let a = std::f64::consts::PI * k as f64 / 24.0; (30.0 + r * a.cos(), r * a.sin()) }).collect::<Vec<_>>());
    let p = SatinParams { random_wider: 0.2, random_narrower: 0.1, random_spacing: 0.3, split_jitter: 0.3, split_random_phase: true, max_stitch_length: 4.0, push_comp: 0.3, ..SatinParams::default() };
    let c = obj("arc", vec![arc(20.0), arc(29.0)], StitchParams::Satin(p));
    let whole = cover_stitches(&sewn(&c));
    // on the centre (r = 24.5): at 0°, 50°, 120°, 180°
    let at = |deg: f64| { let a = deg.to_radians(); [30.0 + 24.5 * a.cos(), 24.5 * a.sin()] };
    let v = |a: f64, b: f64, u: SpanUnderlay| { let mut v = c.clone(); v.span = Some(Span { from: at(a), to: at(b), underlay: u }); v };
    let parts = union(&[sewn(&v(50.0, 0.0, SpanUnderlay::Own)), sewn(&v(50.0, 120.0, SpanUnderlay::None)), sewn(&v(180.0, 120.0, SpanUnderlay::Own))]);
    assert!(whole.len() > 100);
    assert_eq!(parts, whole);
}
