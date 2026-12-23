//! NOVAstitch (module 0, contract «uscita a metà colonna», 15/12; for TIMEMACHINE's 612): a satin
//! with the user's S on a head (within 1 mm of it, along the centre) and E in the middle is sewn
//! as with S in the middle: from S's head the cover up to E, straight stitches under the rest to the
//! other head, then from there back to E. The last stitch is E. Before, E was not read.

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

fn ends(o: &Object) -> (Point, Point) {
    let r = sewn(o);
    (r[0].0, r.last().unwrap().0)
}

/// The cover's stitches (neither underlay nor travel).
fn cover(r: &[(Point, u8)]) -> usize {
    r.iter().filter(|q| q.1 & (flags::UNDERLAY | flags::TRAVEL) == 0).count()
}

#[test]
fn s_on_a_head_and_e_in_the_middle_out_on_e() {
    for (s, e) in [([0.0, 0.0], [6.0, 0.0]), ([0.0, 0.0], [14.0, 0.0]), ([20.0, 0.0], [6.0, 0.0]), ([20.0, 0.0], [14.0, 0.0]), ([0.5, 1.5], [10.0, 0.0])] {
        let o = column(Some(s), Some(e));
        let r = sewn(&o);
        let (first, last) = (r[0].0, r.last().unwrap().0);
        assert!(first.dist(pt(s[0], s[1])) < 1e-9, "begins at S {s:?}: {first:?}");
        assert!(last.dist(pt(e[0], e[1])) < 1e-9, "ends at E {e:?}: {last:?}");
        // the straight stitches go under the column (they are covered after)
        assert!(r.iter().filter(|q| q.1 & flags::TRAVEL != 0).all(|q| q.0.y.abs() <= 2.0 + 1e-9 && (-1e-9..=20.0 + 1e-9).contains(&q.0.x)));
        // the whole column is covered, as many cover stitches as without E, give or take the cut at E
        let whole = sewn(&column(Some(s), None));
        assert!(cover(&r).abs_diff(cover(&whole)) <= 4, "{} != {}", cover(&r), cover(&whole));
        // as with S just inside the head: the same way
        let inside = sewn(&column(Some([if s[0] < 10.0 { 1.2 } else { 18.8 }, 0.0]), Some(e)));
        assert_eq!(cover(&r), cover(&inside));
    }
}

#[test]
fn timemachine_s_four_trials() {
    // S on the head + E at 6 mm: now out on E (it went out at the last head)
    let (f, l) = ends(&column(Some([0.0, 0.0]), Some([6.0, 0.0])));
    assert!(f.dist(pt(0.0, 0.0)) < 1e-9 && l.dist(pt(6.0, 0.0)) < 1e-9, "{f:?} {l:?}");
    // E alone at 6 mm: NOVAstitch (module 0, contract rev 2327; B20 group 4) out on E too, from the head
    // nearest the thread (without a thread, the column's start); before, E was ignored (out at the head)
    let (f, l) = ends(&column(None, Some([6.0, 0.0])));
    assert!(f.x < 1.0 && l.dist(pt(6.0, 0.0)) < 1e-9, "{f:?} {l:?}");
    // S 1.2 mm inside the head + E at 6 mm, and at 10 mm: as before, out on E
    for ex in [6.0, 10.0] {
        let (f, l) = ends(&column(Some([1.2, 0.0]), Some([ex, 0.0])));
        assert!(f.dist(pt(1.2, 0.0)) < 1e-9 && l.dist(pt(ex, 0.0)) < 1e-9, "{f:?} {l:?}");
    }
}

#[test]
fn everything_else_as_before() {
    let base = |s: Option<[f64; 2]>, e: Option<[f64; 2]>| {
        let o = column(s, e);
        let StitchParams::Satin(p) = &o.stitch else { unreachable!() };
        assert!(stitches::satin::satin_from_head_to_e(&o.paths, p, &Fabric::Cotton.profile(), s.map(Point::from_arr), e.map(Point::from_arr)).is_none(), "{s:?} {e:?}");
    };
    base(Some([0.0, 0.0]), None); // no E
    base(None, Some([10.0, 0.0])); // no S
    base(Some([0.0, 0.0]), Some([20.0, 0.0])); // E on the other head
    base(Some([0.0, 0.0]), Some([0.5, 0.0])); // E on the same head
    base(Some([5.0, 0.0]), Some([10.0, 0.0])); // S in the middle: satin_with_ends, as before
    // S on a head and E on the other: the column as before, out on the last head
    let (f, l) = ends(&column(Some([0.0, 0.0]), Some([20.0, 0.0])));
    assert!(f.x < 1.0 && l.x > 19.0);
    // a bisatin with S on a head and E in the middle: not this rule. NOVAstitch (module 0, B20 group 3): the
    // bisatin's own (`satin::bisatin_from_head`, tests/bisatin_segnalini.rs), out on E (before: E not read)
    let mut b = column(Some([0.0, 0.0]), Some([10.0, 0.0]));
    if let StitchParams::Satin(p) = &mut b.stitch {
        p.bisatin = true;
    }
    let (f, l) = ends(&b);
    assert!(f.dist(pt(0.0, 0.0)) < 1e-9 && l.dist(pt(10.0, 0.0)) < 1e-9, "bisatin: {f:?} → {l:?}");
}
