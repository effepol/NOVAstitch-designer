//! NOVAstitch (module 0, contract rev 2646, board B196): a satin column sewn in stretches. A stretch sews some pairs
//! beyond its points (`fromPairs`, `toPairs`), so that the joint does not open, and says which place of a closed column
//! its points are (`fromAt`, `toAt`). Without the four fields nothing changes.

use filum_core::geom::{pt, Point};
use filum_core::*;

fn line(pts: &[(f64, f64)]) -> SubPath {
    SubPath::polyline(&pts.iter().map(|&(x, y)| pt(x, y)).collect::<Vec<_>>(), false)
}

fn satin(paths: Vec<SubPath>) -> Object {
    let json = serde_json::json!({ "id": "c", "name": "c", "thread": "a", "paths": [] });
    let mut o: Object = serde_json::from_value(json).unwrap();
    o.paths = paths;
    o.stitch = StitchParams::Satin(SatinParams { underlay_auto: false, center_walk: false, contour_underlay: false, zigzag_underlay: false, ..SatinParams::default() });
    o
}

/// 50 mm long, 4 mm wide, along y = 0.
fn column() -> Object {
    satin(vec![line(&[(0.0, -2.0), (50.0, -2.0)]), line(&[(0.0, 2.0), (50.0, 2.0)])])
}

/// A closed column (an O), 3 mm wide, middle radius 7.5, from (7.5, 0) anticlockwise back to it.
fn ring() -> Object {
    let arc = |r: f64| (0..=120).map(|i| f64::from(i) / 120.0 * std::f64::consts::TAU).map(|a| (r * a.cos(), r * a.sin())).collect::<Vec<_>>();
    satin(vec![line(&arc(9.0)), line(&arc(6.0))])
}

fn at_angle(deg: f64) -> [f64; 2] {
    let a = deg.to_radians();
    [7.5 * a.cos(), 7.5 * a.sin()]
}

fn part(o: &Object, from: [f64; 2], to: [f64; 2], extra: serde_json::Value) -> Object {
    let mut v = o.clone();
    let mut span = serde_json::json!({ "from": from, "to": to, "underlay": "none" });
    span.as_object_mut().unwrap().extend(extra.as_object().unwrap().clone());
    v.span = Some(serde_json::from_value(span).unwrap());
    v.visit_of = Some("c".into());
    v
}

fn sewn(o: &Object) -> Vec<Point> {
    stitches::generate(o, &Fabric::Cotton.profile()).into_iter().flatten().map(|q| q.0).collect()
}

fn xs(pts: &[Point]) -> (f64, f64) {
    pts.iter().fold((f64::MAX, f64::MIN), |(a, b), q| (a.min(q.x), b.max(q.x)))
}

/// One pair of stitches along the column (the distance between two points of one rail).
fn pair(o: &Object) -> f64 {
    let p = sewn(o);
    let mut rail: Vec<f64> = p.iter().filter(|q| q.y < 0.0).map(|q| q.x).collect();
    rail.sort_by(f64::total_cmp);
    rail.dedup_by(|a, b| (*a - *b).abs() < 1e-6);
    rail[11] - rail[10]
}

#[test]
fn each_pair_reaches_one_row_further_on_the_side_it_is_written() {
    let c = column();
    let one = pair(&c);
    let (lo, hi) = xs(&sewn(&part(&c, [20.0, 0.0], [30.0, 0.0], serde_json::json!({}))));
    for n in 1..=4u32 {
        let far = f64::from(n) * one;
        let (a, b) = xs(&sewn(&part(&c, [20.0, 0.0], [30.0, 0.0], serde_json::json!({ "fromPairs": n }))));
        assert!((lo - a - far).abs() < 1e-6 && (b - hi).abs() < 1e-6, "from, {n}: {a} {b} against {lo} {hi}");
        let (a, b) = xs(&sewn(&part(&c, [20.0, 0.0], [30.0, 0.0], serde_json::json!({ "toPairs": n }))));
        assert!((lo - a).abs() < 1e-6 && (b - hi - far).abs() < 1e-6, "to, {n}: {a} {b} against {lo} {hi}");
        // sewn the other way, `from` is the far end
        let (a, b) = xs(&sewn(&part(&c, [30.0, 0.0], [20.0, 0.0], serde_json::json!({ "fromPairs": n }))));
        assert!((lo - a).abs() < 1e-6 && (b - hi - far).abs() < 1e-6, "back, {n}: {a} {b} against {lo} {hi}");
    }
}

#[test]
fn the_pairs_are_stitches_of_the_column_itself() {
    let c = column();
    let whole = sewn(&c);
    for q in sewn(&part(&c, [20.0, 0.0], [30.0, 0.0], serde_json::json!({ "fromPairs": 2, "toPairs": 1 }))) {
        assert!(whole.iter().any(|w| w.dist(q) < 1e-9), "{q:?} is not a stitch of the column");
    }
}

#[test]
fn however_many_the_pairs_a_stretch_stays_on_the_column() {
    let c = column();
    let all = xs(&sewn(&c));
    assert_eq!(xs(&sewn(&part(&c, [20.0, 0.0], [30.0, 0.0], serde_json::json!({ "fromPairs": 4000, "toPairs": 4_000_000_000u32 })))), all);
    let o = ring();
    let n = sewn(&o).len();
    // not over the place where the ring closes either
    let r = sewn(&part(&o, at_angle(90.0), at_angle(180.0), serde_json::json!({ "fromPairs": 4000, "toPairs": 4000, "fromAt": 0.25, "toAt": 0.5 })));
    assert!(r.len() <= n, "{} stitches, the whole ring has {n}", r.len());
}

#[test]
fn a_stretch_of_a_closed_column_goes_the_way_its_places_say() {
    let o = ring();
    let half = |f: [f64; 2], t: [f64; 2], a: f64, b: f64| sewn(&part(&o, f, t, serde_json::json!({ "fromAt": a, "toAt": b })));
    let (seam, left) = (at_angle(0.0), at_angle(180.0));
    let upper = |r: &[Point]| r.iter().filter(|q| q.y > 1.0).count();
    let lower = |r: &[Point]| r.iter().filter(|q| q.y < -1.0).count();
    // the same two points, four ways: from the seam over the top or under, and back to it
    for (r, up) in [(half(seam, left, 0.0, 0.5), true), (half(left, seam, 0.5, 0.0), true), (half(left, seam, 0.5, 1.0), false), (half(seam, left, 1.0, 0.5), false)] {
        let (u, l) = (upper(&r), lower(&r));
        assert!(if up { u > 40 && l == 0 } else { l > 40 && u == 0 }, "over the top {up}: {u} up, {l} down");
    }
}

#[test]
fn the_places_count_along_the_rails_also_on_a_column_sewn_turned() {
    let mut o = ring();
    let StitchParams::Satin(p) = &mut o.stitch else { unreachable!() };
    p.reverse = true;
    let r = sewn(&part(&o, at_angle(0.0), at_angle(180.0), serde_json::json!({ "fromAt": 0.0, "toAt": 0.5 })));
    assert!(r.iter().all(|q| q.y > -1.0) && r.iter().filter(|q| q.y > 1.0).count() > 40);
    // rails drawn opposite ways, the sides swapped: the first rail as drawn is the one that counts
    let mut o = ring();
    o.paths[1].nodes.reverse();
    for swap in [false, true] {
        let StitchParams::Satin(p) = &mut o.stitch else { unreachable!() };
        p.swap_rails = swap;
        let r = sewn(&part(&o, at_angle(0.0), at_angle(180.0), serde_json::json!({ "fromAt": 0.0, "toAt": 0.5 })));
        assert!(r.iter().all(|q| q.y > -1.0) && r.iter().filter(|q| q.y > 1.0).count() > 40, "swapped {swap}");
    }
}

#[test]
fn places_that_do_not_fit_the_points_are_not_read() {
    let c = column();
    let plain = sewn(&part(&c, [20.0, 0.0], [30.0, 0.0], serde_json::json!({})));
    assert_eq!(sewn(&part(&c, [20.0, 0.0], [30.0, 0.0], serde_json::json!({ "fromAt": 0.9, "toAt": 0.95 }))), plain);
    // one alone says nothing
    assert_eq!(sewn(&part(&c, [20.0, 0.0], [30.0, 0.0], serde_json::json!({ "fromAt": 0.4 }))), plain);
    // and right ones change nothing on a column that passes there once
    assert_eq!(sewn(&part(&c, [20.0, 0.0], [30.0, 0.0], serde_json::json!({ "fromAt": 0.4, "toAt": 0.6 }))), plain);
}

#[test]
fn the_four_fields_are_written_only_when_they_say_something() {
    let s: Span = serde_json::from_value(serde_json::json!({ "from": [1.0, 2.0], "to": [3.0, 4.0], "underlay": "none" })).unwrap();
    assert_eq!(serde_json::to_value(s).unwrap(), serde_json::json!({ "from": [1.0, 2.0], "to": [3.0, 4.0], "underlay": "none" }));
    let full = serde_json::json!({ "from": [1.0, 2.0], "to": [3.0, 4.0], "underlay": "none", "fromPairs": 1, "toPairs": 2, "fromAt": 0.0, "toAt": 1.0 });
    let s: Span = serde_json::from_value(full.clone()).unwrap();
    assert_eq!(serde_json::to_value(s).unwrap(), full);
}

/// The design's plan: the stitches of the underlay (x of each), and all of them.
fn plan_of(objects: Vec<Object>) -> (Vec<f64>, Vec<(f64, f64)>) {
    let mut d = Document::default();
    d.threads = vec![Thread { id: "a".into(), name: "a".into(), color: "#000000".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
    d.objects = objects;
    let plan = Engine::new().plan(&d);
    let under = plan.stitches.iter().filter(|s| s.flags & flags::UNDERLAY != 0).map(|s| s.x).collect();
    (under, plan.stitches.iter().map(|s| (s.x, s.y)).collect())
}

/// The first visit, with the column's underlay, and the second.
fn two(a: serde_json::Value, b: serde_json::Value) -> Vec<Object> {
    let mut c = column();
    c.stitch = StitchParams::Satin(SatinParams::default());
    [(a, "column"), (b, "none")]
        .into_iter()
        .enumerate()
        .map(|(i, (mut s, u))| {
            let mut v = c.clone();
            s["underlay"] = u.into();
            v.id = format!("v{i}");
            v.span = Some(serde_json::from_value(s).unwrap());
            v.visit_of = Some("c".into());
            v
        })
        .collect()
}

#[test]
fn the_underlay_stops_at_an_end_left_short() {
    let reach = |x: &[f64]| x.iter().fold((f64::MAX, f64::MIN), |(a, b), &q| (a.min(q), b.max(q)));
    let spans = |lo: f64, pairs: u32| two(serde_json::json!({ "from": [30.0, 0.0], "to": [lo, 0.0], "toPairs": pairs }), serde_json::json!({ "from": [30.0, 0.0], "to": [50.0, 0.0] }));
    // to the end: the whole column's, as before
    let (whole, _) = plan_of(spans(0.0, 0));
    assert!(reach(&whole).0 < 1.0 && reach(&whole).1 > 49.0, "{:?}", reach(&whole));
    // the column's start left short from x = 6 on, with its two pairs: nothing of the underlay beyond the point
    let (short, all) = plan_of(spans(6.0, 2));
    assert!(reach(&short).0 >= 6.0 - 1e-6 && reach(&short).0 < 7.5 && reach(&short).1 > 49.0, "{:?}", reach(&short));
    assert!(all.iter().all(|q| q.0 > 4.5));
    // short in the visit sewn second: the first one, that sews the underlay, stops there too
    let (short, _) = plan_of(two(serde_json::json!({ "from": [30.0, 0.0], "to": [50.0, 0.0] }), serde_json::json!({ "from": [6.0, 0.0], "to": [30.0, 0.0], "fromPairs": 2 })));
    assert!(reach(&short).0 >= 6.0 - 1e-6 && reach(&short).0 < 7.5, "{:?}", reach(&short));
    // a pair at a joint is no end left short, and an end not covered without pairs is as before
    let (joint, _) = plan_of(two(serde_json::json!({ "from": [0.0, 0.0], "to": [30.0, 0.0], "toPairs": 1 }), serde_json::json!({ "from": [30.0, 0.0], "to": [50.0, 0.0] })));
    assert!(reach(&joint).0 < 1.0 && reach(&joint).1 > 49.0, "{:?}", reach(&joint));
    let (bare, _) = plan_of(spans(6.0, 0));
    assert!(reach(&bare).0 < 1.0, "{:?}", reach(&bare));
}

/// Board B247: where a wide column's rows are split, a stretch still ends on its last row at the point nearest the exit,
/// on either side; it looked at the last stitch alone, a piece of the row, and the thread left from inside the column.
#[test]
fn a_stretch_with_split_rows_ends_on_its_whole_last_row() {
    for (most, width) in [(3.0, 12.0), (3.0, 4.0), (0.0, 12.0)] {
        let mut c = satin(vec![line(&[(0.0, -width / 2.0), (50.0, -width / 2.0)]), line(&[(0.0, width / 2.0), (50.0, width / 2.0)])]);
        if let StitchParams::Satin(p) = &mut c.stitch {
            p.max_stitch_length = most;
        }
        let v = part(&c, [20.0, 0.0], [30.0, 0.0], serde_json::json!({}));
        for side in [-1.0, 1.0] {
            let exit = pt(30.0, side * width);
            let run: Vec<Point> = stitches::generate_linked(&v, &Fabric::Cotton.profile(), None, None, Some(exit), None).into_iter().flatten().map(|q| q.0).collect();
            let last = run[run.len() - 1];
            assert!(last.y * side > width / 2.0 - 0.05, "{most} over {width}, side {side}: ends at {last:?}");
            let longest = run.windows(2).map(|w| w[0].dist(w[1])).fold(0.0, f64::max);
            assert!(most == 0.0 || longest < most + 0.5, "{most} over {width}, side {side}: a stitch of {longest} mm");
        }
    }
}
