//! NOVAstitch (module 0, B11 cause 3c, with r; B28, B29): `Engine::visit_shape` (wasm `visitShape`) is the
//! cover of a visit as the plan lays it: the column's copy with that span, sewn for the thread arriving at
//! `entry` and leaving for `exit`, without underlay, travel, ties and commands. r's judge read the cover of
//! the whole column as drawn; the metro reads the visits of the final plan, which at the corners sew
//! outside it (serie-patch-22-mono-01, v29: 1.08 mm the judge did not see).

use filum_core::geom::{pt, Point};
use filum_core::*;

fn column() -> Object {
    let json = serde_json::json!({ "id": "c", "name": "c", "thread": "a", "paths": [] });
    let mut o: Object = serde_json::from_value(json).unwrap();
    // an L: a corner, where a visit's rows turn
    o.paths = vec![SubPath::polyline(&[pt(0.0, -2.0), pt(22.0, -2.0), pt(22.0, 20.0)], false), SubPath::polyline(&[pt(0.0, 2.0), pt(18.0, 2.0), pt(18.0, 20.0)], false)];
    o.stitch = StitchParams::Satin(SatinParams::default());
    o
}

fn visit(id: &str, from: Point, to: Point, under: SpanUnderlay) -> Object {
    let mut v = column();
    v.id = id.into();
    v.span = Some(Span { from: [from.x, from.y], to: [to.x, to.y], underlay: under, sparse: false, from_pairs: 0, to_pairs: 0, from_at: None, to_at: None, covered: None });
    v.visit_of = Some("c".into());
    v
}

fn line(id: &str, a: Point, b: Point) -> Object {
    let json = serde_json::json!({ "id": id, "name": id, "thread": "a", "paths": [] });
    let mut o: Object = serde_json::from_value(json).unwrap();
    o.paths = vec![SubPath::polyline(&[a, b], false)];
    o.stitch = StitchParams::Running(RunningParams::default());
    o.link = Some(ObjectLink::Join);
    o
}

#[test]
fn the_shape_of_a_visit_is_the_cover_the_plan_lays() {
    let skip = flags::UNDERLAY | flags::TRAVEL | flags::TIE | flags::COMMANDS;
    for (from, to, first) in [(pt(0.0, 0.0), pt(20.0, 10.0), true), (pt(20.0, 18.0), pt(5.0, 0.0), false), (pt(3.0, 0.0), pt(20.0, 19.0), false)] {
        for arrive in [None, Some(pt(from.x - 1.0, from.y + 3.0))] {
            // the visit is joined to a line before it (its entry) and one after it (its exit)
            let mut v = visit("v", from, to, if first { SpanUnderlay::Column } else { SpanUnderlay::None });
            v.link = Some(ObjectLink::Join);
            let mut objects = vec![column()];
            objects[0].visible = false;
            if let Some(a) = arrive {
                objects.push(line("in", a - pt(4.0, 0.0), a));
            }
            objects.push(v);
            objects.push(line("out", to + pt(2.0, 2.0), to + pt(6.0, 2.0)));
            let mut d = Document::default();
            d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
            d.objects = objects;
            let k = d.objects.iter().position(|o| o.id == "v").unwrap() as u32;
            let plan = Engine::new().plan(&d);
            let s = &plan.stitches;
            let i0 = s.iter().position(|q| q.object == k).unwrap();
            let entry = (i0 > 0 && s[i0 - 1].object != k && s[i0 - 1].flags & flags::COMMANDS == 0).then(|| s[i0 - 1].pos());
            let i1 = s.iter().rposition(|q| q.object == k).unwrap();
            let exit = s.get(i1 + 1).filter(|q| q.object != k && q.flags & flags::COMMANDS == 0).map(|q| q.pos());
            let want: Vec<Point> = s.iter().filter(|q| q.object == k && q.flags & skip == 0).map(|q| q.pos()).collect();
            let got = Engine::new().visit_shape(&d, "c", from, to, entry, exit, first).expect("a satin visit");
            // the plan's points of the visit are its cover and its connections: the needle down on `from`
            // after a jump, and the join's stitches towards the exit (the metro's joinPt / joinEnd)
            let a = usize::from(want.first().is_some_and(|w| w.dist(from) < 1e-6) && got.first().is_some_and(|g| g.dist(from) > 1e-6));
            assert!(want.len() >= a + got.len(), "{from:?}→{to:?}: {} cover points, the plan has {}", got.len(), want.len());
            for (g, w) in got.iter().zip(&want[a..]) {
                assert!(g.dist(*w) < 1e-3, "{from:?}→{to:?}: {g:?} vs the plan's {w:?}");
            }
            let last = *got.last().unwrap();
            for w in &want[a + got.len()..] {
                let e = exit.expect("join stitches only towards an exit");
                let on = (e - last).length() > 0.0 && ((*w - last).x * (e - last).y - (*w - last).y * (e - last).x).abs() / (e - last).length() < 1e-6;
                assert!(on, "{from:?}→{to:?}: the plan's {w:?} is neither cover nor the join towards {e:?}");
            }
        }
    }
}

#[test]
fn no_shape_for_what_is_not_a_satin_column() {
    let mut d = Document::default();
    d.objects = vec![line("l", pt(0.0, 0.0), pt(10.0, 0.0))];
    assert!(Engine::new().visit_shape(&d, "l", pt(0.0, 0.0), pt(10.0, 0.0), None, None, false).is_none());
    assert!(Engine::new().visit_shape(&d, "nobody", pt(0.0, 0.0), pt(10.0, 0.0), None, None, false).is_none());
}
