//! NOVAstitch (module 0, contract rev 2331, 2261; B20 group 3): a bisatin's S and E. The bisatin sews half
//! the column there and the other half back. With S on a head: the first stitch at S; E on the same head,
//! on the other one (under the centre, hidden by both halves) or in the middle (under the half still to sew):
//! the last stitch at E. The half sewn first is the one on S's rail (rev 2261). E alone on a head: the last
//! stitch at E. Before: the bisatin did not read them (it began at (0, −2) and ended on the start's rail).

use filum_core::geom::{pt, Point};
use filum_core::*;

/// A bisatin 30 mm long and 8 mm wide along y = 0.
fn col(start: Option<[f64; 2]>, end: Option<[f64; 2]>) -> Object {
    let json = serde_json::json!({ "id": "c", "name": "c", "thread": "a", "paths": [] });
    let mut o: Object = serde_json::from_value(json).unwrap();
    o.paths = vec![SubPath::polyline(&[pt(0.0, -4.0), pt(30.0, -4.0)], false), SubPath::polyline(&[pt(0.0, 4.0), pt(30.0, 4.0)], false)];
    o.stitch = StitchParams::Satin(SatinParams { bisatin: true, ..SatinParams::default() });
    o.start = start;
    o.end = end;
    o
}

fn sewn(o: &Object) -> Vec<(Point, u8)> {
    stitches::generate(o, &Fabric::Cotton.profile()).into_iter().flatten().collect()
}

fn cover(r: &[(Point, u8)]) -> usize {
    r.iter().filter(|q| q.1 & (flags::UNDERLAY | flags::TRAVEL) == 0).count()
}

#[test]
fn a_bisatins_s_and_e_are_its_first_and_last_stitch() {
    let plain = cover(&sewn(&col(None, None)));
    for (s, e) in [
        (Some([0.0, 0.0]), Some([0.0, 0.0])),
        (Some([0.0, 0.0]), Some([30.0, 0.0])),
        (Some([30.0, 0.0]), Some([0.0, 1.0])),
        (Some([0.0, 0.0]), Some([15.0, 0.0])),
        (Some([30.0, 0.0]), Some([12.0, 0.0])),
        (Some([0.0, 0.0]), None),
        (None, Some([30.0, 0.0])),
        (None, Some([0.0, -1.0])),
    ] {
        let r = sewn(&col(s, e));
        if let Some(s) = s {
            assert!(r[0].0.dist(pt(s[0], s[1])) < 1e-9, "S {s:?} E {e:?}: first stitch {:?}", r[0].0);
        }
        if let Some(e) = e {
            assert!(r.last().unwrap().0.dist(pt(e[0], e[1])) < 1e-9, "S {s:?} E {e:?}: last stitch {:?}", r.last().unwrap().0);
        }
        // the whole column, once: as many cover stitches as without S and E, give or take its joins
        assert!((cover(&r) as i64 - plain as i64).abs() <= 6, "S {s:?} E {e:?}: cover {} vs {plain}", cover(&r));
        // every travel under the column, inside it
        assert!(r.iter().filter(|q| q.1 & flags::TRAVEL != 0).all(|q| q.0.y.abs() <= 4.0 + 1e-9 && q.0.x >= -1e-9 && q.0.x <= 30.0 + 1e-9), "S {s:?} E {e:?}: a travel out of the column");
    }
}

#[test]
fn a_bisatin_begins_with_the_half_on_ss_rail() {
    for rail in [-3.5, 3.5] {
        let r = sewn(&col(Some([0.0, rail]), None));
        let first_cover = r.iter().find(|q| q.1 & (flags::UNDERLAY | flags::TRAVEL) == 0).unwrap().0;
        // the first half's rows run from its rail to the centre: its first cover stitch on S's side
        assert!(first_cover.y * rail >= -1e-9, "S on the rail {rail}: first cover stitch {first_cover:?}");
    }
}
