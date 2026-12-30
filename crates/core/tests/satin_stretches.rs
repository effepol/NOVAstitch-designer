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
    v.span = Some(Span { from: [from, 0.0], to: [to, 0.0], underlay, sparse: false, from_pairs: 0, to_pairs: 0, from_at: None, to_at: None, covered: None });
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
fn a_column_under_the_underlay_threshold_has_none_with_the_automatic_underlay() {
    // contract rev 1910: a visit of a column under the underlay threshold (1.2 mm) has none,
    // when the underlay is automatic (as the column sewn whole)
    let c = column_w(1.0, SatinParams { underlay_auto: true, ..SatinParams::default() });
    assert!(sewn(&c).iter().all(|q| q.1 & flags::UNDERLAY == 0));
    assert!(sewn(&visit(&c, 10.0, 30.0, SpanUnderlay::Own)).iter().all(|q| q.1 & flags::UNDERLAY == 0));
    // a wide one has it
    let w = column_w(4.0, SatinParams { underlay_auto: true, ..SatinParams::default() });
    assert!(sewn(&visit(&w, 10.0, 30.0, SpanUnderlay::Own)).iter().any(|q| q.1 & flags::UNDERLAY != 0));
}

#[test]
fn an_underlay_chosen_by_hand_stays_under_every_visit_of_a_narrow_column() {
    // the human decision-maker (the Architect, 08/12): the choice by hand wins, as in the column sewn whole;
    // the 1.2 mm threshold is for the automatic underlay only (the letters of b's 01, 0.9 mm)
    let zigzag = SatinParams { underlay_auto: false, center_walk: false, contour_underlay: false, zigzag_underlay: true, ..SatinParams::default() };
    let c = column_w(1.0, SatinParams::default());
    assert!(sewn(&c).iter().any(|q| q.1 & flags::UNDERLAY != 0), "the column itself has its centre walk");
    assert!(sewn(&visit(&c, 10.0, 30.0, SpanUnderlay::Own)).iter().any(|q| q.1 & flags::UNDERLAY != 0));
    let z = column_w(0.9, zigzag.clone());
    assert!(sewn(&visit(&z, 10.0, 30.0, SpanUnderlay::Own)).iter().any(|q| q.1 & flags::UNDERLAY != 0));
    // on a ring too (the O of HOTEL, 0.9 mm, zigzag by hand)
    let thin = |r: f64| {
        let pts: Vec<Point> = (0..72).map(|i| { let a = i as f64 * std::f64::consts::TAU / 72.0; pt(r * a.cos(), r * a.sin()) }).collect();
        SubPath::polyline(&pts, true)
    };
    let o = obj("o", vec![thin(7.0), thin(7.9)], StitchParams::Satin(zigzag));
    assert!(sewn(&visit_at(&o, [0.0, 7.45], SpanUnderlay::Own)).iter().any(|q| q.1 & flags::UNDERLAY != 0));
    // "none" is none
    assert!(sewn(&visit(&c, 10.0, 30.0, SpanUnderlay::None)).iter().all(|q| q.1 & flags::UNDERLAY == 0));
}

fn doc(objects: Vec<Object>) -> Document {
    let mut d = Document::default();
    d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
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
    let cover = plan_cover(&doc(vec![a, between, b]), &[0, 2]);
    // every stitch of the column once; one more, half of the first visit's last row back
    // towards where the letter leaves (rule (c), 04/12)
    let extra: Vec<_> = cover.iter().filter(|(k, n)| whole.get(*k) != Some(*n)).collect();
    assert!(whole.iter().all(|(k, n)| cover.get(k) == Some(n)), "{extra:?}");
    assert!(extra.len() <= 1 && extra.iter().all(|(k, n)| **n == 1 && k[0] == k[2]), "{extra:?}");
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
    let v = |a: f64, b: f64, u: SpanUnderlay| { let mut v = c.clone(); v.span = Some(Span { from: at(a), to: at(b), underlay: u, sparse: false, from_pairs: 0, to_pairs: 0, from_at: None, to_at: None, covered: None }); v };
    let parts = union(&[sewn(&v(50.0, 0.0, SpanUnderlay::Own)), sewn(&v(50.0, 120.0, SpanUnderlay::None)), sewn(&v(180.0, 120.0, SpanUnderlay::Own))]);
    assert!(whole.len() > 100);
    assert_eq!(parts, whole);
}

/// A ring (the O of a letter): two closed circles round (0, 0), radii 6 and 9, starting at x > 0.
fn ring(p: SatinParams) -> Object {
    let circle = |r: f64| {
        let pts: Vec<Point> = (0..72).map(|i| {
            let a = i as f64 * std::f64::consts::TAU / 72.0;
            pt(r * a.cos(), r * a.sin())
        }).collect();
        SubPath::polyline(&pts, true)
    };
    obj("o", vec![circle(6.0), circle(9.0)], StitchParams::Satin(p))
}

/// Every stitch of the whole ring in the visit as many times, but one stitch sewn twice there
/// (the seam row) at most once less.
fn seam_once(whole: &BTreeMap<[i64; 4], usize>, once: &BTreeMap<[i64; 4], usize>) -> bool {
    let mut less = 0;
    for (k, &n) in whole {
        match once.get(k).copied().unwrap_or(0) {
            m if m == n => {}
            m if n >= 2 && m == n - 1 => less += 1,
            m => {
                eprintln!("stitch {k:?}: {m} instead of {n}");
                return false;
            }
        }
    }
    less <= 1
}

fn visit_at(o: &Object, at: [f64; 2], underlay: SpanUnderlay) -> Object {
    let mut v = o.clone();
    v.id = format!("{}-v1", o.id);
    v.span = Some(Span { from: at, to: at, underlay, sparse: false, from_pairs: 0, to_pairs: 0, from_at: None, to_at: None, covered: None });
    v.visit_of = Some(o.id.clone());
    v
}

#[test]
fn a_ring_in_one_visit_from_a_point_back_to_it_is_sewn_whole() {
    // b on the bench (the O of HOTEL): one visit with from = to, and nothing was sewn
    let o = ring(no_underlay());
    let whole = cover_stitches(&sewn(&o));
    let at = [0.0, 7.5];
    let run = sewn(&visit_at(&o, at, SpanUnderlay::None));
    let once = cover_stitches(&run);
    // every stitch of the ring, once; one more where it closes (from the last row to the first).
    // The whole ring sews its seam row twice (as its first row and its last): once is enough.
    assert!(seam_once(&whole, &once));
    let extra: Vec<_> = once.iter().filter(|(k, _)| !whole.contains_key(*k)).collect();
    assert!(extra.len() <= 1 && extra.iter().all(|(_, n)| **n == 1), "{extra:?}");
    let a = pt(at[0], at[1]);
    assert!(run.first().unwrap().0.dist(a) < 2.0 && run.last().unwrap().0.dist(a) < 2.0);
}

#[test]
fn a_ring_in_one_visit_with_its_own_underlay_starts_and_ends_at_the_point() {
    let o = ring(SatinParams::default());
    let at = [-7.5, 0.0];
    let run = sewn(&visit_at(&o, at, SpanUnderlay::Own));
    let a = pt(at[0], at[1]);
    assert!(run.iter().any(|q| q.1 & flags::UNDERLAY != 0));
    assert!(run.first().unwrap().0.dist(a) < 2.0, "{:?}", run.first());
    let under: Vec<Point> = run.iter().filter(|q| q.1 & OFF != 0).map(|q| q.0).collect();
    assert!(under.last().unwrap().dist(a) < 2.0, "{:?}", under.last());
    let once = cover_stitches(&run);
    assert!(seam_once(&cover_stitches(&sewn(&ring(no_underlay()))), &once));
}

#[test]
fn a_ring_in_one_visit_from_its_own_start_is_the_column_as_before() {
    let o = ring(SatinParams::default());
    assert_eq!(sewn(&visit_at(&o, [7.5, 0.0], SpanUnderlay::Own)), sewn(&o));
}

#[test]
fn a_ring_in_two_visits_split_at_its_seam_is_sewn_once() {
    // b on the bench (r's round A): the O in two visits, from a point to the seam and from the
    // seam back to it; each one sewed the whole ring
    let o = ring(no_underlay());
    let (seam, at) = ([7.5, 0.0], [0.0, -7.5]);
    let mut a = visit_at(&o, at, SpanUnderlay::None);
    a.span.as_mut().unwrap().to = seam;
    let mut b = visit_at(&o, seam, SpanUnderlay::None);
    b.span.as_mut().unwrap().to = at;
    let (ra, rb) = (sewn(&a), sewn(&b));
    assert!(!ra.is_empty() && !rb.is_empty());
    assert!(seam_once(&cover_stitches(&sewn(&o)), &union(&[ra.clone(), rb.clone()])));
    // a ends where b begins: across the seam row (sewn as the ring's last row and its first,
    // as when it is sewn whole), at most the column's width (3 mm) away
    assert!(ra.last().unwrap().0.dist(rb.first().unwrap().0) <= 3.0 + 1e-9);
}

#[test]
fn ends_a_hair_inside_a_rings_seam_say_which_way() {
    // r's tour: the ends at the seam 1e-4 of the ring inside their arc, either way
    let o = ring(no_underlay());
    let whole = cover_stitches(&sewn(&o));
    let a = 0.0005_f64; // radians: 0.004 mm along the centre (radius 7.5)
    let (before, after) = ([7.5 * (-a).cos(), 7.5 * (-a).sin()], [7.5 * a.cos(), 7.5 * a.sin()]);
    let at = [0.0, -7.5];
    let mk = |from: [f64; 2], to: [f64; 2]| {
        let mut v = visit_at(&o, from, SpanUnderlay::None);
        v.span.as_mut().unwrap().to = to;
        sewn(&v)
    };
    // forward: at → just before the seam (the end), just after it (the start) → at
    assert!(seam_once(&whole, &union(&[mk(at, before), mk(after, at)])));
    // backward: just after the seam → at, at → ... the other way round the same ring
    assert!(seam_once(&whole, &union(&[mk(at, after), mk(before, at)])));
}

#[test]
fn the_engines_centre_and_its_rows_put_visits_between_two_rows() {
    let f = fabric();
    let o = column(no_underlay());
    let StitchParams::Satin(p) = &o.stitch else { unreachable!() };
    let c = stitches::satin::satin_centre(&o.paths, p, &f).unwrap();
    assert!(!c.ring && (c.total - 50.0).abs() < 0.1 && c.points.len() == c.s.len());
    assert!(c.rows.windows(2).all(|w| w[0] <= w[1]) && c.rows.len() > 50);
    // a cut between rows 40 and 41, found on the centre
    let mid = (c.rows[40] + c.rows[41]) / 2.0;
    let i = c.s.iter().position(|&s| s >= mid).unwrap();
    let cut = c.points[i];
    let mk = |a: f64, b: f64| {
        let mut v = visit(&o, a, b, SpanUnderlay::None);
        v.span.as_mut().unwrap().from[0] = a;
        sewn(&v)
    };
    let (x0, x1) = (mk(0.0, cut[0]), mk(cut[0], 50.0));
    assert_eq!(union(&[x0, x1]), cover_stitches(&sewn(&o)));
    let r = ring(no_underlay());
    let StitchParams::Satin(q) = &r.stitch else { unreachable!() };
    assert!(stitches::satin::satin_centre(&r.paths, q, &f).unwrap().ring);
    // in a design: by the object's id
    let d = doc(vec![o.clone()]);
    assert_eq!(stitches::satin::satin_centre_of(&d, "c").unwrap().rows.len(), c.rows.len());
    assert!(stitches::satin::satin_centre_of(&d, "nessuno").is_none());
}

#[test]
fn a_column_locked_at_its_end_is_locked_once_after_its_last_visit() {
    // b on the bench: the O of HOTEL has force lock, and r's visits carry it: the O locked at
    // the end of each visit, back and forth over its cover
    let mut c = column(SatinParams::default());
    c.force_lock = true;
    let mut after = obj("x", vec![line(&[(60.0, 0.0), (70.0, 0.0)])], StitchParams::Running(RunningParams::default()));
    after.link = Some(ObjectLink::Join);
    let ties = |d: &Document| {
        let plan = Engine::new().plan(d);
        let n = d.objects.len() as u32 - 1;
        (0..n).map(|o| plan.stitches.iter().filter(|s| s.object == o && s.flags & flags::TIE != 0).count()).collect::<Vec<_>>()
    };
    let whole = ties(&doc(vec![c.clone(), after.clone()]));
    let mut a = visit(&c, 0.0, 25.0, SpanUnderlay::Own);
    a.link = Some(ObjectLink::Join);
    let mut between = obj("r", vec![line(&[(25.0, 1.0), (25.0, 6.0), (26.0, 6.0), (26.0, 1.0)])], StitchParams::Running(RunningParams::default()));
    between.link = Some(ObjectLink::Join);
    let mut b = visit(&c, 25.0, 50.0, SpanUnderlay::Own);
    b.link = Some(ObjectLink::Join);
    let t = ties(&doc(vec![a, between, b, after]));
    assert!(whole[0] > 0, "{whole:?}");
    // the first visit: only the tie-in where the design starts, no lock at its end; the last
    // one: the force lock; together as the whole column
    assert!(t[2] > 0 && t[1] == 0, "{t:?}");
    assert_eq!(t[0] + t[2], whole[0], "{t:?} {whole:?}");
}

#[test]
fn a_visit_ends_on_the_rail_its_passage_leaves_from() {
    // r on the bench: 16 of the 17 lines over sewn columns longer than 1 mm start where a visit
    // ends on the far rail and its passage crosses the column just sewn. The join tells the
    // engine where the passage leaves: the visit ends on its last row there (rule (c), 04/12)
    let c = column(no_underlay());
    let whole = plan_cover(&doc(vec![c.clone()]), &[0]);
    let ends_at = |rail_y: f64| {
        let mut a = visit(&c, 0.0, 25.0, SpanUnderlay::None);
        a.link = Some(ObjectLink::Join);
        let mut p = obj("p", vec![line(&[(25.0, rail_y * 1.5), (25.0, rail_y * 4.0)])], StitchParams::Running(RunningParams::default()));
        p.link = Some(ObjectLink::Join);
        let b = visit(&c, 25.0, 50.0, SpanUnderlay::None);
        let d = doc(vec![a, p, b]);
        let plan = Engine::new().plan(&d);
        // the visit's end: its last point on a rail (what follows is the way to the passage)
        let last = plan.stitches.iter().filter(|s| s.object == 0 && s.y.abs() >= 1.9).next_back().map(|s| pt(s.x, s.y)).unwrap();
        (last, plan_cover(&d, &[0, 2]))
    };
    for rail in [-2.0, 2.0] {
        let (last, cover) = ends_at(rail);
        assert!((last.y - rail).abs() < 0.5, "rail {rail}: the visit ends at {last:?}");
        // the column still sewn once: every stitch of it, and one more along the first visit's
        // last row (back up it, as rule (c) for a joined satin)
        let extra: Vec<_> = cover.iter().filter(|(k, n)| whole.get(*k) != Some(*n)).collect();
        assert!(whole.iter().all(|(k, n)| cover.get(k).is_some_and(|m| m >= n)), "{extra:?}");
        assert!(extra.len() <= 1 && extra.iter().all(|(k, n)| k[0] == k[2] && **n <= whole.get(*k).copied().unwrap_or(0) + 1), "{extra:?}");
    }
}

/// NOVAstitch (module 0, rev 2045, the human decision-maker): what the plan does after the first of two visits of a
/// column, `a`, followed by a short line `x` 1 mm away (below any trim distance) and the last visit `b`.
fn after_first_visit(a: Object, c: &Object) -> (usize, usize) {
    let mut x = obj("x", vec![line(&[(25.0, 3.0), (25.0, 8.0)])], StitchParams::Running(RunningParams::default()));
    x.link = Some(ObjectLink::Join);
    let mut b = visit(c, 25.0, 50.0, SpanUnderlay::None);
    b.link = Some(ObjectLink::Join);
    let mut end = obj("e", vec![line(&[(60.0, 0.0), (70.0, 0.0)])], StitchParams::Running(RunningParams::default()));
    end.link = None;
    let plan = Engine::new().plan(&doc(vec![a, x, b, end]));
    let of = |f: u8| plan.stitches.iter().filter(|s| s.object == 0 && s.flags & f != 0).count();
    (of(flags::TRIM), of(flags::STOP))
}

#[test]
fn a_trim_of_the_route_after_a_visit_that_is_not_the_last_is_made() {
    // r's route ends the thread after a visit (postman.ts, a «trim» passage): link none and trimAfter on the
    // visit. The column goes on in a later visit, yet the trim is made there, even with the next piece close by
    let c = column(no_underlay());
    let mut a = visit(&c, 0.0, 25.0, SpanUnderlay::None);
    a.link = None;
    a.trim_after = true;
    assert_eq!(after_first_visit(a.clone(), &c), (1, 0));
    // the user's stop copied from the column is no route trim: a trim, never a stop, before the last visit
    a.stop_after = true;
    assert_eq!(after_first_visit(a, &c), (1, 0));
}

#[test]
fn the_users_trim_or_stop_copied_into_a_visit_that_is_not_the_last_is_left_for_the_last() {
    // the user's «rasafilo dopo» / «stop dopo» of the column is in every visit (a copy of the column), joined
    // to what follows: the thread goes on to the next piece, the cut comes after the last visit (rev 1908)
    let mut c = column(no_underlay());
    c.trim_after = true;
    c.stop_after = true;
    let mut a = visit(&c, 0.0, 25.0, SpanUnderlay::None);
    a.link = Some(ObjectLink::Join);
    assert_eq!(after_first_visit(a, &c), (0, 0));
}

/// NOVAstitch (module 0, contract rev 2326, point c, with r): a visit joined to the next visit ends where
/// that one begins, as it is sewn (its first stitch, on its rail), not towards a head of the column.
#[test]
fn a_visit_joined_to_the_next_visit_ends_where_that_one_begins() {
    for p in [SatinParams::default(), no_underlay()] {
        let c = column(p);
        for (a, m, z) in [(0.0, 25.0, 50.0), (50.0, 25.0, 0.0)] {
            let mut v1 = visit(&c, a, m, SpanUnderlay::Column);
            v1.link = Some(ObjectLink::Join);
            let v2 = visit(&c, m, z, SpanUnderlay::None);
            let own = sewn(&v2)[0].0;
            let plan = Engine::new().plan(&doc(vec![v1, v2]));
            let last = plan.stitches.iter().filter(|s| s.object == 0).last().map(|s| pt(s.x, s.y)).unwrap();
            // one row away at most (before: from the centre to the rail, 2 mm)
            assert!(last.dist(own) < 0.6, "{a}→{m}→{z}: the first visit ends at {last:?}, the second begins at {own:?}");
        }
    }
}

/// NOVAstitch (module 0, contract rev 2326 point c, with r): `visit_ends` (wasm `visitStarts`) says where
/// a visit begins as it is and turned, and whether it may turn, as the plan sews it: a line joined to the
/// visit that ends at `turned` makes the visit begin there, one that ends at `as_is` leaves it as it is.
#[test]
fn the_ends_of_a_visit_are_where_the_plan_begins_it() {
    let c = column(no_underlay());
    let v = visit(&c, 10.0, 40.0, SpanUnderlay::None);
    let ends = assemble::visit_ends(&doc(vec![v.clone()]), &v.id).expect("a visit");
    assert!(ends.can_turn, "{ends:?}");
    assert!(ends.as_is.dist(ends.turned) > 3.0, "the two first points on the two rails: {ends:?}");
    assert!(ends.last_as_is.is_some() && ends.last_turned.is_some());
    for at in [ends.as_is, ends.turned] {
        // the line stops 0.5 mm short (within ENTRY_TURN of the width, 1 mm): a stitch nearer the line's last
        // would be merged with it
        let mut lead = obj("lead", vec![line(&[(at.x - 6.0, at.y), (at.x - 0.5, at.y)])], StitchParams::Running(RunningParams::default()));
        lead.link = Some(ObjectLink::Join);
        let plan = Engine::new().plan(&doc(vec![lead, v.clone()]));
        let first = plan.stitches.iter().find(|s| s.object == 1 && s.flags == 0).map(|s| pt(s.x, s.y)).unwrap();
        assert!(first.dist(at) < 0.3, "the thread arrives near {at:?}: the visit begins at {first:?} ({ends:?})");
    }
    // the user's S, an underlay first, a sparse copy: no turning; not a visit: nothing to tell
    let mut with_s = v.clone();
    with_s.start = Some([10.0, 2.0]);
    assert!(!assemble::visit_ends(&doc(vec![with_s.clone()]), &with_s.id).unwrap().can_turn);
    let under = visit(&column(SatinParams::default()), 10.0, 40.0, SpanUnderlay::Column);
    let e = assemble::visit_ends(&doc(vec![under.clone()]), &under.id).unwrap();
    assert!(!e.can_turn, "the column's underlay first: {e:?}");
    let mut sparse = v.clone();
    sparse.span.as_mut().unwrap().sparse = true;
    // NOVAstitch (module 0, B11 cause 3b, with r): a sparse copy answers too, never turned (before: none)
    assert!(!assemble::visit_ends(&doc(vec![sparse.clone()]), &sparse.id).expect("a sparse copy's ends").can_turn);
    assert!(assemble::visit_ends(&doc(vec![c.clone()]), "c").is_none(), "not a visit");
}

/// NOVAstitch (module 0, contract rev 2326 point c, Architect 22/12): a visit joined to the next visit
/// ends near the next one's first stitch as it is or turned, whichever is nearer, when it may turn; the
/// next one then begins there (`satin_span_entered`): no stitch back along the last row only to reach
/// the other rail.
#[test]
fn a_visit_joined_to_the_next_visit_may_let_that_one_turn() {
    let mut turned = 0;
    for p in [SatinParams::default(), no_underlay()] {
        let c = column(p);
        for (a, m, z) in [(0.0, 25.0, 50.0), (50.0, 25.0, 0.0), (0.0, 24.8, 50.0), (50.0, 24.8, 0.0)] {
            // the first visit with its rails swapped: its rows end on the rail where the second does not begin
            let mut v1 = visit(&c, a, m, SpanUnderlay::Column);
            if let StitchParams::Satin(q) = &mut v1.stitch {
                q.swap_rails = !q.swap_rails;
            }
            v1.link = Some(ObjectLink::Join);
            let v2 = visit(&c, m, z, SpanUnderlay::None);
            let ends = assemble::visit_ends(&doc(vec![v2.clone()]), &v2.id).unwrap();
            let plan = Engine::new().plan(&doc(vec![v1, v2]));
            let last = plan.stitches.iter().filter(|s| s.object == 0).last().map(|s| pt(s.x, s.y)).unwrap();
            let first = plan.stitches.iter().find(|s| s.object == 1 && s.flags == 0).map(|s| pt(s.x, s.y)).unwrap();
            // the first visit ends on the second's first stitch (merged with it) or a row away at most
            let on_start = [ends.as_is, ends.turned].into_iter().find(|q| q.dist(last) < 1e-6);
            assert!(on_start.is_some() || last.dist(first) < 0.6, "{a}→{m}→{z}: the first visit ends at {last:?}, the second begins at {first:?}");
            let begins = on_start.unwrap_or(first);
            if begins.dist(ends.turned) < 0.3 && ends.as_is.dist(ends.turned) > 1.0 {
                turned += 1;
            }
        }
    }
    assert!(turned > 0, "the next visit never begins turned");
}

/// NOVAstitch (module 0, contract rev 2326 point c; b's bench on #496, monocolore-10, contenuti 00d7920): a
/// visit joined to a visit of another column, which begins where the two columns meet, ends as before
/// (towards that column's heads), not near the other's first stitch: that lies on the cover just sewn, and
/// the step to it crossed that cover (b: 18 pieces of ~1.5 mm). The two visits of the «c» (objects 13, 14).
#[test]
fn a_visit_joined_to_a_visit_of_another_column_ends_as_before() {
    let objects: Vec<Object> = serde_json::from_str(include_str!("data/visite-due-colonne.json")).unwrap();
    let mut d = doc(objects);
    d.threads[0].id = "c1".into();
    let plan = Engine::new().plan(&d);
    let last = plan.stitches.iter().filter(|s| s.object == 0).last().map(|s| pt(s.x, s.y)).unwrap();
    // as on r-motore 2271105: the column's end (span.to), where the two meet; with #496 before this
    // correction, (88.40, 223.68), beside the next one's first stitch
    assert!(last.dist(pt(88.303, 222.348)) < 0.05, "the first visit ends at {last:?}");
}

/// NOVAstitch (module 0, contract rev 2326 point c, r 22/12): `visit_end` (wasm `visitStarts`, `end`) is
/// the visit's last point as the plan sews it, for the thread arriving and leaving where it does: the
/// judge's move begins there.
#[test]
fn the_end_of_a_visit_is_where_the_plan_ends_it() {
    let c = column(no_underlay());
    let mut v = visit(&c, 10.0, 40.0, SpanUnderlay::None);
    v.link = Some(ObjectLink::Join);
    for (ex, ey) in [(40.5, 4.0), (40.5, -4.0), (46.0, 0.0)] {
        let mut lead = obj("lead", vec![line(&[(9.5, -2.0), (3.0, -2.0)])], StitchParams::Running(RunningParams::default()));
        lead.link = Some(ObjectLink::Join);
        let after = obj("after", vec![line(&[(ex, ey), (ex + 6.0, ey)])], StitchParams::Running(RunningParams::default()));
        let mut lead_r = lead.clone();
        lead_r.paths = vec![line(&[(3.0, -2.0), (9.5, -2.0)])];
        let plan = Engine::new().plan(&doc(vec![lead_r, v.clone(), after]));
        let mine: Vec<Point> = plan.stitches.iter().filter(|s| s.object == 1).map(|s| pt(s.x, s.y)).collect();
        let exit = pt(ex, ey);
        let end = assemble::visit_end(&doc(vec![v.clone()]), &v.id, Some(pt(9.5, -2.0)), Some(exit)).unwrap();
        // the plan has `end`, and after it only the connection to the exit (a long one split into stitches,
        // still under the visit's object): points on the straight line from `end` to the exit
        let at = mine.iter().rposition(|q| q.dist(end) < 1e-6).unwrap_or_else(|| panic!("exit ({ex}, {ey}): {end:?} is not in the plan"));
        for q in &mine[at + 1..] {
            let along = (*q - end).dot(exit - end) / end.dist(exit).powi(2);
            assert!((0.0..=1.0).contains(&along) && (end + (exit - end) * along).dist(*q) < 1e-6, "exit ({ex}, {ey}): after {end:?} the plan sews {q:?}, off the connection");
        }
    }
}
