//! NOVAstitch (rule 1922): a fill is entered at the S the round arrives at and left at its
//! E, wherever they are on the outline, at any angle.

use filum_core::geom::{pt, Point};
use filum_core::model::{Fabric, FillMethod, FillParams, SubPath};
use filum_core::stitches::fill::fill_on_ends;

fn square() -> Vec<SubPath> {
    vec![SubPath::polyline(&[pt(0.0, 0.0), pt(10.0, 0.0), pt(10.0, 10.0), pt(0.0, 10.0)], true)]
}

/// The four sides' middles and the four corners; E is the opposite point.
fn ends() -> Vec<(Point, Point)> {
    let s = [(5.0, 0.0), (10.0, 5.0), (5.0, 10.0), (0.0, 5.0), (0.0, 0.0), (10.0, 0.0), (10.0, 10.0), (0.0, 10.0)];
    s.iter().map(|&(x, y)| (pt(x, y), pt(10.0 - x, 10.0 - y))).collect()
}

fn stitches(p: &FillParams, s: Point, e: Point, user_start: bool) -> Vec<(Point, u8)> {
    fill_on_ends(&square(), p, &Fabric::Cotton.profile(), Some(s), Some(e), user_start).into_iter().flatten().collect()
}

#[test]
fn a_tatami_starts_at_its_s_and_ends_at_its_e_on_every_side_and_corner_at_0_and_45_degrees() {
    for angle in [0.0, 45.0] {
        let p = FillParams { method: FillMethod::Tatami, angle, ..FillParams::default() };
        for (s, e) in ends() {
            let all = stitches(&p, s, e, true);
            assert!(all[0].0.dist(s) < 1e-6, "{angle}°, S {s:?}: first stitch at {:?}", all[0].0);
            assert!(all.last().unwrap().0.dist(e) < 0.2, "{angle}°, E {e:?}: last stitch at {:?}", all.last().unwrap().0);
        }
    }
}

#[test]
fn the_other_fills_with_a_start_take_it_on_the_outline_too() {
    for method in [FillMethod::Hilbert, FillMethod::Stipple, FillMethod::Contour] {
        let p = FillParams { method, ..FillParams::default() };
        for (s, e) in ends() {
            let all = stitches(&p, s, e, true);
            assert!(all[0].0.dist(s) < 1e-6, "{method:?}, S {s:?}: first stitch at {:?}", all[0].0);
        }
    }
}

#[test]
fn a_start_a_hair_off_the_outline_is_only_a_hint_as_before() {
    let p = FillParams { method: FillMethod::Tatami, ..FillParams::default() };
    let (s, e) = (pt(5.0, 10.01), pt(5.0, 0.0));
    assert_eq!(stitches(&p, s, e, true), stitches(&p, s, e, false));
}
