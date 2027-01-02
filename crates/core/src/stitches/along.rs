//! NOVAstitch (module 0, contract rev 2185–2186, 2194, the human decision-maker): a passage that runs under
//! a line of straight stitch (`Object::along`), sewn in the line's own holes from A to B, so that
//! under the line it is really hidden: no stitch of its own beside the line's (case 20 of module r,
//! a vertex the running stitch would cut across, #403).
//!
//! The holes are the line's needle points as the line is sewn in the same plan. The link is
//! ignored, and the passage sewn as a running stitch on its own path, when the line is not there,
//! is not a plain running stitch (zigzag, stem, motif, ripple, cutwork), A or B lies more than
//! `NEAR` from it, A and B are on different sub-paths of it, or the passage itself is not a plain
//! running stitch.

use super::Run;
use crate::geom::Point;
use crate::model::{Along, Object, RunningParams, StitchParams};

/// How far A and B may lie from the line (mm; provisional, contract rev 2186).
pub const NEAR: f64 = 0.5;

/// Two holes closer than this are the same hole (mm).
const SAME: f64 = 1e-6;

/// A running stitch the link can use: no zigzag, stem, motif, ripple, and not a cutwork line.
fn plain(p: &RunningParams) -> bool {
    p.zigzag.is_none() && p.stem.is_none() && p.motif.is_none() && p.ripple.is_none() && p.cutwork_needle == 0
}

/// The passage's link, when the passage is a plain running stitch and has one.
pub fn link_of(obj: &Object) -> Option<&Along> {
    match &obj.stitch {
        StitchParams::Running(p) if plain(p) => obj.along.as_ref(),
        _ => None,
    }
}

/// The line the link names, when it is a plain running stitch (`None`: the link is ignored).
pub fn line_of<'a>(doc_objects: &'a [Object], link: &Along) -> Option<(usize, &'a Object)> {
    let (i, line) = doc_objects.iter().enumerate().find(|(_, o)| o.id == link.line)?;
    match &line.stitch {
        StitchParams::Running(p) if plain(p) => Some((i, line)),
        _ => None,
    }
}

/// The holes of one run of the line, each once, in sewing order, on its first pass: the top
/// stitches only (not the way under it from a start in the middle), a triple (bean) stitch's
/// back-and-forth taken out, and a line sewn there and back (repeats) cut at its first turn.
pub fn holes_of(run: &Run) -> Vec<Point> {
    let mut pts: Vec<Point> = Vec::new();
    for &(q, f) in run {
        if f == 0 && pts.last().is_none_or(|l| l.dist(q) > SAME) {
            pts.push(q);
        }
    }
    // the bean stitch: a → b → a → b is the stitch a → b sewn three times
    let mut out: Vec<Point> = Vec::new();
    let mut i = 0;
    while i < pts.len() {
        let n = out.len();
        if n >= 2 && i + 1 < pts.len() && pts[i].dist(out[n - 2]) <= SAME && pts[i + 1].dist(out[n - 1]) <= SAME {
            i += 2;
            continue;
        }
        out.push(pts[i]);
        i += 1;
    }
    // there and back: up to the first turn
    if let Some(k) = (2..out.len()).find(|&k| out[k].dist(out[k - 2]) <= SAME) {
        out.truncate(k);
    }
    out
}

/// The distance from `p` to the polyline `pts`, and the index of the hole nearest `p` along it.
fn nearest(pts: &[Point], p: Point) -> (f64, usize) {
    let mut d = f64::INFINITY;
    for w in pts.windows(2) {
        let ab = w[1] - w[0];
        let l2 = ab.dot(ab);
        let t = if l2 < 1e-18 { 0.0 } else { ((p - w[0]).dot(ab) / l2).clamp(0.0, 1.0) };
        d = d.min((w[0] + ab * t).dist(p));
    }
    if pts.len() == 1 {
        d = pts[0].dist(p);
    }
    let k = (0..pts.len()).min_by(|&a, &b| pts[a].dist(p).partial_cmp(&pts[b].dist(p)).unwrap()).unwrap_or(0);
    (d, k)
}

/// The passage's stitches in the line's holes from A to B, from the line's runs as sewn; `None`
/// when the link is to be ignored (A or B too far, on different sub-paths, A and B the same hole).
pub fn along_holes(link: &Along, line_runs: &[Run]) -> Option<Run> {
    let (a, b) = (Point::from_arr(link.from), Point::from_arr(link.to));
    let runs: Vec<Vec<Point>> = line_runs.iter().map(holes_of).filter(|h| !h.is_empty()).collect();
    let best = |p: Point| runs.iter().enumerate().map(|(r, h)| (r, nearest(h, p))).min_by(|x, y| x.1 .0.partial_cmp(&y.1 .0).unwrap());
    let (ra, (da, ia)) = best(a)?;
    let (rb, (db, ib)) = best(b)?;
    if da > NEAR || db > NEAR || ra != rb || ia == ib {
        return None;
    }
    let h = &runs[ra];
    let n = h.len();
    let closed = n > 2 && h[0].dist(h[n - 1]) <= SAME;
    // NOVAstitch (module 0, board B92): a line that passes there more than once has the same hole at several
    // places: the two with the shortest way between them (a ring goes the way `backward` says)
    let (ia, ib) = if closed {
        (ia, ib)
    } else {
        let same = |k: usize| (0..n).filter(move |&j| h[j].dist(h[k]) <= SAME);
        same(ia).flat_map(|a| same(ib).map(move |b| (a, b))).min_by_key(|&(a, b)| a.abs_diff(b)).unwrap_or((ia, ib))
    };
    let idx: Vec<usize> = if closed {
        // a ring: its first and last hole are one; round the ring, the way `backward` says
        let m = n - 1;
        let (ia, ib) = (ia % m, ib % m);
        if ia == ib {
            return None;
        }
        let steps = if link.backward { (ia + m - ib) % m } else { (ib + m - ia) % m };
        (0..=steps).map(|s| if link.backward { (ia + m - s) % m } else { (ia + s) % m }).collect()
    } else if ia < ib {
        (ia..=ib).collect()
    } else {
        (ib..=ia).rev().collect()
    };
    Some(idx.into_iter().map(|k| (h[k], 0u8)).collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::assemble::Engine;
    use crate::geom::pt;
    use crate::model::*;
    use crate::plan::flags;

    fn obj(id: &str, pts: &[Point], closed: bool, stitch: StitchParams) -> Object {
        let mut o: Object = serde_json::from_value(serde_json::json!({ "id": id, "thread": "t", "paths": [] })).unwrap();
        o.paths = vec![SubPath::polyline(pts, closed)];
        o.stitch = stitch;
        o
    }
    fn running() -> StitchParams {
        StitchParams::Running(RunningParams::default())
    }
    fn doc(objects: Vec<Object>) -> Document {
        let t = Thread { id: "t".into(), name: "t".into(), color: "#000000".into(), brand: "".into(), code: "".into(), weight: None, yarn: None };
        Document { threads: vec![t], objects, ..Default::default() }
    }
    /// The line of #403: a vertex turning by 40° that the running stitch cuts across (0.18 mm).
    fn line_403() -> Vec<Point> {
        let a = 40f64.to_radians();
        vec![pt(0.0, 0.0), pt(10.0, 0.0), pt(10.0 + 0.6 * a.cos(), 0.6 * a.sin()), pt(10.0 + 0.6 * a.cos() + 10.0, 0.6 * a.sin())]
    }
    fn link(line: &str, from: Point, to: Point, backward: bool) -> Option<Along> {
        Some(Along { line: line.into(), from: [from.x, from.y], to: [to.x, to.y], backward })
    }
    /// The needle points of object `k` in the plan (without locks and commands).
    fn needle(plan: &crate::plan::StitchPlan, k: u32) -> Vec<Point> {
        plan.stitches.iter().filter(|s| s.object == k && s.flags & (flags::TIE | flags::COMMANDS | flags::JUMP) == 0).map(|s| s.pos()).collect()
    }
    fn has(holes: &[Point], q: Point) -> bool {
        holes.iter().any(|h| h.dist(q) < 1e-6)
    }

    // NOVAstitch (module 0, board B92): a line that passes twice over a stretch: the passage goes between the
    // two nearest of the passages (it took the first hole at each place: 30 mm instead of 10)
    #[test]
    fn a_passage_along_a_line_sewn_twice_somewhere_takes_the_short_way() {
        let l = [pt(100.0, 100.0), pt(90.0, 100.0), pt(90.0, 110.0), pt(100.0, 110.0), pt(100.0, 100.0), pt(90.0, 100.0)];
        let line = obj("l", &l, false, running());
        for (from, to) in [(pt(100.0, 110.0), pt(100.0, 100.0)), (pt(100.0, 100.0), pt(100.0, 110.0))] {
            let mut p = obj("p", &[from, to], false, running());
            p.along = link("l", from, to, false);
            let plan = Engine::new().plan(&doc(vec![line.clone(), p]));
            let h = needle(&plan, 1);
            let len: f64 = h.windows(2).map(|w| w[0].dist(w[1])).sum();
            assert!((len - 10.0).abs() < 0.6, "{from:?} → {to:?}: {len:.1} mm");
        }
    }

    #[test]
    fn a_passage_after_its_line_is_sewn_in_the_lines_holes_both_ways() {
        let l = line_403();
        let line = obj("l", &l, false, running());
        for (from, to) in [(pt(1.0, 0.0), pt(19.0, 0.3)), (pt(19.0, 0.3), pt(1.0, 0.0))] {
            let mut p = obj("p", &[from, to], false, running());
            p.along = link("l", from, to, false);
            let d = doc(vec![line.clone(), p]);
            let plan = Engine::new().plan(&d);
            let (lh, ph) = (needle(&plan, 0), needle(&plan, 1));
            assert!(ph.len() >= 3 && ph.iter().all(|q| has(&lh, *q)), "every stitch of the passage in a hole of the line: {ph:?}");
            // the vertex the running stitch would cut across: the line has a hole there, so the passage too
            let v = l[1];
            let near_v = lh.iter().copied().min_by(|a, b| a.dist(v).partial_cmp(&b.dist(v)).unwrap()).unwrap();
            assert!(has(&ph, near_v), "the line's hole at the 40° vertex is in the passage");
            // from A's hole to B's hole, in order along the line
            let pos = |q: Point| lh.iter().position(|h| h.dist(q) < 1e-6).unwrap();
            let idx: Vec<usize> = ph.iter().map(|q| pos(*q)).collect();
            let forward = from.x < to.x;
            assert!(idx.windows(2).all(|w| if forward { w[1] == w[0] + 1 } else { w[1] + 1 == w[0] }), "hole by hole: {idx:?}");
            // the line itself as without the passage
            let alone = Engine::new().plan(&doc(vec![line.clone()]));
            assert_eq!(needle(&alone, 0), lh);
        }
    }

    #[test]
    fn a_passage_before_its_line_is_sewn_in_the_holes_of_the_line_sewn_after_it() {
        let l = line_403();
        let (from, to) = (pt(18.0, 0.3), pt(2.0, 0.0));
        let mut p = obj("p", &[from, to], false, running());
        p.along = link("l", from, to, false);
        let d = doc(vec![p.clone(), obj("l", &l, false, running())]);
        let plan = Engine::new().plan(&d);
        let (ph, lh) = (needle(&plan, 0), needle(&plan, 1));
        assert!(ph.len() >= 3 && ph.iter().all(|q| has(&lh, *q)), "{ph:?}");
        // the line is sewn as with the passage on its own path before it (the hint it starts from)
        let mut own = p.clone();
        own.along = None;
        let without = Engine::new().plan(&doc(vec![own, obj("l", &l, false, running())]));
        assert_eq!(needle(&without, 1), lh);
    }

    #[test]
    fn the_line_changed_its_new_holes_also_with_the_same_engine() {
        let mut e = Engine::new();
        let (from, to) = (pt(1.0, 0.0), pt(19.0, 0.3));
        let mut p = obj("p", &[from, to], false, running());
        p.along = link("l", from, to, false);
        for len in [2.5, 1.5] {
            let line = obj("l", &line_403(), false, StitchParams::Running(RunningParams { length: len, ..Default::default() }));
            let plan = e.plan(&doc(vec![line, p.clone()]));
            let (lh, ph) = (needle(&plan, 0), needle(&plan, 1));
            assert!(ph.iter().all(|q| has(&lh, *q)), "length {len}: the holes of the line as it is now");
        }
    }

    #[test]
    fn a_closed_line_either_way_round() {
        let sq = [pt(0.0, 0.0), pt(20.0, 0.0), pt(20.0, 20.0), pt(0.0, 20.0)];
        let line = obj("l", &sq, true, running());
        let (from, to) = (pt(10.0, 0.0), pt(0.0, 10.0));
        let plan_of = |backward: bool| {
            let mut p = obj("p", &[from, to], false, running());
            p.along = link("l", from, to, backward);
            let plan = Engine::new().plan(&doc(vec![line.clone(), p]));
            (needle(&plan, 0), needle(&plan, 1))
        };
        let (lh, fwd) = plan_of(false);
        let (_, back) = plan_of(true);
        assert!(fwd.iter().chain(back.iter()).all(|q| has(&lh, *q)));
        assert!(fwd[0].dist(back[0]) < 1e-6 && fwd.last().unwrap().dist(*back.last().unwrap()) < 1e-6, "both from A's hole to B's");
        // one way round goes by (20, 20), the other not: three sides against one
        assert!((fwd.len() as f64 - back.len() as f64).abs() > 10.0, "{} and {} holes", fwd.len(), back.len());
        assert!(has(&fwd, pt(20.0, 20.0)) != has(&back, pt(20.0, 20.0)));
    }

    #[test]
    fn a_triple_line_and_a_line_there_and_back_give_each_hole_once() {
        let (from, to) = (pt(1.0, 0.0), pt(19.0, 0.3));
        for rp in [RunningParams { bean_repeats: 2, ..Default::default() }, RunningParams { repeats: 2, ..Default::default() }, RunningParams { repeats: 3, bean_repeats: 2, ..Default::default() }] {
            let mut p = obj("p", &[from, to], false, running());
            p.along = link("l", from, to, false);
            // the passage's own stitches (in the plan, its first one is left out when the line,
            // sewn there and back, ends in that very hole: the needle is there already)
            let runs = |line: Object| Engine::new().object_runs(&doc(vec![line, p.clone()]), 1);
            let ph: Vec<Point> = runs(obj("l", &line_403(), false, StitchParams::Running(rp.clone()))).iter().flatten().map(|q| q.0).collect();
            let plain: Vec<Point> = runs(obj("l", &line_403(), false, running())).iter().flatten().map(|q| q.0).collect();
            assert_eq!(ph, plain, "{rp:?}: the holes of one pass, each once");
            assert!(ph.len() >= 3 && ph.windows(2).all(|w| w[0].dist(w[1]) > 1e-6));
            let plan = Engine::new().plan(&doc(vec![obj("l", &line_403(), false, StitchParams::Running(rp.clone())), p.clone()]));
            let (lh, pn) = (needle(&plan, 0), needle(&plan, 1));
            assert!(pn.len() >= 3 && pn.iter().all(|q| has(&lh, *q)), "{rp:?}: in the plan too, in the line's holes");
        }
    }

    #[test]
    fn the_link_is_ignored_where_it_cannot_hold() {
        let l = line_403();
        let (from, to) = (pt(1.0, 0.0), pt(19.0, 0.3));
        let own = |stitch: StitchParams, along: Option<Along>| {
            let mut p = obj("p", &[from, to], false, stitch);
            p.along = along;
            p
        };
        let zig = StitchParams::Running(RunningParams { zigzag: Some(ZigzagParams::default()), ..Default::default() });
        let cases: Vec<(&str, Object, Object)> = vec![
            ("no line", obj("l", &l, false, running()), own(running(), link("x", from, to, false))),
            ("a zigzag line", obj("l", &l, false, zig.clone()), own(running(), link("l", from, to, false))),
            ("a satin, not a line", obj("l", &l, false, StitchParams::Satin(SatinParams::default())), own(running(), link("l", from, to, false))),
            ("A too far", obj("l", &l, false, running()), own(running(), link("l", pt(1.0, 0.8), to, false))),
            ("the passage a zigzag", obj("l", &l, false, running()), own(zig.clone(), link("l", from, to, false))),
            ("A and B on one hole", obj("l", &l, false, running()), own(running(), link("l", from, pt(1.1, 0.0), false))),
        ];
        for (what, line, p) in cases {
            let with = Engine::new().plan(&doc(vec![line.clone(), p.clone()]));
            let mut q = p.clone();
            q.along = None;
            let without = Engine::new().plan(&doc(vec![line, q]));
            assert_eq!(with.stitches, without.stitches, "{what}: sewn on its own path");
        }
        // sub-paths: A on one, B on the other
        let mut two = obj("l", &[pt(0.0, 0.0), pt(10.0, 0.0)], false, running());
        two.paths.push(SubPath::polyline(&[pt(0.0, 5.0), pt(10.0, 5.0)], false));
        let p = own(running(), link("l", pt(1.0, 0.0), pt(9.0, 5.0), false));
        let with = Engine::new().plan(&doc(vec![two.clone(), p.clone()]));
        let mut q = p;
        q.along = None;
        assert_eq!(with.stitches, Engine::new().plan(&doc(vec![two, q])).stitches, "different sub-paths: sewn on its own path");
    }

    #[test]
    fn object_runs_of_a_passage_are_the_lines_holes() {
        let (from, to) = (pt(1.0, 0.0), pt(19.0, 0.3));
        let mut p = obj("p", &[from, to], false, running());
        p.along = link("l", from, to, false);
        let d = doc(vec![obj("l", &line_403(), false, running()), p]);
        let mut e = Engine::new();
        let lh: Vec<Point> = e.object_runs(&d, 0).iter().flat_map(|r| holes_of(r)).collect();
        let ph: Vec<Point> = e.object_runs(&d, 1).iter().flatten().map(|q| q.0).collect();
        assert!(ph.len() >= 3 && ph.iter().all(|q| has(&lh, *q)));
    }
}
