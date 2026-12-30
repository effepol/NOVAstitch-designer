//! NOVAstitch (module 0, contract rev 2070, the human decision-maker): the underlay of a satin column sewn in
//! several visits is sewn once, all of it, by the first visit sewn (`span.underlay` "column"), from
//! `span.from` back to it: first the part of the column away from the visit's way, out and back,
//! then the part it goes on. The other visits ("none") have none and start on their first point of
//! cover, as before. Every visit ends on its last row of cover (rev 2071, rule (c) of 04/12 when
//! joined). "own" (designs saved before) is sewn as it was (`satin_stretches.rs`).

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
    v.span = Some(Span { from: [from, 0.0], to: [to, 0.0], underlay, sparse: false, from_pairs: 0, to_pairs: 0, from_at: None, to_at: None, covered: None });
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
        // from the middle: at `from` and back to it; from a head: on the rail (rev 2131, below)
        let on_head = from == 0.0 || from == 50.0;
        assert!(on_head || (near(run[0].0, f) && near(u[0], f) && near(*u.last().unwrap(), f)), "{from} {to}: {:?} {:?}", run[0], u.last());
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
fn a_visit_ends_on_its_last_row_and_one_without_underlay_starts_on_its_first_as_before() {
    // rev 2071: no stitch from the centre in, none to the centre out (r's bench: 206 + 131 mm over the
    // sewing in monocolore-10); "none" is the stretch's rows only, as "own" on a column with no underlay
    let bare = SatinParams { underlay_auto: false, center_walk: false, contour_underlay: false, zigzag_underlay: false, ..SatinParams::default() };
    let b = column_w(4.0, bare);
    let c = wide();
    for (from, to) in [(20.0f64, 35.0f64), (35.0, 20.0), (0.0, 50.0), (50.0, 0.0), (12.3, 31.7)] {
        // (from end to end, "own" is the column as before, sewn by its own rule: not this comparison)
        if (to - from).abs() < 50.0 {
            assert_eq!(sewn(&visit(&c, from, to, SpanUnderlay::None)), sewn(&visit(&b, from, to, SpanUnderlay::Own)), "{from} {to}");
        }
        for u in [SpanUnderlay::None, SpanUnderlay::Column] {
            let run = sewn(&visit(&c, from, to, u));
            let last = run.last().unwrap();
            assert!(last.1 == 0 && last.0.y.abs() > 1.9, "{from} {to} {u:?}: ends at {last:?}");
            assert!(run.iter().all(|q| q.1 & flags::TRAVEL == 0), "{from} {to} {u:?}");
        }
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
    // under 1.2 mm, automatic: none (rev 1910), and then nothing from the centre either: as "none"
    let narrow = column_w(1.0, SatinParams { underlay_auto: true, ..SatinParams::default() });
    assert!(under(&sewn(&visit(&narrow, 10.0, 30.0, SpanUnderlay::Column))).is_empty());
    assert_eq!(sewn(&visit(&narrow, 10.0, 30.0, SpanUnderlay::Column)), sewn(&visit(&narrow, 10.0, 30.0, SpanUnderlay::None)));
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
    v.span = Some(Span { from, to, underlay, sparse: false, from_pairs: 0, to_pairs: 0, from_at: None, to_at: None, covered: None });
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
    // both end on their cover, not on the centre
    assert!(first.last().unwrap().1 == 0 && second.last().unwrap().1 == 0 && second[0].1 == 0);
}

#[test]
fn a_visit_joined_to_what_follows_ends_on_its_last_row_where_that_leaves() {
    // rev 2071: rule (c) of 04/12 for every visit, "column" and "none" as "own"
    let c = column_w(4.0, SatinParams::default());
    for rail in [-2.0, 2.0] {
        for u in [SpanUnderlay::Column, SpanUnderlay::None] {
            let mut a = visit(&c, 0.0, 25.0, u);
            a.link = Some(ObjectLink::Join);
            let mut p = obj("p", vec![line(&[(25.0, rail * 1.5), (25.0, rail * 4.0)])], StitchParams::Running(RunningParams::default()));
            p.link = Some(ObjectLink::Join);
            let b = visit(&c, 25.0, 50.0, SpanUnderlay::None);
            let mut d = Document::default();
            d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
            d.objects = vec![a, p, b];
            let plan = Engine::new().plan(&d);
            let last = plan.stitches.iter().filter(|s| s.object == 0 && s.y.abs() >= 1.9).next_back().map(|s| pt(s.x, s.y)).unwrap();
            assert!((last.y - rail).abs() < 0.5, "rail {rail} {u:?}: the visit ends at {last:?}");
            assert!(!plan.stitches.iter().any(|s| s.object == 0 && near(pt(s.x, s.y), pt(25.0, 0.0))), "rail {rail} {u:?}: a stitch to `to`");
        }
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


/// NOVAstitch (module 0, Architect rev 2130/2131, measured by r): a visit whose `from` is on a head
/// (the middle of the head, as the tour puts it) has nothing of the column behind it: no underlay
/// out and back across the head, and no stitch to the centre and back. The underlay starts on the
/// rail at that head and ends where it ends; the cover then starts on its first row as before.
/// A part of the column shorter than one row of cover gets no underlay of its own.
#[test]
fn from_a_head_the_underlay_starts_and_ends_on_the_rail_and_never_goes_across_the_head_and_back() {
    let w = 4.0;
    for (name, p) in [
        ("centre", SatinParams::default()),
        ("contour", SatinParams { underlay_auto: false, center_walk: false, contour_underlay: true, zigzag_underlay: false, ..SatinParams::default() }),
        ("zig-zag", SatinParams { underlay_auto: false, center_walk: false, contour_underlay: false, zigzag_underlay: true, ..SatinParams::default() }),
    ] {
        let c = column_w(w, p);
        for (from, to) in [(0.0, 25.0), (50.0, 25.0), (0.0, 50.0)] {
            let run = sewn(&visit(&c, from, to, SpanUnderlay::Column));
            let f = pt(from, 0.0);
            let u = under(&run);
            assert!(!u.is_empty(), "{name} {from} {to}: an underlay");
            // the first stitch of the visit is the first of the underlay
            assert!(near(run[0].0, u[0]) && (u[0].x - from).abs() < 1.0, "{name} {from} {to}: starts at {:?}", u[0]);
            // a centre walk is on the centre by itself; any other underlay never touches the centre of the
            // head, and starts and ends on a rail
            if name != "centre" {
                let rail = |q: &Point| q.y.abs() > 0.5;
                assert!(u.iter().all(|q| q.dist(f) > 0.3), "{name} {from} {to}: a stitch to the centre of the head {u:?}");
                assert!(rail(&u[0]) && rail(u.last().unwrap()), "{name} {from} {to}: {:?} … {:?}", u[0], u.last());
            }
            // no little walk out and back behind the head: every underlay stitch is at least 0.1 mm long
            // or a turn of the walk at the far end
            let back_at_head = u.windows(3).filter(|s| (s[0].x - from).abs() < 0.3 && near(s[0], s[2]) && s[0].dist(s[1]) < 1.0).count();
            assert!(back_at_head == 0, "{name} {from} {to}: out and back at the head");
            // across the head at most once (the contour closing), never there and back
            let across = u.windows(2).filter(|s| (s[0].x - from).abs() < 0.3 && (s[1].x - from).abs() < 0.3 && s[0].y * s[1].y < 0.0).count();
            assert!(across <= 1, "{name} {from} {to}: across the head {across} times");
            // the cover as before: whole, after the underlay
            let first_cover = run.iter().position(|q| q.1 & OFF == 0).unwrap();
            assert!(run[first_cover..].iter().all(|q| q.1 & flags::UNDERLAY == 0), "{name} {from} {to}");
            let (lo, hi) = reach(&u);
            assert!(lo < 1.0 && hi > 49.0, "{name} {from} {to}: the whole column {lo} {hi}");
        }
    }
}

/// From a point less than a row from a head, the little part behind it gets no underlay either.
#[test]
fn a_part_shorter_than_one_row_gets_no_underlay() {
    let c = wide();
    let row = SatinParams::default().spacing * Fabric::Cotton.profile().density_scale;
    let from = row * 0.5;
    let run = sewn(&visit(&c, from, 25.0, SpanUnderlay::Column));
    let u = under(&run);
    // nothing goes behind `from` towards the head and back
    let behind = u.iter().filter(|q| q.x < from - 1e-6).count();
    assert!(behind <= 2, "{behind} stitches behind from: {u:?}");
}
