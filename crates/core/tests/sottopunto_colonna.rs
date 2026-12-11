//! NOVAstitch (module 0, contract rev 2070, Signor Poletti): the underlay of a satin column sewn in
//! several visits is sewn once, all of it, by the first visit sewn (`span.underlay` "column"), from
//! `span.from` back to it: first the part of the column away from the visit's way, out and back,
//! then the part it goes on. The other visits ("none") have none. Every visit starts at
//! `span.from` and ends at `span.to`, on the centre, along the rows there. "own" (designs saved
//! before) is sewn as it was (`satin_stretches.rs`).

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

fn visit(o: &Object, from: f64, to: f64, underlay: SpanUnderlay) -> Object {
    let mut v = o.clone();
    v.id = format!("{}-v{from}-{to}", o.id);
    v.span = Some(Span { from: [from, 0.0], to: [to, 0.0], underlay });
    v.visit_of = Some(o.id.clone());
    v
}

fn sewn(o: &Object) -> Vec<(Point, u8)> {
    stitches::generate(o, &Fabric::Cotton.profile()).into_iter().flatten().collect()
}

const OFF: u8 = flags::UNDERLAY | flags::TRAVEL;

/// The cover stitches of runs (from one cover point to the next), without direction, to 1/1000 mm, counted.
fn cover(runs: &[Vec<(Point, u8)>]) -> BTreeMap<[i64; 4], usize> {
    let r = |v: f64| (v * 1000.0).round() as i64;
    let mut out = BTreeMap::new();
    for run in runs {
        let pts: Vec<Point> = run.iter().filter(|q| q.1 & OFF == 0).map(|q| q.0).collect();
        for w in pts.windows(2) {
            let (a, b) = ([r(w[0].x), r(w[0].y)], [r(w[1].x), r(w[1].y)]);
            if a == b {
                continue;
            }
            let k = if a <= b { [a[0], a[1], b[0], b[1]] } else { [b[0], b[1], a[0], a[1]] };
            *out.entry(k).or_insert(0) += 1;
        }
    }
    out
}

fn under(run: &[(Point, u8)]) -> Vec<Point> {
    run.iter().filter(|q| q.1 & flags::UNDERLAY != 0).map(|q| q.0).collect()
}

/// The x range of points.
fn reach(pts: &[Point]) -> (f64, f64) {
    pts.iter().fold((f64::INFINITY, f64::NEG_INFINITY), |(lo, hi), q| (lo.min(q.x), hi.max(q.x)))
}

fn near(a: Point, b: Point) -> bool {
    a.dist(b) < 1e-6
}

fn wide() -> Object {
    column_w(4.0, SatinParams::default())
}

#[test]
fn the_first_visit_sews_the_underlay_of_the_whole_column_and_the_others_none() {
    let c = wide();
    let visits = [visit(&c, 20.0, 35.0, SpanUnderlay::Column), visit(&c, 20.0, 0.0, SpanUnderlay::None), visit(&c, 35.0, 50.0, SpanUnderlay::None)];
    let runs: Vec<_> = visits.iter().map(sewn).collect();
    let u = under(&runs[0]);
    assert!(!u.is_empty());
    // all of it: from one end of the column to the other, inside the column
    let (lo, hi) = reach(&u);
    assert!(lo < 1.0 && hi > 49.0, "{lo} {hi}");
    assert!(u.iter().all(|q| q.y.abs() <= 2.0 + 1e-9));
    // the others: none
    assert!(under(&runs[1]).is_empty() && under(&runs[2]).is_empty());
    // as much underlay as the column sewn whole (out and back on either side of `from`)
    let whole = under(&sewn(&c));
    let len = |p: &[Point]| p.windows(2).map(|w| w[0].dist(w[1])).sum::<f64>();
    assert!(len(&u) > 0.9 * len(&whole) && len(&u) < 1.3 * len(&whole), "{} {}", len(&u), len(&whole));
    // the cover: the column's, every stitch once
    assert_eq!(cover(&runs), cover(&[sewn(&c)]));
}

#[test]
fn the_underlay_starts_and_ends_at_from_first_the_part_away_from_the_visits_way() {
    let c = wide();
    for (from, to) in [(20.0, 35.0), (20.0, 5.0), (0.0, 25.0), (50.0, 25.0)] {
        let run = sewn(&visit(&c, from, to, SpanUnderlay::Column));
        let f = pt(from, 0.0);
        let u = under(&run);
        assert!(near(run[0].0, f) && near(u[0], f) && near(*u.last().unwrap(), f), "{from} {to}: {:?} {:?}", run[0], u.last());
        // all the underlay before the cover
        let first_cover = run.iter().position(|q| q.1 & OFF == 0).unwrap();
        assert!(run[first_cover..].iter().all(|q| q.1 & flags::UNDERLAY == 0), "{from} {to}");
        // the part away from the visit's way first (where there is one: `from` not at an end)
        let ahead = |q: &Point| if to > from { q.x > from + 1.0 } else { q.x < from - 1.0 };
        let away = |q: &Point| if to > from { q.x < from - 1.0 } else { q.x > from + 1.0 };
        let first_off = u.iter().find(|q| (q.x - from).abs() > 1.0).unwrap();
        let has_away = from > 0.0 && from < 50.0;
        assert!(if has_away { away(first_off) } else { ahead(first_off) }, "{from} {to}: {first_off:?}");
        // and both parts, end to end
        let (lo, hi) = reach(&u);
        assert!(lo < 1.0 && hi > 49.0, "{from} {to}: {lo} {hi}");
    }
}

#[test]
fn every_visit_starts_at_from_and_ends_at_to_on_the_centre() {
    let c = wide();
    for (from, to, u) in [(20.0, 35.0, SpanUnderlay::Column), (20.0, 35.0, SpanUnderlay::None), (35.0, 20.0, SpanUnderlay::None), (0.0, 50.0, SpanUnderlay::Column), (50.0, 0.0, SpanUnderlay::None)] {
        let run = sewn(&visit(&c, from, to, u));
        assert!(near(run[0].0, pt(from, 0.0)), "{from} {to} {u:?}: starts at {:?}", run[0]);
        assert!(near(run.last().unwrap().0, pt(to, 0.0)), "{from} {to} {u:?}: ends at {:?}", run.last());
        // out along the last row: the last stitch no longer than half the width (and a hair); in along the first one
        // without underlay (with it, the first stitch is the underlay's)
        let n = run.len();
        assert!(run[n - 2].0.dist(run[n - 1].0) < 2.3, "{from} {to} {u:?}");
        assert!(u == SpanUnderlay::Column || run[0].0.dist(run[1].0) < 2.3, "{from} {to} {u:?}");
    }
}

#[test]
fn visits_of_one_column_sew_every_stitch_of_its_cover_once_both_ways() {
    let c = wide();
    let runs = [
        sewn(&visit(&c, 12.3, 0.0, SpanUnderlay::Column)),
        sewn(&visit(&c, 12.3, 31.7, SpanUnderlay::None)),
        sewn(&visit(&c, 50.0, 31.7, SpanUnderlay::None)),
    ];
    assert_eq!(cover(&runs), cover(&[sewn(&c)]));
}

#[test]
fn the_automatic_underlay_of_a_narrow_column_is_left_out_one_chosen_by_hand_is_sewn_once() {
    // under 1.2 mm, automatic: none (rev 1910)
    let narrow = column_w(1.0, SatinParams { underlay_auto: true, ..SatinParams::default() });
    assert!(under(&sewn(&visit(&narrow, 10.0, 30.0, SpanUnderlay::Column))).is_empty());
    // chosen by hand: the whole column's, by the first visit only (rev 2070, over the 08/12 rule)
    let zigzag = SatinParams { underlay_auto: false, center_walk: false, contour_underlay: false, zigzag_underlay: true, ..SatinParams::default() };
    let z = column_w(0.9, zigzag);
    let u = under(&sewn(&visit(&z, 10.0, 30.0, SpanUnderlay::Column)));
    let (lo, hi) = reach(&u);
    assert!(lo < 1.0 && hi > 49.0, "{lo} {hi}");
    assert!(under(&sewn(&visit(&z, 30.0, 50.0, SpanUnderlay::None))).is_empty());
}

fn ring(p: SatinParams) -> Object {
    let circle = |r: f64| {
        let pts: Vec<Point> = (0..72).map(|i| { let a = i as f64 * std::f64::consts::TAU / 72.0; pt(r * a.cos(), r * a.sin()) }).collect();
        SubPath::polyline(&pts, true)
    };
    obj("o", vec![circle(6.0), circle(10.0)], StitchParams::Satin(p))
}

fn visit_at(o: &Object, from: [f64; 2], to: [f64; 2], underlay: SpanUnderlay) -> Object {
    let mut v = o.clone();
    v.span = Some(Span { from, to, underlay });
    v.visit_of = Some(o.id.clone());
    v
}

#[test]
fn a_ring_the_whole_underlay_by_the_first_visit_from_its_point_back_to_it() {
    let o = ring(SatinParams::default());
    let (a, b) = ([0.0, 8.0], [0.0, -8.0]);
    let first = sewn(&visit_at(&o, a, b, SpanUnderlay::Column));
    let second = sewn(&visit_at(&o, b, a, SpanUnderlay::None));
    let u = under(&first);
    assert!(near(first[0].0, pt(0.0, 8.0)) && near(u[0], pt(0.0, 8.0)) && near(*u.last().unwrap(), pt(0.0, 8.0)));
    // all round the ring: on both sides of it
    assert!(u.iter().any(|q| q.x < -7.0) && u.iter().any(|q| q.x > 7.0), "{:?}", reach(&u));
    assert!(under(&second).is_empty());
    assert!(near(first.last().unwrap().0, pt(0.0, -8.0)) && near(second[0].0, pt(0.0, -8.0)) && near(second.last().unwrap().0, pt(0.0, 8.0)));
}

#[test]
fn a_visit_joined_to_what_follows_ends_at_to_whichever_side_it_leaves() {
    // rev 2070 over rule (c) of 04/12 for visits: the end at `to` is where the tour goes on from
    let c = column_w(4.0, SatinParams { underlay_auto: false, center_walk: false, contour_underlay: false, zigzag_underlay: false, ..SatinParams::default() });
    for rail in [-2.0, 2.0] {
        let mut a = visit(&c, 0.0, 25.0, SpanUnderlay::Column);
        a.link = Some(ObjectLink::Join);
        let mut p = obj("p", vec![line(&[(25.0, rail * 1.5), (25.0, rail * 4.0)])], StitchParams::Running(RunningParams::default()));
        p.link = Some(ObjectLink::Join);
        let b = visit(&c, 25.0, 50.0, SpanUnderlay::None);
        let mut d = Document::default();
        d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None }];
        d.objects = vec![a, p, b];
        let plan = Engine::new().plan(&d);
        // the visit's stitches end at `to`; what follows is the straight way from there to the passage
        let mine: Vec<Point> = plan.stitches.iter().filter(|s| s.object == 0).map(|s| pt(s.x, s.y)).collect();
        let at = mine.iter().rposition(|q| near(*q, pt(25.0, 0.0))).expect("the visit reaches `to`");
        assert!(mine[at + 1..].iter().all(|q| (q.x - 25.0).abs() < 1e-6 && q.y * rail > 0.0), "rail {rail}: {:?}", &mine[at..]);
        let cover_after = mine[..at].iter().rposition(|q| q.y.abs() > 1.9).unwrap();
        assert_eq!(cover_after + 1, at, "rail {rail}: from the last row straight to `to`");
    }
}

#[test]
fn the_value_column_is_read_and_written_own_and_none_as_before() {
    for (name, u) in [("own", SpanUnderlay::Own), ("none", SpanUnderlay::None), ("column", SpanUnderlay::Column)] {
        let json = serde_json::json!({ "from": [1.0, 2.0], "to": [3.0, 4.0], "underlay": name });
        let s: Span = serde_json::from_value(json.clone()).unwrap();
        assert_eq!(s.underlay, u);
        assert_eq!(serde_json::to_value(s).unwrap(), json);
    }
    // missing: "own", as in designs saved before
    let s: Span = serde_json::from_value(serde_json::json!({ "from": [0.0, 0.0], "to": [1.0, 0.0] })).unwrap();
    assert_eq!(s.underlay, SpanUnderlay::Own);
}

