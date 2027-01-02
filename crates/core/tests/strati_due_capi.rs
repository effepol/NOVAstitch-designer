//! NOVAstitch (module 0, contract rev 2166–2167, the human decision-maker): the layered 3D is always sewn
//! whole, from either head, the one the caller chooses (its S, else the engine's hint of where the
//! thread is). Its first and last point are those of the stitching generated (r reads them there).
//! The caller's S on a head: the piece begins there and goes under the column to where its core
//! begins (the entry hidden by the layers above). Back along the column already sewn to the exit:
//! the sparse satin on the final layer, as for the satins (rev 2117/2120/2123); any other stretch
//! (`span` not sparse) is not read: the piece is always whole. S in the middle as before.

use filum_core::geom::{pt, Point};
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

fn params(width: f64, layers: u32) -> Layered3dParams {
    Layered3dParams { satin: SatinParams { width, ..Default::default() }, layers, ..Default::default() }
}

/// A layered 3D along y = 0 from x = 0 to x = 40 (a centre line and a width).
fn piece(p: Layered3dParams) -> Object {
    obj("l", vec![line(&[(0.0, 0.0), (40.0, 0.0)])], StitchParams::Layered3d(p))
}

fn sewn(o: &Object) -> Vec<(Point, u8)> {
    stitches::generate(o, &Fabric::Cotton.profile()).into_iter().flatten().collect()
}

fn sewn_near(o: &Object, near: Point) -> Vec<(Point, u8)> {
    stitches::generate_with(o, &Fabric::Cotton.profile(), Some(near)).into_iter().flatten().collect()
}

fn with_start(o: &Object, s: (f64, f64)) -> Object {
    let mut v = o.clone();
    v.start = Some([s.0, s.1]);
    v
}

/// Every set of layers: 2, 3, 4 inner layers, and a column where the widest inner layer only is
/// left (the others too narrow: the way the final layer goes changes).
fn cases() -> Vec<Layered3dParams> {
    let mut v: Vec<Layered3dParams> = (2..=4).map(|n| params(8.0, n)).collect();
    v.push(Layered3dParams { shrink_per_layer: 1.5, ..params(2.4, 2) });
    v
}

#[test]
fn from_either_head_the_one_the_caller_chooses() {
    for p in cases() {
        let o = piece(p.clone());
        for (head, far) in [(0.0_f64, 40.0_f64), (40.0, 0.0)] {
            // the engine's hint: the piece begins at the head nearest it
            let run = sewn_near(&o, pt(head - 5.0 * (far - head).signum(), 3.0));
            assert!((run[0].0.x - head).abs() < 3.0, "{} layers, from x {head}: begins at {:?}", p.layers, run[0].0);
            // the caller's S on the head: the piece begins there exactly
            let run = sewn(&with_start(&o, (head, 0.0)));
            assert!(run[0].0.dist(pt(head, 0.0)) < 1e-9, "{} layers, S at x {head}: {:?}", p.layers, run[0].0);
            // the whole piece: as many layers and stitches as from the other head, give or take the entry
            let other = sewn(&with_start(&o, (far, 0.0)));
            assert!(run.len().abs_diff(other.len()) < 40, "{} != {}", run.len(), other.len());
        }
        // from the two heads, two different stitchings
        assert_ne!(sewn(&with_start(&o, (0.0, 0.0))), sewn(&with_start(&o, (40.0, 0.0))));
    }
}

#[test]
fn without_start_or_hint_as_before() {
    for p in cases() {
        let o = piece(p.clone());
        let before = stitches::layered3d::layered3d(&o.paths, &p, &Fabric::Cotton.profile());
        assert_eq!(stitches::generate(&o, &Fabric::Cotton.profile()), before);
    }
}

#[test]
fn the_first_and_the_last_point_are_those_of_the_stitching_the_last_on_a_head() {
    for p in cases() {
        let o = piece(p.clone());
        for head in [0.0, 40.0] {
            let runs = stitches::generate(&with_start(&o, (head, 0.0)), &Fabric::Cotton.profile());
            let last = runs.iter().rev().find_map(|r| r.last()).unwrap().0;
            // the final layer, the whole column, ends on one of its heads
            assert!(last.x < 1.0 || last.x > 39.0, "{} layers from x {head}: ends at {last:?}", p.layers);
            // the plan sews the same first and last needle point
            let mut d = Document::default();
            d.threads = vec![Thread { id: "a".into(), name: "a".into(), color: "#123456".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
            d.objects = vec![with_start(&o, (head, 0.0))];
            let plan = Engine::new().plan(&d);
            let needle: Vec<&Stitch> = plan.stitches.iter().filter(|s| s.object == 0 && s.flags & (flags::COMMANDS | flags::TIE | flags::JUMP) == 0).collect();
            assert!(needle[0].pos().dist(pt(head, 0.0)) < 1e-6, "{:?}", needle[0].pos());
            assert!(needle.last().unwrap().pos().dist(last) < 1e-6, "{:?} != {last:?}", needle.last().unwrap().pos());
        }
    }
}

#[test]
fn the_entry_from_the_head_is_hidden_under_the_layers() {
    for p in cases() {
        let o = piece(p.clone());
        let plain = sewn_near(&o, pt(-5.0, 0.0));
        let run = sewn(&with_start(&o, (0.0, 0.0)));
        // S, then straight stitches under the column to where the piece begins without it
        let k = run.iter().position(|q| q.0.dist(plain[0].0) < 1e-9).expect("the piece's own first point");
        assert!(k >= 1, "{:?} {:?}", run[0], plain[0]);
        assert!(run[..k].iter().all(|q| q.1 & flags::TRAVEL != 0), "{:?}", &run[..k]);
        // inside the narrowest layer sewn: covered by all the others
        let (layers, _) = stitches::layered3d::layers(&o.paths, &p, &Fabric::Cotton.profile());
        let core = layers[0].iter().filter(|q| q.1 & flags::UNDERLAY == 0).map(|q| q.0.y.abs()).fold(0.0, f64::max);
        assert!(run[..k].iter().all(|q| q.0.y.abs() <= core + 1e-9 && q.0.x >= -1e-9), "core {core}: {:?}", &run[..k]);
        // then the piece as from that head
        assert_eq!(&run[k..], &plain[..]);
    }
}

#[test]
fn s_off_the_column_is_only_where_to_begin() {
    let o = piece(params(8.0, 2));
    let run = sewn(&with_start(&o, (-10.0, 12.0)));
    assert_eq!(run, sewn_near(&o, pt(-10.0, 12.0)), "no way from a point outside the column");
}

#[test]
fn s_in_the_middle_as_before() {
    let p = params(8.0, 3);
    let o = with_start(&piece(p.clone()), (20.0, 0.0));
    let f = Fabric::Cotton.profile();
    let want = stitches::satin::layered_with_ends(&o.paths, &p, &f, Some(pt(20.0, 0.0)), None).unwrap();
    assert_eq!(stitches::generate(&o, &f), want);
}

fn sparse(o: &Object, from: [f64; 2], to: [f64; 2]) -> Object {
    let mut v = o.clone();
    v.id = format!("{}-rz1", o.id);
    v.span = Some(Span { from, to, underlay: SpanUnderlay::None, sparse: true, from_pairs: 0, to_pairs: 0, from_at: None, to_at: None, covered: None });
    v
}

#[test]
fn back_to_the_exit_the_sparse_satin_on_the_final_layer() {
    for p in cases() {
        let o = piece(p.clone());
        let run = sewn(&sparse(&o, [40.0, 0.0], [15.0, 0.0]));
        assert!(run.len() > 10);
        // the satin's own sparse passage on the column of the final layer (the whole column)
        let column = obj("c", o.paths.clone(), StitchParams::Satin(p.satin.clone()));
        assert_eq!(run, sewn(&sparse(&column, [40.0, 0.0], [15.0, 0.0])));
        // rail to rail of the final layer, every stitch a travel, off the heads, ending at the exit
        let half = p.satin.width / 2.0;
        assert!(run.iter().all(|q| q.1 & flags::TRAVEL != 0 && q.0.y.abs() <= half + 1e-6 && q.0.x > 0.45 - 1e-6 && q.0.x < 40.0 - 0.45 + 1e-6));
        assert!((run.last().unwrap().0.x - 15.0).abs() < 1.0, "{:?}", run.last());
    }
}

#[test]
fn a_stretch_that_is_not_sparse_is_not_read_the_piece_is_whole() {
    let o = piece(params(8.0, 3));
    for u in [SpanUnderlay::None, SpanUnderlay::Own, SpanUnderlay::Column] {
        let mut v = o.clone();
        v.span = Some(Span { from: [10.0, 0.0], to: [30.0, 0.0], underlay: u, sparse: false, from_pairs: 0, to_pairs: 0, from_at: None, to_at: None, covered: None });
        assert_eq!(sewn(&v), sewn(&o));
        let v = with_start(&v, (40.0, 0.0));
        assert_eq!(sewn(&v), sewn(&with_start(&o, (40.0, 0.0))));
    }
}

#[test]
fn after_the_sparse_copy_a_join_is_no_join() {
    // contract rev 2117/2123: the copy ends on its own last point; the way on is the plan's
    let o = piece(params(8.0, 2));
    let far = obj("n", vec![line(&[(0.0, 30.0), (40.0, 30.0)])], StitchParams::Running(RunningParams::default()));
    for link in [Some(ObjectLink::Join), None] {
        let mut copy = sparse(&o, [40.0, 0.0], [20.0, 0.0]);
        copy.link = link;
        let mut d = Document::default();
        d.threads = vec![Thread { id: "a".into(), name: "a".into(), color: "#123456".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
        d.objects = vec![with_start(&o, (0.0, 0.0)), copy, far.clone()];
        let plan = Engine::new().plan(&d);
        let last = plan.stitches.iter().rposition(|s| s.object == 1).unwrap();
        assert!((plan.stitches[last].x - 20.0).abs() < 1.0, "the copy ends at the exit: {:?}", plan.stitches[last].pos());
        let c = plan.links.iter().find(|c| c.from == 1 && c.to == 2).unwrap();
        assert_ne!(c.kind, ConnectionKind::Sew, "{c:?}");
    }
}

/// NOVAstitch (module 0, Architect after PR B, 16/12): in the design the engine's hint reaches the
/// layered 3D too (`starts_near`): after a line ending near its far head, the piece begins there;
/// the caller's S still wins; with nothing before it, as before.
#[test]
fn in_the_design_it_begins_at_the_head_nearest_the_thread() {
    let design = |objects: Vec<Object>| -> Document {
        let mut d: Document = serde_json::from_value(serde_json::json!({
            "name": "d", "threads": [{ "id": "a", "name": "a", "color": "#000000" }], "objects": []
        }))
        .unwrap();
        d.objects = objects;
        d
    };
    let first = |d: &Document| {
        let plan = Engine::new().plan(d);
        let s = plan.stitches.iter().find(|s| s.object as usize == d.objects.len() - 1 && s.is_stitch()).unwrap();
        pt(s.x, s.y)
    };
    let before = obj("r", vec![line(&[(80.0, 30.0), (43.0, 3.0)])], StitchParams::Running(RunningParams::default()));
    for p in cases() {
        let o = piece(p.clone());
        // the line before ends 3 mm from the far head: the piece begins there
        let a = first(&design(vec![before.clone(), o.clone()]));
        assert!(a.x > 35.0, "{p:?}: begins at the head nearest the thread: {a:?}");
        // the user's S on the other head wins
        let b = first(&design(vec![before.clone(), with_start(&o, (0.0, 0.0))]));
        assert!(b.x < 5.0, "{p:?}: begins at S: {b:?}");
        // nothing before: as before, from the first head of the path
        let c = first(&design(vec![o.clone()]));
        assert!(c.x < 5.0, "{p:?}: as before: {c:?}");
    }
}
