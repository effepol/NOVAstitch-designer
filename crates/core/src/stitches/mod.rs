//! Stitch generators. Each produces one or more *runs*: continuous sequences
//! of needle penetrations (with informational flags). Runs are joined into a
//! machine plan by [`crate::assemble`].

pub mod along;
pub mod applique;
pub mod decor;
pub mod fields;
pub mod travel;
pub mod underlay;
pub mod fill;
pub mod foam;
pub mod gradient;
pub mod inkfills;
pub mod layered3d;
pub mod meander_tiles;
pub mod ripple;
pub mod running;
pub mod satin;
pub mod tartan;

use crate::geom::Point;
use crate::model::{FabricProfile, Object, StitchParams};

pub type Run = Vec<(Point, u8)>;

/// NOVAstitch («b parte 3»): a closed path with the start the user set. It begins at the
/// point of the path nearest S (a new node when it falls on a side), goes the whole way
/// round, and with E continues over what it has sewn, the shorter way, to the point
/// nearest E.
fn loop_from(pts: &[Point], s: Point, e: Option<Point>) -> Vec<Point> {
    let mut ring: Vec<Point> = pts.to_vec();
    if ring.len() > 2 && ring[0].dist(*ring.last().unwrap()) < 1e-9 {
        ring.pop();
    }
    if ring.len() < 2 {
        return pts.to_vec();
    }
    // the nearest point of a side: (side k from ring[k] to ring[k+1], the point)
    let on = |p: Point| -> (usize, Point) {
        let mut best = (0, ring[0], f64::INFINITY);
        for k in 0..ring.len() {
            let (a, b) = (ring[k], ring[(k + 1) % ring.len()]);
            let ab = b - a;
            let l2 = ab.length_sq();
            let t = if l2 > 1e-18 { ((p - a).dot(ab) / l2).clamp(0.0, 1.0) } else { 0.0 };
            let q = a + ab * t;
            if q.dist(p) < best.2 {
                best = (k, q, q.dist(p));
            }
        }
        (best.0, best.1)
    };
    let (k, q) = on(s);
    let n = ring.len();
    let mut out = vec![q];
    for j in 1..=n {
        let v = ring[(k + j) % n];
        if v.dist(*out.last().unwrap()) > 1e-9 {
            out.push(v);
        }
    }
    if out.last().unwrap().dist(q) > 1e-9 {
        out.push(q);
    }
    let Some(e) = e else { return out };
    // the point nearest E, along the loop just sewn. NOVAstitch (module 0, board B92): where the path passes
    // more than once at that distance, the passage with the shortest way
    let cum = crate::geom::cumulative_lengths(&out);
    let total = *cum.last().unwrap();
    let (ke, qe) = {
        let mut best = (0, out[0], f64::INFINITY);
        let mut way = f64::INFINITY;
        for i in 0..out.len() - 1 {
            let (a, b) = (out[i], out[i + 1]);
            let ab = b - a;
            let l2 = ab.length_sq();
            let t = if l2 > 1e-18 { ((e - a).dot(ab) / l2).clamp(0.0, 1.0) } else { 0.0 };
            let p = a + ab * t;
            let at = cum[i] + a.dist(p);
            let w = at.min(total - at);
            let d = p.dist(e);
            if d < best.2 - 1e-6 || (d <= best.2 + 1e-6 && w < way - 1e-6) {
                best = (i, p, d);
                way = w;
            }
        }
        (best.0, best.1)
    };
    let de = cum[ke] + out[ke].dist(qe);
    if de < 1e-6 || total - de < 1e-6 {
        return out;
    }
    if de <= total - de {
        // forward again from the start, over the first stretch
        let mut more: Vec<Point> = out[1..=ke].to_vec();
        more.push(qe);
        out.extend(more);
    } else {
        // back from the start (= the end of the loop), over the last stretch
        let mut more: Vec<Point> = out[ke + 1..out.len() - 1].iter().rev().copied().collect();
        more.push(qe);
        out.extend(more);
    }
    out
}

/// NOVAstitch («b parte 4»): how near an end of a line S or E counts as on that end, mm.
const LINE_AT_END: f64 = 1.0;

/// NOVAstitch (module 0, board B91): how far along an open line S or E is, for a line that may pass again
/// over itself. Within `LINE_AT_END` of an end it is that end, whatever else passes there (of both ends:
/// the nearer; the same distance: the first for S, the last for E). Elsewhere the nearest place; the same
/// distance: the first passage for S, the last for E (`last`).
fn line_place(pts: &[Point], cum: &[f64], p: Point, last: bool) -> f64 {
    const SAME: f64 = 1e-6;
    let (Some(a), Some(b), Some(&total)) = (pts.first(), pts.last(), cum.last()) else { return 0.0 };
    let (da, db) = (p.dist(*a), p.dist(*b));
    if da.min(db) <= LINE_AT_END {
        let to_b = if (da - db).abs() <= SAME { last } else { db < da };
        return if to_b { total } else { 0.0 };
    }
    if !last {
        return crate::geom::project(pts, cum, p).0;
    }
    let mut best = (0.0, f64::INFINITY);
    for i in 1..pts.len() {
        let (s, d) = crate::geom::project(&pts[i - 1..=i], &cum[i - 1..=i], p);
        if d <= best.1 + SAME {
            best = (s, d.min(best.1));
        }
    }
    best.0
}

/// NOVAstitch (module 0, board B91): how far along the line each of its holes is, in their order: from the
/// hole before on, the first place of the line where the hole is. A hole looked for on the whole line would
/// be found on another passage.
fn places_of_holes(pts: &[Point], cum: &[f64], holes: &[Point]) -> Vec<f64> {
    const ON: f64 = 1e-6;
    let mut out = Vec::with_capacity(holes.len());
    // the side of the line, and how far along the line, of the hole before
    let (mut side, mut from) = (1usize, 0.0f64);
    for h in holes {
        let mut best = (side, from, f64::INFINITY);
        for i in side..pts.len() {
            let (s, d) = crate::geom::project(&pts[i - 1..=i], &cum[i - 1..=i], *h);
            if s < from - ON {
                continue;
            }
            if d < best.2 {
                best = (i, s.max(from), d);
            }
            if d <= ON {
                break;
            }
        }
        (side, from) = (best.0, best.1);
        out.push(from);
    }
    out
}
/// NOVAstitch («b parte 4»): the length of the straight stitches under a zig-zag line, mm.
const LINE_UNDER: f64 = 2.5;

/// NOVAstitch («b parte 4»): an open line with the user's start S in the middle, as the
/// satin (b parte 3). From S straight stitches go under the line to X (the nearest end
/// without E, else the end on the side away from E), then the line is sewn X → E; with
/// E in the middle, straight stitches go on under the rest of the line to the other end
/// Y, and the rest is sewn Y → E. The straight stitches go in the holes of the line
/// (`holes`); `sew` makes the stitches of a stretch from its holes. `None`: S is not in
/// the middle (the line is sewn as before).
fn line_with_ends(pts: &[Point], s: Point, e: Option<Point>, holes: &dyn Fn(&[Point]) -> Vec<Point>, sew: &dyn Fn(&[Point], &[Point]) -> Vec<Point>) -> Option<Run> {
    use crate::geom::{cumulative_lengths, substring};
    use crate::plan::flags;
    let mut pts: Vec<Point> = pts.to_vec();
    pts.dedup_by(|b, a| a.dist(*b) < 1e-9);
    if pts.len() < 2 {
        return None;
    }
    let cum = cumulative_lengths(&pts);
    let total = *cum.last()?;
    if total < 2.0 * LINE_AT_END {
        return None;
    }
    let sa = line_place(&pts, &cum, s, false);
    if sa <= LINE_AT_END || sa >= total - LINE_AT_END {
        return None;
    }
    let ea = e.map(|e| line_place(&pts, &cum, e, true));
    let e_at_end = ea.is_some_and(|a| a <= LINE_AT_END || a >= total - LINE_AT_END);
    let x_is_start = match ea {
        None => sa <= total - sa,
        Some(a) if e_at_end => a > total / 2.0,
        Some(a) => a >= sa,
    };
    let (pts, cum, sa, ea) = if x_is_start {
        (pts, cum, sa, ea)
    } else {
        let r: Vec<Point> = pts.iter().rev().copied().collect();
        let c = cumulative_lengths(&r);
        (r, c, total - sa, ea.map(|a| total - a))
    };
    // where the first stretch ends: E in the middle, else the other end
    let cut = ea.filter(|_| !e_at_end).unwrap_or(total).max(sa);
    let a1 = substring(&pts, &cum, 0.0, sa);
    let a2 = substring(&pts, &cum, sa, cut);
    // the holes of the first stretch, X → E, with a hole at S
    let h1 = holes(&a1);
    let mut ha = h1.clone();
    ha.extend(holes(&a2).into_iter().skip(1));
    let mut run: Run = Vec::new();
    let put = |run: &mut Run, q: Point, f: u8| {
        if run.last().map_or(true, |l: &(Point, u8)| l.0.dist(q) > 1e-6) {
            run.push((q, f));
        }
    };
    // 1. S, then straight stitches in the holes back to X
    put(&mut run, s, flags::TRAVEL);
    for q in h1.iter().rev() {
        put(&mut run, *q, flags::TRAVEL);
    }
    // 2. the line X → E (or X → Y)
    let mut a: Vec<Point> = a1.clone();
    a.extend(a2.iter().skip(1).copied());
    for q in sew(&a, &ha) {
        put(&mut run, q, 0);
    }
    // 3. E in the middle: in the holes of the rest to Y, then the rest Y → E
    if cut < total - 1e-6 {
        let b: Vec<Point> = substring(&pts, &cum, cut, total).into_iter().rev().collect();
        let hb = holes(&b);
        for q in hb.iter().rev() {
            put(&mut run, *q, flags::TRAVEL);
        }
        for q in sew(&b, &hb) {
            put(&mut run, q, 0);
        }
    }
    // 4. the last stitch at E
    if let Some(e) = e {
        if run.last().is_some_and(|q| q.0.dist(e) > 0.05) {
            put(&mut run, e, 0);
        }
    }
    Some(run)
}

/// NOVAstitch (module 0, contract rev 2326, 2373): an open line with the user's S on an end and E on
/// the same end or in the middle: out and back. From S's end the line is sewn whole to the other end
/// (`finish`: its repeats and beans, a triple stitch triple), then back in its holes (`plain`, the
/// line's single stitches), one plain pass, to E: hidden in the line just sewn. The first stitch at S,
/// the last at E. `None`: S not on an end, or E on the other end (the line is sewn as before).
fn line_out_and_back(pts: &[Point], s: Point, e: Point, plain: &dyn Fn(&[Point]) -> Vec<Point>, finish: &dyn Fn(&[Point]) -> Vec<Point>) -> Option<Run> {
    use crate::geom::cumulative_lengths;
    use crate::plan::flags;
    let mut pts: Vec<Point> = pts.to_vec();
    pts.dedup_by(|b, a| a.dist(*b) < 1e-9);
    if pts.len() < 2 {
        return None;
    }
    let cum = cumulative_lengths(&pts);
    let total = *cum.last()?;
    if total < 2.0 * LINE_AT_END {
        return None;
    }
    let sa = line_place(&pts, &cum, s, false);
    if sa > LINE_AT_END && sa < total - LINE_AT_END {
        return None;
    }
    // from S's end
    if sa >= total - LINE_AT_END {
        pts.reverse();
    }
    let cum = cumulative_lengths(&pts);
    // (the last passage in the way it is sewn: the shortest way back)
    let ea = line_place(&pts, &cum, e, true);
    if ea >= total - LINE_AT_END {
        return None;
    }
    let holes = plain(&pts);
    let mut run: Run = Vec::new();
    let put = |run: &mut Run, q: Point, f: u8| {
        if run.last().map_or(true, |l: &(Point, u8)| l.0.dist(q) > 1e-6) {
            run.push((q, f));
        }
    };
    // 1. S, then the line whole to the other end
    put(&mut run, s, 0);
    for q in finish(&holes) {
        put(&mut run, q, 0);
    }
    // 2. back in its holes to E, one plain pass
    let at = places_of_holes(&pts, &cum, &holes);
    for (q, _) in holes.iter().zip(&at).rev().filter(|(_, at)| **at > ea + 1e-6) {
        put(&mut run, *q, flags::TRAVEL);
    }
    // 3. the last stitch at E
    put(&mut run, e, 0);
    Some(run)
}

/// Orient one running-stitch polyline for the object's start/end points
/// (Ink/Stitch "starting point" / "ending point" commands).
fn orient_polyline(mut pts: Vec<Point>, closed: bool, start: Option<Point>, end: Option<Point>) -> Vec<Point> {
    if pts.len() < 2 {
        return pts;
    }
    if closed {
        // begin at the vertex nearest the start (or opposite the end)
        let target = start.or(end);
        if let Some(t) = target {
            let mut ring = pts.clone();
            if ring.len() > 2 && ring[0].dist(*ring.last().unwrap()) < 1e-9 {
                ring.pop();
            }
            let k = (0..ring.len()).min_by(|a, b| ring[*a].dist(t).partial_cmp(&ring[*b].dist(t)).unwrap()).unwrap_or(0);
            ring.rotate_left(k);
            let first = ring[0];
            ring.push(first);
            pts = ring;
        }
        return pts;
    }
    let (a, b) = (pts[0], *pts.last().unwrap());
    let flip = match (start, end) {
        (Some(s), _) => s.dist(b) < s.dist(a),
        (None, Some(e)) => e.dist(a) < e.dist(b),
        _ => false,
    };
    if flip {
        pts.reverse();
    }
    pts
}

/// Generate the runs for one object.
pub fn generate(obj: &Object, fabric: &FabricProfile) -> Vec<Run> {
    generate_with(obj, fabric, None)
}

/// Generate the runs for one object, with the engine's own hint of where to begin
/// (NOVAstitch, «b parte 3»): `near` is where the previous object ended, for an
/// object the user gave no start. It begins as near to it as it can, as before;
/// only the user's `obj.start` asks for the start to be kept exactly.
pub fn generate_with(obj: &Object, fabric: &FabricProfile, near: Option<Point>) -> Vec<Run> {
    #[cfg(feature = "prof")]
    let _prof_guard = crate::prof::Guard::new(prof_kind(obj));
    let runs = generate_plain(obj, fabric, near);
    if obj.patterns.is_empty() {
        runs
    } else {
        apply_patterns(runs, &obj.patterns)
    }
}

/// NOVAstitch (module 0, contract rev 1887): an object's stitches when a join
/// brings the thread to it (`entry`: where the link arrives) and/or takes it to
/// the next object (`exit`: where that one starts); `from`: without an entry, the
/// satin starts at the end nearest it (as before) instead of turning to the exit. Only a satin without the
/// user's S and E changes (see `satin::satin_linked`); anything else, and a
/// satin it cannot take, is sewn as by `generate_with`.
pub fn generate_linked(obj: &Object, fabric: &FabricProfile, near: Option<Point>, entry: Option<Point>, exit: Option<Point>, from: Option<Point>) -> Vec<Run> {
    if let StitchParams::Satin(p) = &obj.stitch {
        // a visit (`span`) is sewn where it says, not turned to the links
        if obj.start.is_none() && obj.end.is_none() && obj.span.is_none() {
            if let Some(runs) = satin::satin_linked(&obj.paths, p, fabric, entry, exit, from) {
                return if obj.patterns.is_empty() { runs } else { apply_patterns(runs, &obj.patterns) };
            }
        }
        // NOVAstitch (module 0, contract rev 1908–1911): a visit joined to what follows ends on
        // its last row where that leaves (rule (c), 04/12), not across the column just sewn
        // (every visit, rev 2071)
        // NOVAstitch (module 0, contract rev 2117): not a sparse copy (`span.sparse`), which ends
        // on its own last point: the way on is the plan's connection, by its rules
        // NOVAstitch (module 0, contract rev 2261, item 2 part 2 (b), agreement r–0 rev 2275): a visit
        // begins on the rail the thread comes from (`satin_span_entered`), then ends as below
        if let (Some(sp), Some(en)) = (&obj.span, entry) {
            if !sp.sparse && obj.start.is_none() && obj.end.is_none() {
                if let Some(mut run) = satin::satin_span_entered(&obj.paths, p, fabric, Point::from_arr(sp.from), Point::from_arr(sp.to), sp.underlay, en, exit, satin::Reach::of(sp)) {
                    if let Some(e) = exit {
                        satin::end_on_last_row(&mut run, e, p);
                    }
                    let runs = vec![run];
                    return if obj.patterns.is_empty() { runs } else { apply_patterns(runs, &obj.patterns) };
                }
            }
        }
        if let (Some(sp), Some(e)) = (&obj.span, exit) {
            if sp.sparse {
                return generate_with(obj, fabric, near);
            }
            let mut runs = generate_with(obj, fabric, near);
            if let Some(last) = runs.iter_mut().rev().find(|r| !r.is_empty()) {
                satin::end_on_last_row(last, e, p);
            }
            return runs;
        }
    }
    generate_with(obj, fabric, near)
}

/// The generator an object goes to, for the profiler.
#[cfg(feature = "prof")]
fn prof_kind(obj: &Object) -> &'static str {
    use crate::model::FillMethod as M;
    match &obj.stitch {
        StitchParams::Fill(f) if f.gradient.is_some() => match f.method {
            M::Tatami => "gen fill gradient tatami",
            M::Curved => "gen fill gradient curved",
            M::Flow => "gen fill gradient flow",
            _ => "gen fill gradient other",
        },
        StitchParams::Fill(f) if f.ramp.is_some() => "gen fill ramp/blend",
        StitchParams::Fill(f) => match f.method {
            M::Tatami => "gen fill tatami",
            M::Contour | M::Spiral => "gen fill contour/spiral",
            M::Curved => "gen fill curved",
            M::Flow => "gen fill flow",
            M::Guided => "gen fill guided",
            M::Stipple | M::Meander | M::Hilbert => "gen fill texture",
            _ => "gen fill other",
        },
        StitchParams::Satin(_) => "gen satin",
        StitchParams::Running(_) => "gen running",
        StitchParams::Applique(_) => "gen applique",
        _ => "gen other",
    }
}

/// Ink/Stitch `apply_patterns`: fill (shape) patterns first, then stroke (line) patterns.
pub fn apply_patterns(mut runs: Vec<Run>, patterns: &[crate::model::StitchPattern]) -> Vec<Run> {
    use crate::geom::{point_in_rings, segment_intersection, Ring};
    for p in patterns.iter().filter(|p| p.remove) {
        let rings: Vec<Ring> = p.paths.iter().filter(|s| s.closed || s.nodes.len() >= 3).map(|s| s.flatten(0.05)).filter(|r| r.len() >= 3).collect();
        if rings.is_empty() {
            continue;
        }
        for run in &mut runs {
            let n = run.len();
            let keep: Vec<bool> = (0..n)
                .map(|i| {
                    let (q, f) = run[i];
                    if i == 0 || i + 1 == n || f != 0 || !point_in_rings(q, &rings) {
                        // ends, underlay, travel and locks, and points outside stay
                        return true;
                    }
                    // row ends and satin edges: where the stitching turns (by 70° or more)
                    let (a, b) = (q - run[i - 1].0, run[i + 1].0 - q);
                    let (la, lb) = (a.length(), b.length());
                    la > 1e-9 && lb > 1e-9 && a.dot(b) <= 0.35 * la * lb
                })
                .collect();
            let mut k = 0;
            run.retain(|_| {
                k += 1;
                keep[k - 1]
            });
        }
    }
    for p in patterns.iter().filter(|p| p.add) {
        let lines: Vec<Vec<Point>> = p.paths.iter().map(|s| {
            let mut v = s.flatten(0.05);
            if s.closed && v.len() > 2 {
                v.push(v[0]);
            }
            v
        }).filter(|v| v.len() >= 2).collect();
        let interval: Vec<u32> = if p.interval.iter().any(|v| *v > 0) { p.interval.iter().map(|v| (*v).max(1)).collect() } else { vec![1] };
        for run in &mut runs {
            let mut out: Run = Vec::with_capacity(run.len());
            let (mut count, mut idx, mut in_interval) = (0u32, 0usize, interval[0]);
            for i in 0..run.len() {
                out.push(run[i]);
                if i + 1 == run.len() {
                    continue;
                }
                let (a, b) = (run[i].0, run[i + 1].0);
                let mut hits: Vec<(f64, Point)> = Vec::new();
                for l in &lines {
                    for w in l.windows(2) {
                        if let Some((t, q)) = segment_intersection(a, b, w[0], w[1]) {
                            if t > 1e-6 && t < 1.0 - 1e-6 {
                                hits.push((t, q));
                            }
                        }
                    }
                }
                hits.sort_by(|x, y| x.0.partial_cmp(&y.0).unwrap_or(std::cmp::Ordering::Equal));
                for (_, q) in hits {
                    count += 1;
                    if count <= p.offset {
                        continue;
                    }
                    if in_interval == interval[idx] {
                        out.push((q, run[i + 1].1));
                        in_interval = 1;
                        idx = (idx + 1) % interval.len();
                    } else {
                        in_interval += 1;
                    }
                }
            }
            *run = out;
        }
    }
    runs
}

fn generate_plain(obj: &Object, fabric: &FabricProfile, near: Option<Point>) -> Vec<Run> {
    // the user's start, else the engine's hint (as before: the hint used to be written in start)
    let start = obj.start.map(Point::from_arr).or(near);
    let end = obj.end.map(Point::from_arr);
    // NOVAstitch (module 0, contract rev 2331 point 2): the hint never wins over the user's E: with E
    // alone, a single line and a satin begin where E makes them begin (a fill ends at E whatever its
    // start; with several paths E is on the last one and the hint still turns the first)
    let start_e = if obj.end.is_some() { obj.start.map(Point::from_arr) } else { start };
    match &obj.stitch {
        StitchParams::None => vec![],
        StitchParams::Manual(m) => obj
            .paths
            .iter()
            .filter(|sp| !sp.nodes.is_empty())
            .map(|sp| {
                let pts: Vec<Point> = sp.nodes.iter().map(|n| n.point()).collect();
                let pts = running::split_long(&pts, m.max_length);
                running::bean_stitch_pattern(&pts, &m.bean_pattern).into_iter().map(|q| (q, 0u8)).collect()
            })
            .collect(),
        StitchParams::Running(p) if p.ripple.is_some() => {
            // ripples: the whole object at once (two rails make a satin ripple)
            let beans = p.beans();
            ripple::ripple_stitches(&obj.paths, p.ripple.as_ref().unwrap(), p)
                .into_iter()
                .map(|s| running::bean_stitch_pattern(&s, &beans).into_iter().map(|q| (q, 0u8)).collect())
                .collect()
        }
        StitchParams::Running(p) => {
            let n = obj.paths.len();
            obj.paths
                .iter()
                .enumerate()
                .filter_map(|(k, sp)| {
                    let pts = sp.flatten(0.02);
                    if pts.len() < 2 {
                        return None;
                    }
                    let len = p.stitch_length();
                    let beans = p.beans();
                    // NOVAstitch (module 0, contract rev 2326, 2373): a single open plain line, S on an end, E on the
                    // same end or in the middle: out and back, the way back one plain pass in the line's holes
                    // NOVAstitch (module 0, contract rev 2327, 2331 point 2; B20 group 4): with E alone in the middle,
                    // from the end nearest the thread (the engine's hint), to the far end and back to E
                    let us = obj.start.or_else(|| {
                        let ue = Point::from_arr(obj.end?);
                        let cum = crate::geom::cumulative_lengths(&pts);
                        let (total, ea) = (*cum.last()?, line_place(&pts, &cum, ue, true));
                        if ea <= LINE_AT_END || ea >= total - LINE_AT_END {
                            return None;
                        }
                        let (a, b) = (pts[0], *pts.last()?);
                        let x = match near {
                            Some(h) if h.dist(b) < h.dist(a) => b,
                            _ => a,
                        };
                        Some([x.x, x.y])
                    });
                    if let (1, false, Some(us), Some(ue), None, None, None) = (n, sp.closed, us, obj.end, &p.zigzag, &p.stem, &p.motif) {
                        if p.repeats <= 1 || p.repeats % 2 == 1 {
                            let plain = |q: &[Point]| running::running_stitch_with(q, &len, p.tolerance, 0);
                            let finish = |h: &[Point]| running::bean_stitch_pattern(&running::repeat_path(h, p.repeats), &beans);
                            if let Some(run) = line_out_and_back(&pts, Point::from_arr(us), Point::from_arr(ue), &plain, &finish) {
                                return Some(run);
                            }
                        }
                    }
                    // NOVAstitch («b parte 4»): a single open line (not a motif) with S in the middle
                    if let (1, false, Some(us), None) = (n, sp.closed, obj.start, &p.motif) {
                        if p.repeats <= 1 || p.repeats % 2 == 1 {
                            let plain = |q: &[Point]| running::running_stitch_with(q, &len, p.tolerance, 0);
                            let under = |q: &[Point]| running::running_stitch(q, LINE_UNDER, 0.1);
                            let finish = |s: Vec<Point>| running::bean_stitch_pattern(&running::repeat_path(&s, p.repeats), &beans);
                            let run = match (&p.zigzag, &p.stem) {
                                (Some(z), _) => line_with_ends(&pts, Point::from_arr(us), end, &under, &|q, _| finish(running::zigzag_stitch(q, z.spacing, z.width, z.pull_comp, z.angle, p.tolerance, false))),
                                (None, Some(st)) => line_with_ends(&pts, Point::from_arr(us), end, &under, &|q, _| finish(decor::stem(q, p.length, st.width))),
                                _ => line_with_ends(&pts, Point::from_arr(us), end, &plain, &|_, h| finish(h.to_vec())),
                            };
                            if run.is_some() {
                                return run;
                            }
                        }
                    }
                    let drawn_first = pts[0];
                    // start applies to the first sub-path, end to the last
                    // NOVAstitch («b parte 3»): a closed path with the user's start begins exactly there
                    let pts = match (sp.closed, k, obj.start) {
                        (true, 0, Some(us)) => loop_from(&pts, Point::from_arr(us), if n == 1 { obj.end.map(Point::from_arr) } else { None }),
                        _ => orient_polyline(pts, sp.closed, if k == 0 && n == 1 { start_e } else if k == 0 { start } else { None }, if k + 1 == n { end } else { None }),
                    };
                    let mut s = match (&p.zigzag, &p.stem, &p.motif) {
                        (Some(z), _, _) => running::zigzag_stitch(&pts, z.spacing, z.width, z.pull_comp, z.angle, p.tolerance, sp.closed),
                        (None, Some(st), _) => decor::stem(&pts, p.length, st.width),
                        // NOVAstitch (module 0, contract rev 2299): a motif is laid along the line as drawn,
                        // on the side it was drawn on, and sewn backwards when the line is
                        (None, None, Some(m)) if !sp.closed && pts[0] != drawn_first => {
                            let drawn: Vec<Point> = pts.iter().rev().copied().collect();
                            let mut s = decor::motif(&drawn, m.kind, m.size, p.length);
                            s.reverse();
                            s
                        }
                        (None, None, Some(m)) => decor::motif(&pts, m.kind, m.size, p.length),
                        _ => running::running_stitch_with(&pts, &len, p.tolerance, k as u64),
                    };
                    s = running::repeat_path(&s, p.repeats);
                    s = running::bean_stitch_pattern(&s, &beans);
                    Some(s.into_iter().map(|q| (q, 0u8)).collect())
                })
                .collect()
        }
        StitchParams::Satin(p) => {
            // NOVAstitch (module 0, contract rev 1908–1911): one visit of a satin sewn in several
            if let Some(sp) = &obj.span {
                if let Some(run) = satin::satin_span_reaching(&obj.paths, p, fabric, Point::from_arr(sp.from), Point::from_arr(sp.to), sp.underlay, sp.sparse, satin::Reach::of(sp)) {
                    return vec![run];
                }
            }
            // NOVAstitch («b parte 3»): a start the user set in the middle of the column is kept
            if let Some(runs) = satin::satin_with_ends(&obj.paths, p, fabric, obj.start.map(Point::from_arr), obj.end.map(Point::from_arr)) {
                return satin::split_closing(runs, p, obj.end.map(Point::from_arr));
            }
            // NOVAstitch (module 0, contract rev 2331, 2261; B20 group 3): a bisatin with S on a head, or E alone on one
            // (group 4: or E alone in the middle, from the head nearest the thread)
            if let Some(runs) = satin::bisatin_from_head(&obj.paths, p, fabric, obj.start.map(Point::from_arr), obj.end.map(Point::from_arr), near) {
                return satin::split_closing(runs, p, obj.end.map(Point::from_arr));
            }
            // NOVAstitch (module 0, contract rev 2327, 2331 point 2; B20 group 4): a satin with E alone in the middle:
            // from the head nearest the thread (the engine's hint), as S on that head and E in the middle
            if let (None, Some(e)) = (obj.start, obj.end) {
                if let Some(x) = satin::head_for_e_alone(&obj.paths, p, Point::from_arr(e), near) {
                    if let Some(mut runs) = satin::satin_from_head_to_e(&obj.paths, p, fabric, Some(x), Some(Point::from_arr(e))) {
                        // the engine's head is no stitch of its own: the column begins there
                        if let Some(r) = runs.iter_mut().find(|r| !r.is_empty()) {
                            if r[0].0.dist(x) < 1e-9 && r[0].1 & crate::plan::flags::TRAVEL != 0 && r.len() > 1 {
                                r.remove(0);
                            }
                        }
                        return satin::split_closing(runs, p, obj.end.map(Point::from_arr));
                    }
                }
            }
            // NOVAstitch (module 0, contract «uscita a metà colonna», 15/12): S on a head and E in the middle: out on E
            if let Some(runs) = satin::satin_from_head_to_e(&obj.paths, p, fabric, obj.start.map(Point::from_arr), obj.end.map(Point::from_arr)) {
                return satin::split_closing(runs, p, obj.end.map(Point::from_arr));
            }
            // NOVAstitch (module 0, contract rev 2319): S and E on the same head: under the column to the other head, the satin back, out at E
            if let Some(runs) = satin::satin_same_head(&obj.paths, p, fabric, obj.start.map(Point::from_arr), obj.end.map(Point::from_arr)) {
                return runs;
            }
            let mut p = p.clone();
            let start = start_e;
            if start.is_some() || end.is_some() {
                if let Some(geo) = satin::satin_geometry(&obj.paths, &p) {
                    let ends = (|| {
                        let (f0, f1) = geo.sections.first()?;
                        let (l0, l1) = geo.sections.last()?;
                        let a = f0.first()?.lerp(*f1.first()?, 0.5);
                        let b = l0.last()?.lerp(*l1.last()?, 0.5);
                        Some((a, b))
                    })();
                    if let Some((a, b)) = ends {
                        // NOVAstitch (module 0, board B96): the user's S or E on a head: that head
                        let on = |set: Option<[f64; 2]>| set.and_then(|q| satin::head_at(&geo, Point::from_arr(q)));
                        let flip = match (start, end) {
                            (Some(s), _) => on(obj.start).unwrap_or(s.dist(b) < s.dist(a)),
                            (None, Some(e)) => on(obj.end).map_or(e.dist(a) < e.dist(b), |last| !last),
                            _ => false,
                        };
                        if flip {
                            p.reverse = !p.reverse;
                        }
                    }
                }
            }
            // NOVAstitch (module 0, contract rev 2261, item 2): the user's S or E on a rail at a head:
            // the cover begins on S's rail and ends on E's (`swap_rails` chosen, the point B)
            if obj.start.is_some() || obj.end.is_some() {
                if let Some(runs) = satin::satin_on_rails(&obj.paths, &p, fabric, obj.start.map(Point::from_arr), obj.end.map(Point::from_arr)) {
                    return runs;
                }
            }
            // NOVAstitch (module j): a satin with its foam block is sewn over 3D foam
            if p.foam.is_some() {
                return foam::foam(&obj.paths, &p, fabric);
            }
            let mut runs = satin::satin_on(&obj.paths, &p, fabric);
            // NOVAstitch (module 0, contract rev 2331 point 1): the user's S and E on a head, exact
            satin::exact_at_heads(&mut runs, &obj.paths, &p, obj.start.map(Point::from_arr), obj.end.map(Point::from_arr));
            runs
        }
        // NOVAstitch («b parte 3»): the user's start and end (the engine's hint was never used here)
        StitchParams::Applique(p) => applique::applique_ends(&obj.paths, p, fabric.pull_comp, fabric.density_scale, obj.start.map(Point::from_arr), obj.end.map(Point::from_arr)),
        // NOVAstitch («b parte 3»): a start the user set is kept (`start` may be the engine's hint)
        StitchParams::Fill(p) => fill::fill_on_ends(&obj.paths, p, fabric, start, end, obj.start.is_some()),
        // NOVAstitch («b parte 4»): S in the middle, as the satin
        // NOVAstitch (module 0, contract rev 2166–2167): otherwise the whole piece from the head the
        // caller chooses; back along it, a sparse copy (`span.sparse`): the sparse satin on the final
        // layer (the whole column); any other stretch is not read, the piece is always whole
        StitchParams::Layered3d(p) => {
            if let Some(sp) = obj.span.as_ref().filter(|sp| sp.sparse) {
                if let Some(run) = satin::satin_span(&obj.paths, &p.satin, fabric, Point::from_arr(sp.from), Point::from_arr(sp.to), sp.underlay, true) {
                    return vec![run];
                }
            }
            satin::layered_with_ends(&obj.paths, p, fabric, obj.start.map(Point::from_arr), obj.end.map(Point::from_arr))
                .unwrap_or_else(|| layered3d::layered_from(&obj.paths, p, fabric, start, end, obj.start.map(Point::from_arr)))
        }
    }
}


#[cfg(test)]
mod tests {
    use super::*;
    use crate::geom::pt;
    use crate::model::*;

    fn obj(paths: Vec<SubPath>, stitch: StitchParams, start: Option<[f64; 2]>, end: Option<[f64; 2]>) -> Object {
        Object {
            id: "o".into(),
            name: "o".into(),
            thread: "t".into(),
            visible: true,
            locked: false,
            paths,
            stitch,
            trim_after: false,
            stop_after: false,
            ties: Default::default(),
            force_lock: false,
            min_stitch: None,
            min_jump: None,
            clone: None,
            patterns: vec![],
            start,
            end,
            lock: None,
            color_sort_index: None, lettering: None, sewn_for: None,
            link: None,
            span: None, along: None,
            visit_of: None,
        }
    }

    fn first_last(runs: &[Run]) -> (Point, Point) {
        (runs.first().unwrap().first().unwrap().0, runs.last().unwrap().last().unwrap().0)
    }

    #[test]
    fn running_respects_start_and_end() {
        let line = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(20.0, 0.0)], false)];
        let st = StitchParams::Running(RunningParams::default());
        let (a, _) = first_last(&generate(&obj(line.clone(), st.clone(), Some([19.0, 0.0]), None), &Fabric::Cotton.profile()));
        assert!(a.dist(pt(20.0, 0.0)) < 1e-6, "starts at the end nearest the start point");
        let (_, b) = first_last(&generate(&obj(line, st, None, Some([1.0, 0.0])), &Fabric::Cotton.profile()));
        assert!(b.dist(pt(0.0, 0.0)) < 1e-6, "ends at the end nearest the end point");
    }

    // NOVAstitch (module 0, contract rev 2331 point 2): with the user's E alone, the engine's hint (where
    // the object before ended) does not choose the way: the object ends at E, beginning from the other end
    // (it began at the end nearest the hint, and ended away from E)
    #[test]
    fn with_e_alone_the_hint_does_not_choose_the_way() {
        let f = Fabric::Cotton.profile();
        // an open line, E at its right end, the object before ended there too
        let line = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(20.0, 0.0)], false)];
        let st = StitchParams::Running(RunningParams::default());
        let (a, b) = first_last(&generate_with(&obj(line, st, None, Some([20.0, 0.0])), &f, Some(pt(20.0, 0.0))));
        assert!(a.dist(pt(0.0, 0.0)) < 1e-6 && b.dist(pt(20.0, 0.0)) < 1e-6, "line: {a:?} → {b:?}");
        // a satin column, E at its head B (x 60), the hint by B
        let rails = vec![SubPath::polyline(&[pt(10.0, 40.0), pt(60.0, 40.0)], false), SubPath::polyline(&[pt(10.0, 46.0), pt(60.0, 46.0)], false)];
        let st = StitchParams::Satin(SatinParams::default());
        let (a, b) = first_last(&generate_with(&obj(rails, st, None, Some([60.0, 43.0])), &f, Some(pt(61.0, 43.0))));
        assert!(a.x < 15.0 && b.x > 55.0, "satin: from head A to head B, {a:?} → {b:?}");
    }

    // NOVAstitch (module 0, contract rev 2326, 2373): an open line with S and E on the same end goes out
    // and back; with E in the middle it goes to the end and back to E. The way back is one plain pass in
    // the line's holes, a triple stitch's too (before: E was not read, the line ended on the other end)
    #[test]
    fn a_line_with_s_and_e_on_one_end_goes_out_and_back() {
        let f = Fabric::Cotton.profile();
        let line = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(20.0, 0.0)], false)];
        // plain, triple as three passes, triple as bean stitches
        for (repeats, bean_repeats) in [(1u32, 0u32), (3, 0), (1, 2)] {
            for (s, e) in [([0.0, 0.0], [0.0, 0.0]), ([20.0, 0.0], [20.0, 0.3]), ([0.0, 0.0], [8.0, 0.0]), ([20.0, 0.0], [12.0, 0.0])] {
                let st = StitchParams::Running(RunningParams { repeats, bean_repeats, ..RunningParams::default() });
                let all: Vec<(Point, u8)> = generate(&obj(line.clone(), st, Some(s), Some(e)), &f).into_iter().flatten().collect();
                let (a, b) = (all[0].0, all.last().unwrap().0);
                assert!(a.dist(pt(s[0], s[1])) < 1e-9 && b.dist(pt(e[0], e[1])) < 1e-9, "{repeats} {s:?} {e:?}: {a:?} → {b:?}");
                // the whole line is sewn: it reaches the other end
                let far = if s[0] < 10.0 { 20.0 } else { 0.0 };
                assert!(all.iter().any(|q| (q.0.x - far).abs() < 1e-6), "{repeats} {s:?} {e:?}: not to the other end");
                // the way back is one plain pass: no point of it before the last end reached twice more
                let k = all.iter().rposition(|q| (q.0.x - far).abs() < 1e-6).unwrap();
                let back = &all[k..];
                assert!(back.windows(2).all(|w| (w[1].0.x - far).abs() >= (w[0].0.x - far).abs() - 1e-6), "{repeats} {s:?} {e:?}: the way back turns");
                assert!(back.windows(2).all(|w| w[0].0.dist(w[1].0) <= 3.1), "{repeats}: back in the line's holes");
            }
        }
        // E on the other end: as before
        let st = StitchParams::Running(RunningParams::default());
        let (a, b) = first_last(&generate(&obj(line, st, Some([0.0, 0.0]), Some([20.0, 0.0])), &f));
        assert!(a.dist(pt(0.0, 0.0)) < 1e-9 && b.dist(pt(20.0, 0.0)) < 1e-9);
    }

    /// The length sewn and the longest stitch of a line's runs, with its first and last point.
    fn sewn(runs: &[Run]) -> (f64, f64, Point, Point) {
        let q: Vec<Point> = runs.iter().flatten().map(|x| x.0).collect();
        let d: Vec<f64> = q.windows(2).map(|w| w[0].dist(w[1])).collect();
        (d.iter().sum(), d.iter().cloned().fold(0.0, f64::max), q[0], *q.last().unwrap())
    }

    // NOVAstitch (module 0, board B91): a line that passes again over its own end, with S or E on that end.
    // The end counts as the end, not as the earlier passage over it (87.8 and 90 mm sewn instead of 50, with
    // a stitch of 10.3 mm; S alone 60; triple 190 instead of 150)
    #[test]
    fn a_line_over_its_own_end_with_s_or_e_there_is_sewn_once() {
        let f = Fabric::Cotton.profile();
        let a = [pt(100.0, 100.0), pt(90.0, 100.0), pt(90.0, 110.0), pt(100.0, 110.0), pt(100.0, 100.0), pt(90.0, 100.0)];
        let b = [pt(100.0, 100.0), pt(80.0, 100.0), pt(80.0, 110.0), pt(90.0, 110.0), pt(90.0, 100.0)];
        // a ring drawn as an open line: its two ends are one point
        let ring = [pt(0.0, 0.0), pt(10.0, 0.0), pt(10.0, 10.0), pt(0.0, 10.0), pt(0.0, 0.0)];
        let on = Some([90.0, 100.0]);
        let o = Some([0.0, 0.0]);
        // (line, S, E, repeats, bean repeats, length, first, last)
        type Case<'a> = (&'a str, &'a [Point], Option<[f64; 2]>, Option<[f64; 2]>, u32, u32, f64, [f64; 2], [f64; 2]);
        let cases: Vec<Case> = vec![
            ("A, E", &a, None, on, 1, 0, 50.0, [100.0, 100.0], [90.0, 100.0]),
            ("A, S and E", &a, Some([100.0, 100.0]), on, 1, 0, 50.0, [100.0, 100.0], [90.0, 100.0]),
            ("B, E", &b, None, on, 1, 0, 50.0, [100.0, 100.0], [90.0, 100.0]),
            ("B, S", &b, on, None, 1, 0, 50.0, [90.0, 100.0], [100.0, 100.0]),
            ("B, S and E", &b, on, Some([100.0, 100.0]), 1, 0, 50.0, [90.0, 100.0], [100.0, 100.0]),
            ("B triple, E", &b, None, on, 1, 2, 150.0, [100.0, 100.0], [90.0, 100.0]),
            ("B three times, E", &b, None, on, 3, 0, 150.0, [100.0, 100.0], [90.0, 100.0]),
            ("ring, S", &ring, o, None, 1, 0, 40.0, [0.0, 0.0], [0.0, 0.0]),
            ("ring, E", &ring, None, o, 1, 0, 40.0, [0.0, 0.0], [0.0, 0.0]),
            ("ring, S and E", &ring, o, o, 1, 0, 40.0, [0.0, 0.0], [0.0, 0.0]),
        ];
        let mut bad: Vec<String> = Vec::new();
        for (name, line, s, e, repeats, bean_repeats, want, first, last) in cases {
            let st = StitchParams::Running(RunningParams { repeats, bean_repeats, ..RunningParams::default() });
            let (len, max, p, q) = sewn(&generate(&obj(vec![SubPath::polyline(line, false)], st, s, e), &f));
            if (len - want).abs() > 0.1 || max > 2.6 || p.dist(Point::from_arr(first)) > 1e-6 || q.dist(Point::from_arr(last)) > 1e-6 {
                bad.push(format!("{name}: {len:.1} mm instead of {want}, longest {max:.1}, {p:?} → {q:?}"));
            }
        }
        assert!(bad.is_empty(), "{}", bad.join("\n"));
        // a zigzag with S there: from S, nothing sewn under it first
        let st = StitchParams::Running(RunningParams { zigzag: Some(ZigzagParams::default()), ..RunningParams::default() });
        let runs = generate(&obj(vec![SubPath::polyline(&b, false)], st, on, None), &f);
        assert!(runs.iter().flatten().all(|q| q.1 & crate::plan::flags::TRAVEL == 0), "zigzag: stitches under the line");
    }

    // NOVAstitch (module 0, board B91): wanted ways back stay, and their holes are taken in their order along
    // the line, on the stretch sewn twice too (each hole was looked for again on the line: the wrong passage)
    #[test]
    fn the_way_back_over_a_stretch_sewn_twice_keeps_its_order() {
        let f = Fabric::Cotton.profile();
        let st = || StitchParams::Running(RunningParams::default());
        let a = [pt(100.0, 100.0), pt(90.0, 100.0), pt(90.0, 110.0), pt(100.0, 110.0), pt(100.0, 100.0), pt(90.0, 100.0)];
        let b = [pt(100.0, 100.0), pt(80.0, 100.0), pt(80.0, 110.0), pt(90.0, 110.0), pt(90.0, 100.0)];
        let mut bad: Vec<String> = Vec::new();
        for (name, line, s, e, want) in [
            // S and E on one end: the whole line, out and back
            ("B, S and E on the first end", &b[..], Some([100.0, 100.0]), [100.0, 100.0], 100.0),
            // E on the corner after the stretch sewn twice, 20 mm along: 50 out, 30 back
            ("A, E on a corner", &a[..], Some([100.0, 100.0]), [90.0, 110.0], 80.0),
            // E in the middle of the stretch sewn twice, 5 and 45 mm along: the last passage, 5 mm back
            ("A, E on the stretch sewn twice", &a[..], Some([100.0, 100.0]), [95.0, 100.0], 55.0),
            ("A, E alone on it", &a[..], None, [95.0, 100.0], 55.0),
        ] {
            let (len, max, _, q) = sewn(&generate(&obj(vec![SubPath::polyline(line, false)], st(), s, Some(e)), &f));
            if (len - want).abs() > 0.1 || max > 2.6 || q.dist(Point::from_arr(e)) > 1e-6 {
                bad.push(format!("{name}: {len:.1} mm instead of {want}, longest {max:.1}, ends {q:?}"));
            }
        }
        assert!(bad.is_empty(), "{}", bad.join("\n"));
    }

    // NOVAstitch (module 0, board B92): a closed path that passes twice over a stretch, E there: over what is
    // sewn to E by the shortest of the ways, whichever passage it is on (40 mm instead of 20)
    #[test]
    fn a_closed_path_over_itself_goes_the_shortest_way_to_e() {
        let f = Fabric::Cotton.profile();
        // a stem of 20 mm out and back, and a triangle at its end, S on the triangle, the stem 10 mm behind it
        let c = [pt(0.0, 0.0), pt(20.0, 0.0), pt(20.0, 10.0), pt(50.0, 0.0), pt(20.0, 0.0)];
        let st = StitchParams::Running(RunningParams::default());
        let run = |e: Option<[f64; 2]>| sewn(&generate(&obj(vec![SubPath::polyline(&c, true)], st.clone(), Some([20.0, 10.0]), e), &f));
        let (round, _, _, _) = run(None);
        let (len, max, _, q) = run(Some([10.0, 0.0]));
        assert!((len - round - 20.0).abs() < 0.1 && max < 2.6 && q.dist(pt(10.0, 0.0)) < 1e-6, "{:.1} mm after the round, longest {max:.1}, ends {q:?}", len - round);
    }

    // NOVAstitch (module 0, board B92): a satin column that ends on its own middle, with S or E on that head:
    // the head counts as the head, not as the middle passing there (57 mm more, 25 stitches under the column)
    #[test]
    fn a_satin_over_its_own_head_with_s_or_e_there_is_sewn_from_head_to_head() {
        let f = Fabric::Cotton.profile();
        let arc = |cx: f64, cy: f64, r: f64, from: f64, n: usize| -> Vec<Point> {
            (1..=n).map(|k| { let a = (from + k as f64 * 5.0).to_radians(); pt(cx + r * a.cos(), cy + r * a.sin()) }).collect()
        };
        // along the axis, round to the right, back above, round to the left, down on the middle of the start
        let mut c: Vec<Point> = (0..=20).map(|k| pt(k as f64, 0.0)).collect();
        c.extend(arc(20.0, 5.0, 5.0, -90.0, 36));
        c.extend((1..=10).map(|k| pt(20.0 - k as f64, 10.0)));
        c.extend(arc(10.0, 5.0, 5.0, 90.0, 35));
        c.extend((0..=2).map(|k| pt(10.0 + k as f64 * 0.5, 0.0)));
        let n = c.len();
        let rail = |side: f64| -> Vec<Point> {
            (0..n).map(|i| { let d = (c[(i + 1).min(n - 1)] - c[i.saturating_sub(1)]).unit(); pt(c[i].x - d.y * 1.5 * side, c[i].y + d.x * 1.5 * side) }).collect()
        };
        let paths = vec![SubPath::polyline(&rail(1.0), false), SubPath::polyline(&rail(-1.0), false)];
        let (a, b) = (Some([0.0, 0.0]), Some([11.0, 0.0]));
        let mut bad: Vec<String> = Vec::new();
        for method in [SatinMethod::Satin, SatinMethod::EStitch] {
            let st = StitchParams::Satin(SatinParams { method, ..SatinParams::default() });
            let (plain, _, _, _) = sewn(&generate(&obj(paths.clone(), st.clone(), None, None), &f));
            for (name, s, e) in [("E on the last head", None, b), ("S on the last head", b, None), ("S first, E last", a, b), ("S last, E first", b, a)] {
                let runs = generate(&obj(paths.clone(), st.clone(), s, e), &f);
                let under = runs.iter().flatten().filter(|q| q.1 & crate::plan::flags::TRAVEL != 0).count();
                let (len, max, p, q) = sewn(&runs);
                let at = |x: Option<[f64; 2]>, y: Point| x.is_none_or(|x| Point::from_arr(x).dist(y) < 1.6);
                if under > 1 || (len - plain).abs() > 5.0 || max > 7.5 || !at(s, p) || !at(e, q) {
                    bad.push(format!("{method:?} {name}: {len:.0} mm (without {plain:.0}), {under} under, longest {max:.1}, {p:?} → {q:?}"));
                }
            }
        }
        // a bisatin on one of the two heads: back to it, nothing under the column first
        let st = StitchParams::Satin(SatinParams { bisatin: true, ..SatinParams::default() });
        for (name, s, e) in [("E on the last head", None, b), ("S on the last head", b, None), ("S and E on the last head", b, b)] {
            let runs = generate(&obj(paths.clone(), st.clone(), s, e), &f);
            let under = runs.iter().flatten().filter(|q| q.1 & crate::plan::flags::TRAVEL != 0).count();
            let (len, max, p, q) = sewn(&runs);
            let near = |y: Point| y.dist(pt(11.0, 0.0)) < 1.6;
            if under > 2 || max > 4.5 || !near(p) || !near(q) {
                bad.push(format!("bisatin {name}: {len:.0} mm, {under} under, longest {max:.1}, {p:?} → {q:?}"));
            }
        }
        assert!(bad.is_empty(), "{}", bad.join("\n"));
    }

    // NOVAstitch (module 0, board B97–B99): S on a head of a satin is its first stitch, with every underlay, also when
    // S or E is on a corner (the first stitch was where the underlay or the cover begins, up to 3 mm away)
    #[test]
    fn a_satin_begins_at_s_on_its_head_with_every_underlay() {
        let f = Fabric::Cotton.profile();
        let bare = SatinParams { underlay_auto: false, center_walk: false, contour_underlay: false, zigzag_underlay: false, ..SatinParams::default() };
        let unders = [
            ("none", bare.clone()),
            ("centre", SatinParams { center_walk: true, ..bare.clone() }),
            ("contour", SatinParams { contour_underlay: true, ..bare.clone() }),
            ("zigzag", SatinParams { zigzag_underlay: true, ..bare.clone() }),
            ("automatic", SatinParams { underlay_auto: true, ..bare.clone() }),
        ];
        let (mut n, mut bad) = (0, Vec::<String>::new());
        for (name, p) in &unders {
            for (l, w) in [(5.0, 1.0), (5.0, 6.0), (12.0, 2.0), (12.0, 4.0), (30.0, 6.0)] {
                let paths = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(l, 0.0)], false), SubPath::polyline(&[pt(0.0, w), pt(l, w)], false)];
                for (x, y) in [(0.0, 0.0), (0.0, w), (0.0, w / 2.0), (0.0, w / 4.0), (l, 0.0), (l, w / 4.0)] {
                    for e in [None, Some([l - x, 0.0]), Some([l - x, w]), Some([l - x, w / 2.0])] {
                        let (_, longest, a, z) = sewn(&generate(&obj(paths.clone(), StitchParams::Satin(p.clone()), Some([x, y]), e), &f));
                        let at_e = e.is_none_or(|e| z.dist(Point::from_arr(e)) < 0.06);
                        n += 1;
                        if a.dist(pt(x, y)) > 0.06 || !at_e || longest > w.max(3.0) + 0.5 {
                            bad.push(format!("{name}, {l} × {w}, S {x},{y}, E {e:?}: begins {:.1} mm from S, longest {longest:.1}, at E {at_e}", a.dist(pt(x, y))));
                        }
                    }
                }
            }
        }
        assert!(bad.is_empty(), "{} of {n}\n{}", bad.len(), bad[..bad.len().min(12)].join("\n"));
    }

    // NOVAstitch (module 0, board B98): a satin whose rows are split (2, 3, 5 stitches a row), S and E on corners:
    // E is the last stitch, not a point halfway on the last row, where its last stitch alone was looked at; and
    // the way back to E along that row is split as the rows are
    #[test]
    fn a_split_satin_ends_at_e_on_a_corner() {
        let f = Fabric::Cotton.profile();
        let mut bad: Vec<String> = Vec::new();
        for (wide, max) in [(8.0, 5.0), (12.0, 4.5), (15.0, 3.2)] {
            for (l, slant) in [(6.0, 0.0), (20.0, 0.0), (20.3, -4.0)] {
                let (r1, r2) = ([pt(0.0, 0.0), pt(l, 0.0)], [pt(0.0, wide), pt(l + slant, wide)]);
                for s in [None, Some(r1[0]), Some(r2[0]), Some(pt(0.0, wide / 2.0))] {
                    for e in [r1[1], r2[1]] {
                        let st = StitchParams::Satin(SatinParams { max_stitch_length: max, ..SatinParams::default() });
                        let paths = vec![SubPath::polyline(&r1, false), SubPath::polyline(&r2, false)];
                        let runs = generate(&obj(paths, st, s.map(|s| [s.x, s.y]), Some([e.x, e.y])), &f);
                        // the last stitches only: the one from the underlay to the first row is not split
                        let mut last: Vec<_> = runs.into_iter().flatten().collect();
                        last.drain(..last.len() - 8);
                        let (_, longest, _, q) = sewn(&[last]);
                        if q.dist(e) > 0.06 || longest > max + 0.5 {
                            bad.push(format!("{wide} wide, at most {max}, {l} long, slant {slant}, {s:?} → {e:?}: {:.1} mm from E, longest {longest:.1}", q.dist(e)));
                        }
                    }
                }
            }
        }
        assert!(bad.is_empty(), "{} of 72\n{}", bad.len(), bad.join("\n"));
    }

    // NOVAstitch (module 0, board B99): a satin whose rows are split, E on a corner of a slanted head or anywhere in the
    // column: the stitch that closes at E lies on the cover and is split as the rows are (it was one, 12.1 mm on 12)
    #[test]
    fn a_split_satin_closes_at_e_with_no_stitch_longer_than_its_rows() {
        let f = Fabric::Cotton.profile();
        let (mut n, mut bad) = (0, Vec::<String>::new());
        for (wide, max) in [(8.0, 5.0), (12.0, 4.0), (15.0, 3.2)] {
            for (l, slant) in [(20.0, 0.0), (20.0, 3.0), (20.3, -4.0), (30.0, 6.0), (30.0, -6.0)] {
                for bisatin in [false, true] {
                    let (r1, r2) = ([pt(0.0, 0.0), pt(l, 0.0)], [pt(0.0, wide), pt(l + slant, wide)]);
                    for s in [r1[0], r2[0], pt(0.0, wide / 2.0), r1[1], r2[1]] {
                        for e in [r1[1], r2[1], r1[0], r2[0], r1[1].lerp(r2[1], 0.25), pt(l / 2.0, 0.0), pt(l / 2.0, wide), pt(l / 2.0, wide / 2.0)] {
                            if s.dist(e) < 1e-9 {
                                continue;
                            }
                            let st = StitchParams::Satin(SatinParams { max_stitch_length: max, bisatin, ..SatinParams::default() });
                            let paths = vec![SubPath::polyline(&r1, false), SubPath::polyline(&r2, false)];
                            let mut last: Vec<_> = generate(&obj(paths, st, Some([s.x, s.y]), Some([e.x, e.y])), &f).into_iter().flatten().collect();
                            last.drain(..last.len() - 8);
                            let (_, longest, _, q) = sewn(&[last]);
                            n += 1;
                            // up to 0.3 mm: on the last row's needle (board B216, contract rev 2812)
                            if q.dist(e) > 0.3 + 1e-6 || longest > max + 0.5 {
                                bad.push(format!("{wide} wide, at most {max}, {l} long, slant {slant}, bisatin {bisatin}, {s:?} → {e:?}: {:.1} mm from E, longest {longest:.1}", q.dist(e)));
                            }
                        }
                    }
                }
            }
        }
        assert!(bad.is_empty(), "{} of {n}\n{}", bad.len(), bad.join("\n"));
    }

    // NOVAstitch (module 0, board B96): a satin shorter than it is wide, S and E on the corners of its two heads:
    // it ends at E. The head was chosen by the distance from the heads' middles, and a corner of one head may
    // be nearer the middle of the other (up to 6 mm away from E). The rails as drawn: the automatic direction
    // may take such a column's long sides for its heads
    #[test]
    fn a_satin_shorter_than_wide_ends_at_e_on_a_corner() {
        let f = Fabric::Cotton.profile();
        let widths = [0.3, 0.6, 1.0, 2.0, 4.0, 6.0];
        let mut bad: Vec<String> = Vec::new();
        for l in [1.0, 1.5, 2.0, 2.5, 3.0, 5.0] {
            for (w0, w1) in widths.iter().flat_map(|&a| widths.iter().map(move |&b| (a, b))) {
                let (r1, r2) = ([pt(0.0, 0.0), pt(l, 0.0)], [pt(0.0, w0), pt(l, w1)]);
                for (s, e) in [(r1[0], r1[1]), (r1[0], r2[1]), (r2[0], r1[1]), (r2[0], r2[1])] {
                    let st = StitchParams::Satin(SatinParams { reverse_rails: crate::model::RailReverse::None, ..SatinParams::default() });
                    let paths = vec![SubPath::polyline(&r1, false), SubPath::polyline(&r2, false)];
                    let (_, _, _, q) = sewn(&generate(&obj(paths, st, Some([s.x, s.y]), Some([e.x, e.y])), &f));
                    // up to 0.3 mm: on the last row's needle (board B216, contract rev 2812)
                    if q.dist(e) > 0.3 + 1e-6 {
                        bad.push(format!("{l} long, {w0}–{w1} wide, {s:?} → {e:?}: {:.1} mm from E", q.dist(e)));
                    }
                }
            }
        }
        assert!(bad.is_empty(), "{} of 864\n{}", bad.len(), bad[..bad.len().min(5)].join("\n"));
    }

    // NOVAstitch (module 0, contract rev 2299): a motif stays on the side of the line it was drawn on,
    // whichever way the line is sewn (b, test per tipo «motivi al contrario»: scallop, loop and cross
    // went over to the other side)
    #[test]
    fn a_motif_sewn_the_other_way_stays_on_its_side() {
        let line = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(30.0, 0.0)], false)];
        let f = Fabric::Cotton.profile();
        let pts = |runs: Vec<Run>| -> Vec<Point> { runs.into_iter().flatten().map(|q| q.0).collect() };
        for kind in [MotifKind::Wave, MotifKind::Zigzag, MotifKind::Scallop, MotifKind::Loop, MotifKind::Diamond, MotifKind::Cross] {
            let st = StitchParams::Running(RunningParams { motif: Some(MotifParams { kind, size: 4.0 }), ..Default::default() });
            let fwd = pts(generate(&obj(line.clone(), st.clone(), None, None), &f));
            let mut want = fwd.clone();
            want.reverse();
            // from the far end: the engine's hint (the line before ended there) or the user's start
            for back in [pts(generate_with(&obj(line.clone(), st.clone(), None, None), &f, Some(pt(30.0, 0.0)))), pts(generate(&obj(line.clone(), st.clone(), Some([30.0, 0.0]), None), &f))] {
                assert_eq!(back.len(), want.len(), "{kind:?}");
                assert!(back.iter().zip(&want).all(|(a, b)| a.dist(*b) < 1e-9), "{kind:?}: the same stitches, sewn the other way");
            }
        }
    }

    #[test]
    fn satin_reverses_for_start() {
        let line = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(30.0, 0.0)], false)];
        let st = StitchParams::Satin(SatinParams { center_walk: false, ..Default::default() });
        let (a, _) = first_last(&generate(&obj(line, st, Some([30.0, 0.0]), None), &Fabric::Cotton.profile()));
        assert!(a.x > 28.0, "satin starts at the far end: {a:?}");
    }

    /// NOVAstitch (module 0, contract rev 2319): S and E on the same head of a satin: from S, under the column to the
    /// other head, the satin back, out at E (before, E was left out and the satin ended on the other head).
    #[test]
    fn a_satin_with_s_and_e_on_one_head_comes_back_to_e() {
        let rails = vec![SubPath::polyline(&[pt(10.0, 40.0), pt(60.0, 40.0)], false), SubPath::polyline(&[pt(10.0, 46.0), pt(60.0, 46.0)], false)];
        let sp = SatinParams { center_walk: false, contour_underlay: true, zigzag_underlay: true, underlay_auto: false, ..Default::default() };
        let f = Fabric::Cotton.profile();
        for (s, e, x, y) in [(pt(10.3, 40.8), pt(10.3, 45.2), 10.0, 60.0), (pt(59.7, 45.2), pt(59.7, 40.8), 60.0, 10.0)] {
            let runs = generate(&obj(rails.clone(), StitchParams::Satin(sp.clone()), Some([s.x, s.y]), Some([e.x, e.y])), &f);
            let all: Vec<(Point, u8)> = runs.into_iter().flatten().collect();
            assert!(all[0].0.dist(s) < 1e-6, "starts at S: {:?}", all[0]);
            let (last, _) = *all.last().unwrap();
            assert!(last.dist(e) < 1.0 && (last.x - x).abs() < 1.0, "ends at E, on the head it began: {last:?}");
            let cover: Vec<Point> = all[1..].iter().filter(|q| q.1 == 0).map(|q| q.0).collect();
            assert!((cover[0].x - y).abs() < 1.0, "the satin begins on the other head: {:?}", cover[0]);
            assert!(all.iter().take_while(|q| q.1 != 0 || q.0.dist(s) < 1e-6).any(|q| (q.0.x - y).abs() < 1.0), "under the column to the other head before the satin");
            // #471: up to the rail inside the column, not along the head's line (one stitch there: the satin's first)
            let way: Vec<Point> = all.iter().skip(1).take_while(|q| q.1 != 0).filter(|q| q.1 & crate::plan::flags::TRAVEL != 0 && q.1 & crate::plan::flags::UNDERLAY == 0).map(|q| q.0).collect();
            assert!(way.iter().filter(|q| (q.x - y).abs() < 0.05).count() <= 1, "along the head's line: {way:?}");
            // rev 2326: it goes up almost parallel to the head, 0.3–0.4 mm inside the column
            assert!(way.iter().filter(|q| (0.3..=0.4).contains(&(q.x - y).abs())).count() >= 2, "up 0.3–0.4 mm inside the head: {way:?}");
        }
        // a festone, a bisatin, foam: as before (not this way)
        let festone = SatinParams { method: SatinMethod::EStitch, ..sp.clone() };
        let bisatin = SatinParams { bisatin: true, ..sp.clone() };
        let foam = SatinParams { foam: Some(FoamOptions { contour_passes: 1, density_factor: 1.45, caps: true }), ..sp.clone() };
        for q in [festone, bisatin, foam] {
            assert!(satin::satin_same_head(&rails, &q, &f, Some(pt(10.3, 40.8)), Some(pt(10.3, 45.2))).is_none());
        }
        // S and E in the middle, or on different heads: not this way
        assert!(satin::satin_same_head(&rails, &sp, &f, Some(pt(30.0, 43.0)), Some(pt(40.0, 43.0))).is_none());
        assert!(satin::satin_same_head(&rails, &sp, &f, Some(pt(10.3, 40.8)), Some(pt(59.7, 45.2))).is_none());
    }

    #[test]
    fn fill_starts_and_ends_near_points() {
        let sq = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(20.0, 0.0), pt(20.0, 20.0), pt(0.0, 20.0)], true)];
        let st = StitchParams::Fill(FillParams { underlay: false, ..Default::default() });
        let runs = generate(&obj(sq, st, Some([19.0, 19.0]), Some([1.0, 1.0])), &Fabric::Cotton.profile());
        let (a, b) = first_last(&runs);
        assert!(a.dist(pt(20.0, 20.0)) < 2.0, "start {a:?}");
        assert!(b.dist(pt(1.0, 1.0)) < 0.5, "end {b:?}");
    }
}

#[cfg(test)]
mod pattern_tests {
    use super::*;
    use crate::geom::pt;
    use crate::model::*;

    fn obj(paths: Vec<SubPath>, stitch: StitchParams, patterns: Vec<StitchPattern>) -> Object {
        Object {
            id: "o".into(),
            name: "o".into(),
            thread: "t".into(),
            visible: true,
            locked: false,
            paths,
            stitch,
            trim_after: false,
            stop_after: false,
            ties: Default::default(),
            force_lock: false,
            min_stitch: None,
            min_jump: None,
            patterns,
            clone: None,
            start: None,
            end: None,
            lock: None,
            color_sort_index: None, lettering: None, sewn_for: None,
            link: None,
            span: None, along: None,
            visit_of: None,
        }
    }
    fn pts(o: &Object) -> Vec<Point> {
        generate(o, &Fabric::Cotton.profile()).into_iter().flatten().map(|x| x.0).collect()
    }

    #[test]
    fn line_patterns_add_points_where_stitches_cross_them() {
        let line = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(20.0, 0.0)], false)];
        let run = StitchParams::Running(RunningParams { length: 5.0, ..Default::default() });
        let marks = |interval: Vec<u32>, offset: u32| StitchPattern {
            paths: (1..8).map(|k| SubPath::polyline(&[pt(k as f64 * 2.3, -1.0), pt(k as f64 * 2.3, 1.0)], false)).collect(),
            add: true,
            remove: false,
            interval,
            offset,
        };
        let plain = pts(&obj(line.clone(), run.clone(), vec![]));
        let all = pts(&obj(line.clone(), run.clone(), vec![marks(vec![], 0)]));
        assert_eq!(all.len(), plain.len() + 7, "a point at every crossing");
        assert!(all.iter().any(|p| (p.x - 2.3).abs() < 1e-9));
        let every_other = pts(&obj(line.clone(), run.clone(), vec![marks(vec![2], 0)]));
        assert_eq!(every_other.len(), plain.len() + 4, "every second crossing, the first included (Ink/Stitch)");
        let skipped = pts(&obj(line, run, vec![marks(vec![], 3)]));
        assert_eq!(skipped.len(), plain.len() + 4, "the first three skipped");
    }

    #[test]
    fn shape_patterns_leave_out_points_inside_but_keep_row_ends() {
        let sq = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(30.0, 0.0), pt(30.0, 30.0), pt(0.0, 30.0)], true)];
        let fill = StitchParams::Fill(FillParams { underlay: false, ..Default::default() });
        let hole = StitchPattern { paths: vec![SubPath::polyline(&[pt(10.0, 10.0), pt(20.0, 10.0), pt(20.0, 20.0), pt(10.0, 20.0)], true)], add: false, remove: true, interval: vec![], offset: 0 };
        // the rows' needle points (travel under the rows is kept, as its points are)
        let rows = |o: &Object| -> Vec<Point> { generate(o, &Fabric::Cotton.profile()).into_iter().flatten().filter(|x| x.1 == 0).map(|x| x.0).collect() };
        let inside = |v: &[Point]| v.iter().filter(|p| p.x > 10.5 && p.x < 19.5 && p.y > 10.5 && p.y < 19.5).count();
        let plain = rows(&obj(sq.clone(), fill.clone(), vec![]));
        let holed = rows(&obj(sq, fill, vec![hole]));
        assert!(inside(&plain) > 20);
        assert_eq!(inside(&holed), 0, "no needle points inside the pattern");
        assert!(holed.len() < plain.len());
    }
}

#[cfg(test)]
mod loop_tests {
    use super::*;
    use crate::geom::pt;

    #[test]
    fn a_closed_path_begins_on_the_side_at_s_and_ends_the_shorter_way_at_e() {
        let sq = vec![pt(0.0, 0.0), pt(10.0, 0.0), pt(10.0, 10.0), pt(0.0, 10.0), pt(0.0, 0.0)];
        let out = loop_from(&sq, pt(10.5, 4.0), None);
        assert!(out[0].dist(pt(10.0, 4.0)) < 1e-9 && out.last().unwrap().dist(pt(10.0, 4.0)) < 1e-9, "a new node on the side, the whole way round");
        let out = loop_from(&sq, pt(10.5, 4.0), Some(pt(5.0, 10.5)));
        assert!(out.last().unwrap().dist(pt(5.0, 10.0)) < 1e-9, "ends at the point nearest E");
        // after the loop (6 points), on over the top-right corner: the shorter way
        assert!(out[6..].iter().all(|q| q.y >= 4.0 - 1e-9 && q.x >= 5.0 - 1e-9), "{:?}", &out[6..]);
    }
}
