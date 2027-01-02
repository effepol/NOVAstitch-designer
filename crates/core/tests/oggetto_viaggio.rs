//! NOVAstitch (module 0, B11 cause 4, with r): `Engine::object_travel` (wasm `objectTravel`) is the travel
//! the plan lays inside an object the route did not write, as the metro reads it (steps into points flagged
//! TRAVEL). r's judge did not see it: b27-fill-cross, fill F, 17 stretches of 1.27 mm between its crosses,
//! 21.6 mm in view.

use filum_core::geom::{pt, Point};
use filum_core::*;

fn obj(id: &str, paths: Vec<SubPath>, stitch: StitchParams) -> Object {
    let json = serde_json::json!({ "id": id, "name": id, "thread": "a", "paths": [] });
    let mut o: Object = serde_json::from_value(json).unwrap();
    o.paths = paths;
    o.stitch = stitch;
    o
}

fn doc(objects: Vec<Object>) -> Document {
    let mut d = Document::default();
    d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
    d.objects = objects;
    d
}

/// The fills: b27's cross (as in its file), a tatami with underlay, a tatami without.
fn fills() -> Vec<StitchParams> {
    let cross: StitchParams = serde_json::from_value(serde_json::json!({ "type": "fill", "method": "cross", "angle": 0, "center": [0.5, 0.5], "rowSpacing": 0.25, "maxStitchLength": 4, "underlay": false, "travelLength": 2.5, "crossSize": 3, "crossCoverage": 0.5, "crossKind": "cross" })).unwrap();
    let under: StitchParams = serde_json::from_value(serde_json::json!({ "type": "fill", "underlay": true, "underlayAuto": false })).unwrap();
    let bare: StitchParams = serde_json::from_value(serde_json::json!({ "type": "fill", "underlay": false, "underlayAuto": false })).unwrap();
    vec![cross, under, bare]
}

#[test]
fn the_travel_of_an_object_is_the_travel_the_plan_lays_in_it() {
    let square = SubPath::polyline(&[pt(10.0, 20.0), pt(40.0, 20.0), pt(40.0, 50.0), pt(10.0, 50.0)], true);
    let mut seen = 0;
    for st in fills() {
        // the line before ends at `at`: the fill begins near it
        for at in [pt(5.0, 18.0), pt(45.0, 52.0), pt(25.0, 15.0), pt(8.3, 37.7)] {
            let line = obj("L", vec![SubPath::polyline(&[pt(at.x - 5.0, at.y - 3.0), at], false)], StitchParams::Running(RunningParams::default()));
            let f = obj("F", vec![square.clone()], st.clone());
            let d = doc(vec![line, f]);
            let plan = Engine::new().plan(&d);
            let s = &plan.stitches;
            let mut want: Vec<Vec<Point>> = Vec::new();
            let mut open = false;
            for i in 1..s.len() {
                let (a, b) = (&s[i - 1], &s[i]);
                if b.object == 1 && a.object == 1 && b.flags & flags::TRAVEL != 0 && b.flags & (flags::JUMP | flags::TRIM) == 0 {
                    if open {
                        want.last_mut().unwrap().push(pt(b.x, b.y));
                    } else {
                        want.push(vec![pt(a.x, a.y), pt(b.x, b.y)]);
                        open = true;
                    }
                } else {
                    open = false;
                }
            }
            let entry = s.iter().filter(|q| q.object == 0).next_back().map(|q| pt(q.x, q.y));
            let got = Engine::new().object_travel(&d, "F", entry).expect("the fill");
            let len = |l: &Vec<Point>| l.windows(2).map(|w| w[0].dist(w[1])).sum::<f64>();
            let total = |v: &Vec<Vec<Point>>| v.iter().map(len).sum::<f64>();
            assert!((total(&got) - total(&want)).abs() < 1e-3, "{at:?}: {:.3} mm vs the plan's {:.3} mm", total(&got), total(&want));
            for w in &want {
                assert!(got.iter().any(|g| g.first().unwrap().dist(w[0]) < 1e-3 && g.last().unwrap().dist(*w.last().unwrap()) < 1e-3), "{at:?}: the plan's {w:?} not in {got:?}");
            }
            seen += want.len();
        }
    }
    assert!(seen > 0, "some fill lays travel");
}
