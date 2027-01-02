//! NOVAstitch (module 0, contract rev 2327, 2331 point 2; B20 group 4): the user's E alone in the middle (no S).
//! The object begins at the end nearest the thread (the engine's hint), is sewn whole and its last stitch is E:
//! a single line out to the far end and back through its holes; a satin from the nearest head, then back
//! under the column still to sew; a bisatin from the nearest head, as with S there.

use filum_core::geom::{pt, Point};
use filum_core::*;

fn obj(paths: Vec<SubPath>, stitch: StitchParams, end: [f64; 2]) -> Object {
    let json = serde_json::json!({ "id": "o", "name": "o", "thread": "a", "paths": [] });
    let mut o: Object = serde_json::from_value(json).unwrap();
    o.paths = paths;
    o.stitch = stitch;
    o.end = Some(end);
    o
}

fn sewn(o: &Object, near: Point) -> Vec<(Point, u8)> {
    stitches::generate_with(o, &Fabric::Cotton.profile(), Some(near)).into_iter().flatten().collect()
}

#[test]
fn e_alone_in_the_middle_is_the_last_stitch_and_the_start_is_the_nearest_end() {
    let line = |r: u32, b: u32| obj(vec![SubPath::polyline(&[pt(0.0, 0.0), pt(30.0, 0.0)], false)], serde_json::from_value(serde_json::json!({ "type": "running", "repeats": r, "beanRepeats": b })).unwrap(), [12.0, 0.0]);
    let satin = |bi: bool| obj(vec![SubPath::polyline(&[pt(0.0, -4.0), pt(30.0, -4.0)], false), SubPath::polyline(&[pt(0.0, 4.0), pt(30.0, 4.0)], false)], StitchParams::Satin(SatinParams { bisatin: bi, ..SatinParams::default() }), [12.0, 0.0]);
    let cases = [("line", line(1, 0), 0.05), ("triple", line(3, 0), 0.05), ("bean", line(1, 2), 0.05), ("satin", satin(false), 0.05), ("bisatin", satin(true), 0.05)];
    for (name, o, tol) in cases {
        for (near, head) in [(pt(-3.0, 0.0), 0.0), (pt(33.0, 0.0), 30.0)] {
            let r = sewn(&o, near);
            let (first, last) = (r.first().unwrap().0, r.last().unwrap().0);
            assert!(last.dist(pt(12.0, 0.0)) < tol, "{name}, thread at {near:?}: last stitch {last:?}, E (12, 0)");
            // a satin begins with its underlay, a few millimetres in from the head
            assert!((first.x - head).abs() < 4.0, "{name}, thread at {near:?}: first stitch {first:?}, the nearest end x = {head}");
            let xs = r.iter().filter(|q| q.1 & (flags::TRAVEL | flags::UNDERLAY) == 0).map(|q| q.0.x);
            let (lo, hi) = xs.fold((f64::MAX, f64::MIN), |(a, b), x| (a.min(x), b.max(x)));
            assert!(lo < 1.0 && hi > 29.0, "{name}, thread at {near:?}: sewn whole, x from {lo:.2} to {hi:.2}");
        }
    }
}
