//! NOVAstitch (module 0, B11 cause 3b, with r): `visit_ends` / `visit_end` (wasm `visitStarts`) answer for a
//! sparse copy too: its first and last points as the plan sews them, not turned (`canTurn` false). r's judge
//! aimed the passage before 01's rz1 at its `span.from`, on the rail; on that narrow column the copy begins
//! on the centre, in from the head: the passage crossed the column for nothing. Before, `null`.

use filum_core::geom::pt;
use filum_core::*;

fn copy(width: f64, from: [f64; 2], to: [f64; 2]) -> Document {
    let json = serde_json::json!({ "id": "rz", "name": "rz", "thread": "a", "paths": [], "span": { "from": from, "to": to, "sparse": true } });
    let mut o: Object = serde_json::from_value(json).unwrap();
    let h = width / 2.0;
    o.paths = vec![SubPath::polyline(&[pt(0.0, -h), pt(20.0, -h)], false), SubPath::polyline(&[pt(0.0, h), pt(20.0, h)], false)];
    o.stitch = StitchParams::Satin(SatinParams::default());
    let mut d = Document::default();
    d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
    d.objects = vec![o];
    d
}

#[test]
fn a_sparse_copy_starts_and_ends_where_the_plan_sews_it() {
    // a column as 01's rz1 (narrow: on the centre, a row across) and a wide one (a zigzag); from on a rail
    for (width, from, to) in [(0.9, [0.3, 0.45], [12.0, 0.0]), (4.0, [0.3, 2.0], [12.0, -2.0]), (4.0, [18.0, -2.0], [5.0, 0.0])] {
        let d = copy(width, from, to);
        let plan = Engine::new().plan(&d);
        let own: Vec<_> = plan.stitches.iter().filter(|s| s.object == 0 && s.is_stitch() && !s.is(flags::TIE)).map(|s| s.pos()).collect();
        let (first, last) = (own[0], *own.last().unwrap());
        let e = assemble::visit_ends(&d, "rz").expect("a sparse copy has ends");
        assert!(e.as_is.dist(first) < 1e-9 && e.turned.dist(first) < 1e-9 && !e.can_turn, "{width}: {e:?}, the plan begins at {first:?}");
        assert!(e.last_as_is.is_some_and(|q| q.dist(last) < 1e-9) && e.last_turned.is_some_and(|q| q.dist(last) < 1e-9), "{width}: {e:?}, the plan ends at {last:?}");
        for (entry, exit) in [(None, None), (Some(pt(-3.0, 0.0)), Some(pt(25.0, 0.0)))] {
            assert!(assemble::visit_end(&d, "rz", entry, exit).is_some_and(|q| q.dist(last) < 1e-9), "{width}: end");
        }
    }
}
