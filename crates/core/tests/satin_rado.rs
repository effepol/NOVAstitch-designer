//! NOVAstitch (module 0, contract rev 2085/2093, the human decision-maker): a passage over a satin column
//! already sewn is a sparse zigzag across it (`span.sparse`): rail to rail, as wide as the column
//! and in the direction of its stitches, 0.9 mm between the points of one rail, whatever the
//! column's spacing and the fabric; no underlay, no pull compensation, a plain zigzag (also on
//! E-stitch or random columns), every stitch a travel. Narrower than 1 mm: straight stitch on the
//! centre.

use filum_core::geom::{pt, Point};
use filum_core::stitches::satin::SPARSE_SPACING;
use filum_core::*;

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

fn sparse(o: &Object, from: [f64; 2], to: [f64; 2]) -> Object {
    let mut v = o.clone();
    v.id = format!("{}-rz1", o.id);
    v.span = Some(Span { from, to, underlay: SpanUnderlay::None, sparse: true, from_pairs: 0, to_pairs: 0, from_at: None, to_at: None, covered: None });
    v
}

/// A fabric that adds pull compensation and changes the density.
fn stretchy() -> FabricProfile {
    FabricProfile { pull_comp: 0.4, density_scale: 0.7, ..Fabric::Cotton.profile() }
}

fn sewn_on(o: &Object, f: &FabricProfile) -> Vec<(Point, u8)> {
    stitches::generate(o, f).into_iter().flatten().collect()
}

fn sewn(o: &Object) -> Vec<(Point, u8)> {
    sewn_on(o, &Fabric::Cotton.profile())
}

/// A column with everything that would change a cover: dense, compensated, with underlay.
fn heavy() -> SatinParams {
    SatinParams { spacing: 0.3, pull_comp: 0.5, pull_comp_pct: 10.0, zigzag_underlay: true, contour_underlay: true, center_walk: true, underlay_auto: false, ..SatinParams::default() }
}

/// The gaps between consecutive points of one rail (y < 0) along x.
fn rail_gaps(run: &[(Point, u8)]) -> Vec<f64> {
    let xs: Vec<f64> = run.iter().filter(|q| q.0.y < 0.0).map(|q| q.0.x).collect();
    xs.windows(2).map(|w| (w[1] - w[0]).abs()).collect()
}

#[test]
fn every_point_of_a_rail_0_9_mm_from_the_next_whatever_the_column_and_the_fabric() {
    let c = column_w(4.0, heavy());
    for f in [Fabric::Cotton.profile(), stretchy()] {
        let run = sewn_on(&sparse(&c, [10.0, 0.0], [40.0, 0.0]), &f);
        let g = rail_gaps(&run);
        assert!(g.len() > 25, "{}", g.len());
        // the first and the last gap may be shorter (the stretch's ends)
        for d in &g[1..g.len() - 1] {
            assert!((d - SPARSE_SPACING).abs() < 0.02, "{d} in {g:?}");
        }
    }
    assert!((SPARSE_SPACING - 0.9).abs() < 1e-12);
}

#[test]
fn rail_to_rail_without_compensation_and_without_underlay_all_travel() {
    let c = column_w(4.0, heavy());
    for f in [Fabric::Cotton.profile(), stretchy()] {
        for (a, b) in [(10.0, 40.0), (40.0, 10.0), (0.0, 50.0)] {
            let run = sewn_on(&sparse(&c, [a, 0.0], [b, 0.0]), &f);
            assert!(!run.is_empty());
            // as wide as the column, no wider and no narrower: every point on a rail
            assert!(run.iter().all(|q| (q.0.y.abs() - 2.0).abs() < 1e-6), "{:?}", run.iter().map(|q| q.0.y).collect::<Vec<_>>());
            // a zigzag: from one rail to the other at every stitch
            assert!(run.windows(2).all(|w| w[0].0.y * w[1].0.y < 0.0));
            assert!(run.iter().all(|q| q.1 & flags::TRAVEL != 0 && q.1 & flags::UNDERLAY == 0));
            // within the stretch, from `from` to `to`
            let (lo, hi) = (a.min(b), a.max(b));
            assert!(run.iter().all(|q| q.0.x >= lo - 1.0 && q.0.x <= hi + 1.0));
            assert!((run[0].0.x - a).abs() < 1.0 && (run.last().unwrap().0.x - b).abs() < 1.0, "{:?} {:?}", run[0], run.last());
        }
    }
}

#[test]
fn the_underlay_asked_is_not_read() {
    let c = column_w(4.0, heavy());
    let mut v = sparse(&c, [10.0, 0.0], [40.0, 0.0]);
    let none = sewn(&v);
    for u in [SpanUnderlay::Own, SpanUnderlay::Column] {
        v.span.as_mut().unwrap().underlay = u;
        assert_eq!(sewn(&v), none);
    }
}

#[test]
fn a_plain_zigzag_also_on_e_stitch_and_random_columns() {
    let plain = sewn(&sparse(&column_w(4.0, SatinParams::default()), [10.0, 0.0], [40.0, 0.0]));
    for p in [
        SatinParams { method: SatinMethod::EStitch, ..SatinParams::default() },
        SatinParams { random_wider: 0.3, random_narrower: 0.3, random_spacing: 0.5, ..SatinParams::default() },
    ] {
        assert_eq!(sewn(&sparse(&column_w(4.0, p), [10.0, 0.0], [40.0, 0.0])), plain);
    }
}

#[test]
fn long_stitches_split_as_the_column_s() {
    let p = SatinParams { max_stitch_length: 3.0, ..SatinParams::default() };
    let run = sewn(&sparse(&column_w(8.0, p), [10.0, 0.0], [40.0, 0.0]));
    assert!(run.windows(2).all(|w| w[0].0.dist(w[1].0) < 3.2), "{:?}", run.windows(2).map(|w| w[0].0.dist(w[1].0)).fold(0.0, f64::max));
    assert!(run.iter().any(|q| q.0.y.abs() < 3.9), "split points inside the column");
}

/// The sparse passage's points are points of the column's own rows (its rails and guides: the
/// direction of its stitches), only rarer: those of the same column sewn whole at 0.9 mm, without
/// compensation or underlay.
fn rows_of_the_column(column: &Object, run: &[(Point, u8)]) {
    let StitchParams::Satin(p) = &column.stitch else { unreachable!() };
    let mut whole = column.clone();
    whole.stitch = StitchParams::Satin(SatinParams {
        spacing: SPARSE_SPACING,
        pull_comp: 0.0,
        pull_comp_pct: 0.0,
        underlay_auto: false,
        center_walk: false,
        contour_underlay: false,
        zigzag_underlay: false,
        ..p.clone()
    });
    let theirs: Vec<Point> = sewn(&whole).into_iter().map(|q| q.0).collect();
    for q in run {
        assert!(theirs.iter().any(|t| t.dist(q.0) < 1e-6), "{:?} is no point of the column's rows", q.0);
    }
}

#[test]
fn in_the_direction_of_the_column_s_stitches_on_curves_and_with_guides() {
    // a quarter of a ring, 6 to 10 mm from its centre
    let arc = |r: f64| line(&(0..=30).map(|i| { let a = i as f64 * std::f64::consts::FRAC_PI_2 / 30.0; (r * a.cos(), r * a.sin()) }).collect::<Vec<_>>());
    let curved = obj("k", vec![arc(6.0), arc(10.0)], StitchParams::Satin(SatinParams::default()));
    for (a, b) in [([8.0, 0.0], [0.0, 8.0]), ([0.0, 8.0], [5.6, 5.6])] {
        let run = sewn(&sparse(&curved, a, b));
        assert!(run.len() > 6);
        rows_of_the_column(&curved, &run);
        // rail to rail: every point on the inner or the outer rail
        assert!(run.iter().all(|q| { let r = q.0.dist(pt(0.0, 0.0)); (r - 6.0).abs() < 0.05 || (r - 10.0).abs() < 0.05 }));
    }
    // a direction guide slants the stitches in the middle of a straight column
    let guided = column_w(4.0, SatinParams { guides: vec![[[22.0, -2.0], [28.0, 2.0]]], ..SatinParams::default() });
    let run = sewn(&sparse(&guided, [5.0, 0.0], [45.0, 0.0]));
    let straight = sewn(&sparse(&column_w(4.0, SatinParams::default()), [5.0, 0.0], [45.0, 0.0]));
    assert_ne!(run, straight, "the guide changes the rows");
    rows_of_the_column(&guided, &run);
}

#[test]
fn a_ring_from_a_point_back_to_it() {
    let circle = |r: f64| {
        let pts: Vec<Point> = (0..72).map(|i| { let a = i as f64 * std::f64::consts::TAU / 72.0; (r * a.cos(), r * a.sin()) }).map(|(x, y)| pt(x, y)).collect();
        SubPath::polyline(&pts, true)
    };
    let o = obj("o", vec![circle(6.0), circle(10.0)], StitchParams::Satin(SatinParams::default()));
    let run = sewn(&sparse(&o, [0.0, 8.0], [0.0, 8.0]));
    assert!(run.iter().all(|q| q.1 & flags::TRAVEL != 0));
    assert!(run.iter().any(|q| q.0.x < -7.0) && run.iter().any(|q| q.0.x > 7.0) && run.iter().any(|q| q.0.y < -7.0));
    // sparse: about 2 × 50 mm of centre / 0.9 points, not a cover
    assert!(run.len() < 160, "{}", run.len());
}

#[test]
fn across_the_column_from_and_to_almost_the_same_at_least_its_nearest_row() {
    let c = column_w(4.0, heavy());
    for (a, b) in [(25.0, 25.0), (25.0, 25.05), (25.05, 25.0)] {
        let run = sewn_on(&sparse(&c, [a, 0.0], [b, 0.0]), &stretchy());
        assert!(run.len() >= 2, "{run:?}");
        let (first, last) = (run[0].0, run.last().unwrap().0);
        // rail to rail, without compensation, near the point
        assert!((first.y.abs() - 2.0).abs() < 1e-6 && (last.y.abs() - 2.0).abs() < 1e-6 && first.y * last.y < 0.0, "{first:?} {last:?}");
        assert!(run.iter().all(|q| (q.0.x - 25.0).abs() < SPARSE_SPACING && q.1 & flags::TRAVEL != 0));
    }
    // the way the passage goes: forward from one rail, back from the other
    let f = sewn(&sparse(&c, [25.0, 0.0], [25.05, 0.0]));
    let r = sewn(&sparse(&c, [25.05, 0.0], [25.0, 0.0]));
    assert!(f[0].0.y * r[0].0.y < 0.0);
}

#[test]
fn a_narrow_column_straight_stitch_on_its_centre() {
    let run = sewn(&sparse(&column_w(0.8, SatinParams::default()), [10.0, 0.0], [40.0, 0.0]));
    assert!(run.iter().all(|q| q.1 & flags::TRAVEL != 0));
    // NOVAstitch (module 0, contract rev 2325): on the centre but for one row, rail to rail, in the middle
    let off: Vec<Point> = run.iter().filter(|q| q.0.y.abs() > 1e-6).map(|q| q.0).collect();
    assert!(off.len() == 2 && off.iter().all(|q| (q.y.abs() - 0.4).abs() < 1e-6) && off[0].y * off[1].y < 0.0 && (off[0].x - 25.0).abs() < 0.9, "{off:?}");
    assert!(run.windows(2).all(|w| w[0].0.dist(w[1].0) <= 2.5 + 1e-6));
    assert!((run[0].0.x - 10.0).abs() < 1e-6 && (run.last().unwrap().0.x - 40.0).abs() < 1e-6);
}

#[test]
fn sparse_in_the_file_written_only_when_true_missing_is_false() {
    let s = Span { from: [1.0, 2.0], to: [3.0, 4.0], underlay: SpanUnderlay::None, sparse: true, from_pairs: 0, to_pairs: 0, from_at: None, to_at: None, covered: None };
    let j = serde_json::to_value(s).unwrap();
    assert_eq!(j["sparse"], serde_json::json!(true));
    assert_eq!(serde_json::from_value::<Span>(j).unwrap(), s);
    let j = serde_json::to_value(Span { sparse: false, ..s }).unwrap();
    assert!(j.get("sparse").is_none());
    let back: Span = serde_json::from_value(serde_json::json!({ "from": [0, 0], "to": [1, 0] })).unwrap();
    assert!(!back.sparse);
}

/// Bandiera 16, «striscia 10»: a column from x 2 to x 98 between y 59.21 and y 64.10, sewn with
/// a sparse copy on its head and the next stripe starting far away, at x 2.
fn flag_stripe(id: &str, y0: f64, y1: f64) -> Object {
    let p = SatinParams { spacing: 0.4, pull_comp: 0.0, center_walk: false, contour_underlay: false, zigzag_underlay: false, underlay_auto: false, ..SatinParams::default() };
    obj(id, vec![line(&[(2.0, y0), (98.0, y0)]), line(&[(2.0, y1), (98.0, y1)])], StitchParams::Satin(p))
}

#[test]
fn a_sparse_copy_ends_on_its_last_point_and_the_way_on_follows_the_link_rules() {
    // contract rev 2117: no straight stitch added to the copy towards the next object; the
    // connection is the plan's (sewn up to 3 mm, then a trim or a jump), whatever its link
    let stripe = flag_stripe("striscia-10", 59.211538, 64.096154);
    for link in [Some(ObjectLink::Join), None] {
        let mut copy = sparse(&stripe, [98.0, 64.17], [98.0, 61.65]);
        copy.id = "striscia-10-rz3".into();
        copy.link = link;
        let mut d = Document::default();
        d.threads = vec![Thread { id: "a".into(), name: "White".into(), color: "#ffffff".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
        d.objects = vec![stripe.clone(), copy, flag_stripe("striscia-12", 69.423077, 74.307692)];
        let plan = Engine::new().plan(&d);
        let own: Vec<&Stitch> = plan.stitches.iter().filter(|s| s.object == 1).collect();
        assert!(own.iter().all(|s| s.x > 97.0), "the copy stays on the head ({link:?}): {:?}", own.iter().map(|s| (s.x, s.y)).collect::<Vec<_>>());
        // from the copy's last stitch to the next object's first: nothing sewn longer than 3 mm
        let last = plan.stitches.iter().rposition(|s| s.object == 1).unwrap();
        let next = plan.stitches.iter().position(|s| s.object == 2).unwrap();
        for w in plan.stitches[last..=next].windows(2) {
            let sewn = w[1].flags & (flags::JUMP | flags::TRIM) == 0;
            assert!(!sewn || w[0].pos().dist(w[1].pos()) <= 3.0 + 1e-6, "a stitch of {:.1} mm sewn at the exit ({link:?})", w[0].pos().dist(w[1].pos()));
        }
        let c = plan.links.iter().find(|c| c.from == 1 && c.to == 2).unwrap();
        assert_ne!(c.kind, ConnectionKind::Sew, "{c:?}");
        assert!(!c.manual, "{c:?}");
    }
}

/// Prova 2b (contract rev 2119/2120): the column BD, x 68.5 to 71.5, y 70 to 85, its head the side
/// y = 70.
fn column_bd() -> Object {
    obj("colonna-bd", vec![line(&[(68.5, 70.0), (68.5, 85.0)]), line(&[(71.5, 70.0), (71.5, 85.0)])], StitchParams::Satin(SatinParams::default()))
}

#[test]
fn never_the_row_on_the_head_and_in_from_the_rail_the_thread_comes_from() {
    // contract rev 2120: at least half a step (0.45 mm) inside the column from either end; the
    // first point on the rail nearest `from`
    let c = column_bd();
    let cases = [
        ([68.5, 71.30434782608695], [70.0, 70.0], 68.5), // prova 2b, colonna-bd-rz1
        ([71.5, 71.3], [70.0, 70.0], 71.5),
        ([68.5, 83.7], [70.0, 85.0], 68.5), // the other head
        ([71.5, 83.7], [70.0, 85.0], 71.5),
        ([70.0, 70.0], [68.5, 72.6], 68.5), // from the head inwards: the rail nearest `from`'s own
    ];
    for (from, to, rail) in cases {
        let run = sewn(&sparse(&c, from, to));
        assert!(!run.is_empty(), "{from:?}");
        for q in &run {
            assert!(q.0.y >= 70.45 - 1e-6 && q.0.y <= 85.0 - 0.45 + 1e-6, "{:?} on the head ({from:?} → {to:?}): {run:?}", q.0);
            assert!(q.1 & flags::TRAVEL != 0);
        }
        if (from[0] - 70.0_f64).abs() > 0.1 {
            assert!((run[0].0.x - rail).abs() < 1e-6, "in from x {} not {rail} ({from:?} → {to:?}): {run:?}", run[0].0.x);
        }
    }
}

#[test]
fn a_long_copy_in_the_middle_stays_as_it_was() {
    // contract rev 2120: far from the heads, from and to on the centre, nothing changes
    let c = column_bd();
    let rows = |ys: Vec<f64>| -> Vec<(f64, f64)> { ys.into_iter().flat_map(|y| [(68.5, y), (71.5, y)]).collect() };
    let ys: Vec<f64> = (0..10).map(|i| 73.6 + 0.9 * i as f64).collect();
    let mut fwd = vec![(71.5, 72.7)];
    fwd.extend(rows(ys.clone()));
    let mut back: Vec<(f64, f64)> = ys.iter().rev().flat_map(|&y| [(71.5, y), (68.5, y)]).collect();
    back.push((71.5, 72.7));
    for ((from, to), want) in [(([70.0, 73.0], [70.0, 82.0]), fwd), (([70.0, 82.0], [70.0, 73.0]), back)] {
        let run = sewn(&sparse(&c, from, to));
        let got: Vec<(f64, f64)> = run.iter().map(|q| (q.0.x, q.0.y)).collect();
        assert_eq!(got.len(), want.len(), "{from:?}: {got:?}");
        for (g, w) in got.iter().zip(&want) {
            assert!((g.0 - w.0).abs() < 1e-4 && (g.1 - w.1).abs() < 1e-4, "{from:?}: {got:?} != {want:?}");
        }
    }
}
