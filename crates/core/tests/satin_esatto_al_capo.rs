//! NOVAstitch (module 0, contract rev 2331 point 1): the user's S and E on a satin's heads are exact:
//! the first stitch at S, the last at E, not only on the right head (before: 1.6–2 mm off, the
//! underlay's corner and the last row's rail). From S straight to where the sewing begins, under the
//! column; at E along the last row (as a visit ends, `end_on_last_row`), nothing more over the cover.

use filum_core::geom::{pt, Point};
use filum_core::*;

/// A satin 20 mm long and 4 mm wide along y = 0, contour and zigzag underlay, no centre walk.
fn column(start: Option<[f64; 2]>, end: Option<[f64; 2]>) -> Object {
    let json = serde_json::json!({ "id": "c", "name": "c", "thread": "a", "paths": [] });
    let mut o: Object = serde_json::from_value(json).unwrap();
    o.paths = vec![SubPath::polyline(&[pt(0.0, -2.0), pt(20.0, -2.0)], false), SubPath::polyline(&[pt(0.0, 2.0), pt(20.0, 2.0)], false)];
    o.stitch = StitchParams::Satin(SatinParams { contour_underlay: true, zigzag_underlay: true, center_walk: false, underlay_auto: false, ..SatinParams::default() });
    o.start = start;
    o.end = end;
    o
}

fn sewn(o: &Object) -> Vec<(Point, u8)> {
    stitches::generate(o, &Fabric::Cotton.profile()).into_iter().flatten().collect()
}

/// The cover's stitches (neither underlay nor travel).
fn cover(r: &[(Point, u8)]) -> usize {
    r.iter().filter(|q| q.1 & (flags::UNDERLAY | flags::TRAVEL) == 0).count()
}

#[test]
fn s_and_e_on_the_heads_are_the_first_and_last_stitch() {
    let plain = sewn(&column(None, None));
    for (s, e) in [
        (Some([0.0, 0.0]), Some([20.0, 0.0])),
        (Some([20.0, 0.0]), Some([0.0, 0.0])),
        (Some([0.0, 0.5]), Some([20.0, -0.5])),
        (Some([0.0, 0.0]), None),
        (None, Some([20.0, 0.0])),
        (None, Some([0.0, 1.0])),
    ] {
        let r = sewn(&column(s, e));
        if let Some(s) = s {
            assert!(r[0].0.dist(pt(s[0], s[1])) < 1e-6, "S {s:?}: first stitch {:?}", r[0].0);
            // from S to where the sewing begins: inside the column, a short way
            assert!(r[0].0.dist(r[1].0) <= 2.5, "S {s:?}: first step {:?} → {:?}", r[0].0, r[1].0);
            assert!(r[1].0.y.abs() <= 2.0 + 1e-9);
        }
        if let Some(e) = e {
            let last = r.last().unwrap().0;
            assert!(last.dist(pt(e[0], e[1])) < 1e-6, "E {e:?}: last stitch {last:?}");
            // the way to E lies along the last row: back on the head, not across the cover
            let prev = r[r.len() - 2].0;
            assert!((prev.x - e[0]).abs() < 0.3, "E {e:?}: from {prev:?}, not along the head");
        }
        // the column itself as before: as many cover stitches, give or take the end's one
        assert!((cover(&r) as i64 - cover(&plain) as i64).abs() <= 2, "{s:?} {e:?}: cover {} vs {}", cover(&r), cover(&plain));
    }
}

#[test]
fn s_and_e_away_from_the_heads_are_not_moved_onto_them() {
    // S and E farther than 1 mm from a head (beside the column): only the way, as before
    let r = sewn(&column(Some([-3.0, 0.0]), Some([23.0, 0.0])));
    assert!(r[0].0.dist(pt(-3.0, 0.0)) > 1.0 && r.last().unwrap().0.dist(pt(23.0, 0.0)) > 1.0);
}

// NOVAstitch (module 0, k.7): a column whose length is a rounding off whole rows (a font read back from
// ltr.svg: 4.8006 mm, rows 0.4 mm) ends its last row 0.0006 mm before the head; E in the head's middle
// is that row's middle, no stitch of its own (before: one more stitch, 0.0006 mm long, «AB» in the
// Lettering 467 against 466 in the Font Creator)
#[test]
fn e_a_rounding_off_the_last_row_adds_no_stitch() {
    let bar = |len: f64| {
        let json = serde_json::json!({ "id": "b", "name": "b", "thread": "a", "paths": [] });
        let mut o: Object = serde_json::from_value(json).unwrap();
        o.paths = vec![SubPath::polyline(&[pt(0.0, -0.5), pt(len, -0.5)], false), SubPath::polyline(&[pt(0.0, 0.5), pt(len, 0.5)], false)];
        o.stitch = StitchParams::Satin(SatinParams { contour_underlay: false, zigzag_underlay: false, center_walk: false, underlay_auto: false, spacing: 0.4, ..SatinParams::default() });
        o.end = Some([len, 0.0]);
        sewn(&o)
    };
    let (whole, off) = (bar(4.8), bar(4.8006));
    assert_eq!(off.len(), whole.len(), "tail {:?}", &off[off.len() - 3..]);
    assert!(off.last().unwrap().0.dist(pt(4.8006, 0.0)) < 1e-9, "E exact: {:?}", off.last());
}
