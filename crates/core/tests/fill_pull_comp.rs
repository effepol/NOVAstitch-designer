//! NOVAstitch (module 0, board B184/B185, rev 2690/2691): a fill without holes and in one piece is sewn in one go, with
//! every pull compensation. The rows a compensation lengthened ended outside the outline the travel network is made on:
//! no way began there, and the thread was cut at every part of the fill.
use filum_core::geom::{dist_to_boundary, point_in_rings, pt, Point};
use filum_core::model::{Fabric, FillMethod, FillParams, SubPath, TatamiRoute};
use filum_core::stitches::fill::{fill_on, fill_on_ends};
use filum_core::plan::flags;

fn path(pts: &[Point]) -> SubPath {
    let nodes: Vec<_> = pts.iter().map(|p| serde_json::json!({ "p": [p.x, p.y] })).collect();
    serde_json::from_value(serde_json::json!({ "closed": true, "nodes": nodes })).unwrap()
}

/// A cloud: a round outline with bumps, whose bays split the rows into parts.
fn cloud(r: f64, bumps: f64, deep: f64) -> Vec<Point> {
    (0..360).map(|k| (k as f64).to_radians()).map(|a| { let q = r - deep * (a * bumps / 2.0).cos().abs(); pt(60.0 + q * a.cos(), 60.0 + 0.8 * q * a.sin()) }).collect()
}

/// Shapes without holes, in one piece, each with several parts of rows.
fn shapes() -> Vec<(&'static str, Vec<Point>)> {
    let star = (0..10).map(|k| { let a = (k as f64 * 36.0 - 90.0).to_radians(); let r = if k % 2 == 0 { 30.0 } else { 13.0 }; pt(60.0 + r * a.cos(), 60.0 + r * a.sin()) }).collect();
    let comb = [(0., 0.), (40., 0.), (40., 30.), (31., 28.), (30., 8.), (28., 30.), (18., 26.), (16., 9.), (14., 30.), (4., 27.)].iter().map(|p| pt(p.0, p.1)).collect();
    // a notch narrower than twice the compensation
    let notch = [(0., 0.), (14.8, 0.), (15., 20.), (15.2, 0.), (30., 4.), (34., 34.), (3., 30.)].iter().map(|p| pt(p.0, p.1)).collect();
    vec![("cloud", cloud(30.0, 9.0, 7.0)), ("small cloud", cloud(12.0, 7.0, 3.0)), ("star", star), ("comb", comb), ("notch", notch)]
}

fn sew(s: &[Point], p: &FillParams) -> Vec<Vec<(Point, u8)>> {
    fill_on(&[path(s)], p, &Fabric::Cotton.profile(), None, None)
}

const COMPS: [(f64, f64); 5] = [(0.05, 0.0), (0.2, 0.0), (1.0, 0.0), (0.0, 0.1), (0.2, 0.1)];

/// Fills in rows: the tatami in its variants.
fn tatamis() -> Vec<(String, FillParams)> {
    let mut out = Vec::new();
    for angle in [0.0, 45.0] {
        for route in [TatamiRoute::OneWay, TatamiRoute::InkStitch] {
            let p = FillParams { method: FillMethod::Tatami, angle, tatami_route: route, row_spacing: 0.5, ..Default::default() };
            out.push((format!("{angle}° {route:?}"), p.clone()));
            out.push((format!("{angle}° {route:?} no underpath"), FillParams { underpath: false, ..p.clone() }));
            out.push((format!("{angle}° {route:?} gap rows"), FillParams { gap_fill_rows: 2, ..p.clone() }));
            out.push((format!("{angle}° {route:?} last stitch skipped"), FillParams { skip_last: true, ..p.clone() }));
            out.push((format!("{angle}° {route:?} from the middle"), FillParams { center_out: true, ..p }));
        }
    }
    out
}

#[test]
fn a_tatami_is_cut_no_more_with_compensation_than_without() {
    let mut worse = Vec::new();
    for (name, s) in shapes() {
        for (variant, p) in tatamis() {
            let plain = sew(&s, &p).len();
            for (pull, pct) in COMPS {
                let n = sew(&s, &FillParams { pull_comp: pull, pull_comp_pct: pct, ..p.clone() }).len();
                if n > plain {
                    worse.push(format!("{name}, {variant}, {pull} mm + {pct}: {plain} -> {n}"));
                }
            }
        }
    }
    assert!(worse.is_empty(), "{} worse:\n{}", worse.len(), worse.join("\n"));
}

/// The way in from the user's S and out to E is found too.
#[test]
fn with_a_start_and_an_end_there_is_no_cut_either() {
    let mut worse = Vec::new();
    for (name, s) in shapes() {
        let n = s.len();
        for (start, end) in [(Some(s[0]), None), (None, Some(s[n / 2])), (Some(s[0]), Some(s[n / 2])), (Some(s[n / 3]), Some(s[n * 2 / 3]))] {
            for angle in [0.0, 45.0] {
                let p = FillParams { method: FillMethod::Tatami, angle, ..Default::default() };
                let sew = |p: &FillParams| fill_on_ends(&[path(&s)], p, &Fabric::Cotton.profile(), start, end, start.is_some()).len();
                let plain = sew(&p);
                for (pull, pct) in COMPS {
                    let k = sew(&FillParams { pull_comp: pull, pull_comp_pct: pct, ..p.clone() });
                    if k > plain {
                        worse.push(format!("{name}, {angle}°, S {start:?}, E {end:?}, {pull} mm + {pct}: {plain} -> {k}"));
                    }
                }
            }
        }
    }
    assert!(worse.is_empty(), "{} worse:\n{}", worse.len(), worse.join("\n"));
}

#[test]
fn a_fill_in_one_piece_is_sewn_in_one_go() {
    let mut cut = Vec::new();
    for (name, s) in shapes() {
        for method in [FillMethod::Tatami, FillMethod::Guided, FillMethod::Contour, FillMethod::Spiral, FillMethod::Circular, FillMethod::Meander, FillMethod::Cross] {
            for (pull, pct) in std::iter::once((0.0, 0.0)).chain(COMPS) {
                let n = sew(&s, &FillParams { method, pull_comp: pull, pull_comp_pct: pct, ..Default::default() }).len();
                if n != 1 {
                    cut.push(format!("{name}, {method:?}, {pull} mm + {pct}: {n} runs"));
                }
            }
        }
    }
    assert!(cut.is_empty(), "{} cut:\n{}", cut.len(), cut.join("\n"));
}

/// These have breaks of their own; the compensation adds none.
#[test]
fn compensation_adds_no_cut_to_the_other_fills() {
    for (name, s) in shapes() {
        for method in [FillMethod::Radial, FillMethod::Hilbert, FillMethod::Stipple, FillMethod::Flow, FillMethod::Curved, FillMethod::Tartan] {
            let p = FillParams { method, row_spacing: 0.6, ..Default::default() };
            let plain = sew(&s, &p).len();
            for (pull, pct) in COMPS {
                let n = sew(&s, &FillParams { pull_comp: pull, pull_comp_pct: pct, ..p.clone() }).len();
                assert!(n <= plain, "{name}, {method:?}, {pull} mm + {pct}: {plain} -> {n}");
            }
        }
    }
}

/// Travel stays where the rows are: no farther outside the drawn shape than the compensation in mm.
#[test]
fn compensated_rows_do_not_send_travel_out_of_the_shape() {
    for (name, s) in shapes() {
        for (pull, p) in [0.2, 0.5].into_iter().flat_map(|c| tatamis().into_iter().map(move |t| (c, t))) {
            for r in sew(&s, &FillParams { pull_comp: pull, ..p.1.clone() }) {
                for w in r.windows(2).filter(|w| w[1].1 & flags::TRAVEL != 0) {
                    let q = w[1].0;
                    let out = if point_in_rings(q, &[s.clone()]) { 0.0 } else { dist_to_boundary(&[s.clone()], q) };
                    assert!(out <= pull + 0.06, "{name}, {}, {pull} mm: travel {out:.2} mm outside at {q:?}", p.0);
                }
            }
        }
    }
}

/// Beside E the step from a lengthened row to the next goes straight, not in to the drawn outline and out again.
#[test]
fn a_step_to_the_next_row_does_not_go_in_and_out() {
    let s: Vec<Point> = [(0., 0.), (14., 0.), (14., 16.), (0., 16.)].iter().map(|p| pt(p.0, p.1)).collect();
    let p = FillParams { method: FillMethod::Tatami, pull_comp_pct: 0.1, row_spacing: 0.25, ..Default::default() };
    for k in 1..60 {
        for (dy, fromleft) in [(0.05, true), (0.18, true), (0.05, false), (0.18, false)] {
            let (start, e) = (pt(0.0, 0.25 * k as f64 + 0.8), pt(14.0, 0.25 * k as f64 + dy));
            // travel beyond the drawn outline on E's side: in to E from the last row, and once from the corner (1.4 mm each)
            let out: f64 = fill_on_ends(&[path(&s)], &p, &Fabric::Cotton.profile(), fromleft.then_some(start), Some(e), fromleft)
                .iter()
                .flat_map(|r| r.windows(2))
                .filter(|w| w[1].1 & flags::TRAVEL != 0 && w[0].0.x.max(w[1].0.x) > 14.02)
                .map(|w| w[0].0.dist(w[1].0))
                .sum();
            assert!(out <= 2.9, "E at {e:?}, S {fromleft}: {out:.2} mm of travel beyond the outline");
        }
    }
}
