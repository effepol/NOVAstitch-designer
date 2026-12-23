//! Lock stitches, after Ink/Stitch (`lib/stitch_plan/lock_stitch.py`).
//!
//! * Half stitch (Ink/Stitch's default): back and forth half a stitch along
//!   the path — "0 0.5 1 0.5 0" of a stitch length kept within 0.5–1.5 mm.
//! * Back and forth: "1 1 −1 −1" times a fixed length along the path.
//! * Arrow, bowtie, cross, star, simple, triangle, zig-zag: small shapes
//!   (SVG paths in mm, scaled by a percentage) turned so their last segment —
//!   the direction mark — points along the first stitch.
//!
//! `path` is the stitching from the lock point on: for a start lock the
//! stitches ahead, for an end lock the stitches behind, nearest first.

use crate::geom::{pt, Point};
use crate::model::LockStyle;

/// The SVG path of a shape lock (`None`: not a shape lock).
fn shape(style: LockStyle) -> Option<&'static str> {
    Some(match style {
        LockStyle::Arrow => "M 0.5,0.3 0.3,1.31 -0.11,0.68 H 0.9 L 0.5,1.31 0.4,0.31 V 0.31 1.3",
        LockStyle::Bowtie => "M 0,0 -0.39,0.97 0.3,0.03 0.14,1.02 0,0 V 0.15",
        LockStyle::Cross => "M 0,0 -0.7,-0.7 0.7,0.7 0,0 -0.7,0.7 0.7,-0.7 0,0 -0,-0.7",
        LockStyle::Star => "M 0.67,-0.2 C 0.27,-0.06 -0.22,0.11 -0.67,0.27 L 0.57,0.33 -0.5,-0.27 0,0.67 V 0 -0.5",
        LockStyle::Simple => "M -0.03,0 0.09,0.81 0,1.49 V 0 0.48",
        LockStyle::Triangle => "M -0.26,0.33 H 0.55 L 0,0.84 V 0 L 0.34,0.82",
        LockStyle::Zigzag => "M -0.25,0.2 0.17,0.77 -0.22,1.45 0.21,2.05 -0.03,3 0,0",
        LockStyle::HalfStitch | LockStyle::BackForth => return None,
    })
}

/// The end points of a simple absolute SVG path (M, L, H, V, C).
fn end_points(d: &str) -> Vec<Point> {
    let mut out: Vec<Point> = Vec::new();
    let mut cur = pt(0.0, 0.0);
    let mut cmd = 'M';
    let mut nums: Vec<f64> = Vec::new();
    let flush = |cmd: char, nums: &mut Vec<f64>, cur: &mut Point, out: &mut Vec<Point>| {
        match cmd {
            'M' | 'L' => {
                for c in nums.chunks(2).filter(|c| c.len() == 2) {
                    *cur = pt(c[0], c[1]);
                    out.push(*cur);
                }
            }
            'H' => {
                for x in nums.iter() {
                    *cur = pt(*x, cur.y);
                    out.push(*cur);
                }
            }
            'V' => {
                for y in nums.iter() {
                    *cur = pt(cur.x, *y);
                    out.push(*cur);
                }
            }
            'C' => {
                for c in nums.chunks(6).filter(|c| c.len() == 6) {
                    *cur = pt(c[4], c[5]);
                    out.push(*cur);
                }
            }
            _ => {}
        }
        nums.clear();
    };
    for tok in d.replace(',', " ").split_whitespace() {
        match tok.chars().next() {
            Some(c) if c.is_ascii_alphabetic() => {
                flush(cmd, &mut nums, &mut cur, &mut out);
                cmd = c.to_ascii_uppercase();
            }
            _ => {
                if let Ok(v) = tok.parse::<f64>() {
                    nums.push(v);
                }
            }
        }
    }
    flush(cmd, &mut nums, &mut cur, &mut out);
    out
}

/// A point `d` along the path (negative: back along its first stitch).
fn along(path: &[Point], d: f64) -> Point {
    if path.len() < 2 {
        return path[0];
    }
    if d <= 0.0 {
        let u = (path[1] - path[0]).unit();
        return path[0] + u * d;
    }
    let mut left = d;
    for w in path.windows(2) {
        let l = w[0].dist(w[1]);
        if left <= l {
            return w[0] + (w[1] - w[0]) * (left / l.max(1e-12));
        }
        left -= l;
    }
    path[path.len() - 1]
}

/// NOVAstitch (Signor Poletti, rev 1988 point 1, rev 2146): the longest back-and-forth step (mm) of the
/// general setting (the machine section, its base and the presets). An object's own lock is sewn as written.
pub const MAX_BACK_FORTH: f64 = 1.0;

/// NOVAstitch (module 0, B60, contract rev 2450, chosen by the Signor Poletti): the shortest stitch (mm) of a shape
/// lock made smaller to stay in its column; below it the lock is sewn back and forth. Not tried on fabric.
pub const MIN_FIGURE_STITCH: f64 = 0.3;
/// A point this far (mm) from the column's stitches still counts as on them.
const ON_COLUMN: f64 = 0.05;
/// The way of the column is read this far (mm) from the row the lock is on.
const COLUMN_WAY: f64 = 1.0;

/// A shape lock may begin this far (mm) into the column from the row it is on, before it is made smaller.
const SLIDE: f64 = 0.5;

/// How a shape lock is sewn on a satin column (`in_column`).
#[derive(Clone, Debug, PartialEq)]
pub enum ColumnLock {
    /// The shape, along the column.
    Shape(Vec<Point>),
    /// Too small there: back and forth.
    BackForth,
}

/// NOVAstitch (module 0, B60, contract rev 2446 and 2450, chosen by the Signor Poletti): a shape lock on a satin lies
/// along the column, from the centre of the row nearest the lock point `at`, and is made smaller only when it
/// does not fit; never larger than the written scale, which the file keeps. Filum turned it along the first
/// stitch, across the column, and it went out of it. `cover`: the column's stitches without underlay, in sewing
/// order. When the shape made smaller would have stitches under [`MIN_FIGURE_STITCH`]: back and forth. `None`:
/// not a shape lock, or no row to lie on (sewn as anywhere else).
pub fn in_column(style: LockStyle, at: Point, cover: &[Point], scale_pct: f64, end: bool) -> Option<ColumnLock> {
    let pts = end_points(shape(style)?);
    if pts.len() < 3 {
        return None;
    }
    // the shape along its direction mark (u) and across it (v), from the mark's start
    let (m0, m1) = (pts[pts.len() - 2], pts[pts.len() - 1]);
    let mark = (m1 - m0).unit();
    let uv: Vec<Point> = pts[..pts.len() - 2].iter().map(|q| pt((*q - m0).dot(mark), (*q - m0).dot(pt(-mark.y, mark.x)))).collect();
    let (lo, hi) = uv.iter().fold((0.0_f64, 0.0_f64), |(a, b), q| (a.min(q.x), b.max(q.x)));
    let side = uv.iter().map(|q| q.y.abs()).fold(1e-9, f64::max);
    // the column's rows: a long stitch split at needle points is one
    let mut edge: Vec<Point> = Vec::new();
    for &q in cover {
        if edge.last().is_some_and(|l| l.dist(q) < 1e-6) {
            continue;
        }
        if let [.., a, b] = edge[..] {
            let (u, w) = ((b - a).unit(), q - b);
            if w.dot(u) > 0.0 && (w - u * w.dot(u)).length() < ON_COLUMN {
                edge.pop();
            }
        }
        edge.push(q);
    }
    let mids: Vec<Point> = edge.windows(2).map(|w| (w[0] + w[1]) * 0.5).collect();
    let row = (0..mids.len()).min_by(|&a, &b| seg_dist(at, edge[a], edge[a + 1]).total_cmp(&seg_dist(at, edge[b], edge[b + 1])))?;
    let (centre, width) = (mids[row], edge[row].dist(edge[row + 1]));
    let written = scale_pct.max(1.0) / 100.0;
    let need = (hi - lo) * written;
    // along the column on the side with more room
    let room = |way: &mut dyn Iterator<Item = &Point>| {
        let (mut far, mut length) = (centre, 0.0_f64);
        for q in way {
            let d = q.dist(centre);
            if far.dist(centre) < COLUMN_WAY && d > far.dist(centre) {
                far = *q;
            }
            length = length.max(d);
            if length >= need.max(COLUMN_WAY) {
                break;
            }
        }
        (far, length)
    };
    let (ahead, behind) = (room(&mut mids[row..].iter()), room(&mut mids[..=row].iter().rev()));
    let (far, length) = if ahead.1 >= behind.1 { ahead } else { behind };
    if length < 1e-6 {
        return Some(ColumnLock::BackForth);
    }
    let u = (far - centre).unit();
    let inside = |q: Point| edge.windows(2).any(|w| seg_dist(q, w[0], w[1]) < ON_COLUMN) || edge.windows(3).any(|w| in_triangle(q, w[0], w[1], w[2]));
    let mut k = written.min(width / 2.0 / side).min(length / (hi - lo).max(1e-9));
    loop {
        let placed = |slide: f64| -> Vec<Point> { uv.iter().map(|q| centre + u * ((q.x - lo) * k + slide) + pt(-u.y, u.x) * (q.y * k)).collect() };
        let shortest = placed(0.0).windows(2).map(|w| w[0].dist(w[1])).filter(|d| *d > 1e-6).fold(f64::INFINITY, f64::min);
        if k < written && shortest < MIN_FIGURE_STITCH {
            return Some(ColumnLock::BackForth);
        }
        // as it is, else a little further in: a slanted last row leaves a corner out at any size
        let steps = (SLIDE / 0.1).round() as usize;
        let fits = (0..=steps).map(|n| placed(n as f64 * 0.1)).find(|p| p.iter().all(|q| inside(*q)));
        if let Some(mut out) = fits.or_else(|| (k * (hi - lo) < 0.1).then(|| placed(0.0))) {
            if end {
                out.reverse();
            }
            return Some(ColumnLock::Shape(out));
        }
        k *= 0.95;
    }
}

fn seg_dist(p: Point, a: Point, b: Point) -> f64 {
    let d = b - a;
    let l2 = d.length_sq();
    let t = if l2 < 1e-12 { 0.0 } else { ((p - a).dot(d) / l2).clamp(0.0, 1.0) };
    (a + d * t).dist(p)
}

fn in_triangle(p: Point, a: Point, b: Point, c: Point) -> bool {
    let s = |a: Point, b: Point| (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    let (x, y, z) = (s(a, b), s(b, c), s(c, a));
    (x >= 0.0 && y >= 0.0 && z >= 0.0) || (x <= 0.0 && y <= 0.0 && z <= 0.0)
}

/// The lock stitches at `path[0]` (see the module docs), without the lock
/// point itself where the path already holds it.
pub fn lock_points(style: LockStyle, path: &[Point], scale_pct: f64, length_mm: f64, end: bool) -> Vec<Point> {
    let path: Vec<Point> = {
        let mut p: Vec<Point> = Vec::with_capacity(path.len());
        for q in path {
            if p.last().is_none_or(|l: &Point| l.dist(*q) > 1e-6) {
                p.push(*q);
            }
        }
        p
    };
    if path.is_empty() {
        return vec![];
    }
    let origin = path[0];
    match style {
        LockStyle::HalfStitch => {
            // the direction of the first stitch longer than 0.5 mm, 0.5–1.5 mm long
            let near = path.iter().skip(1).take(15);
            let (dir, len) = near
                .clone()
                .find(|q| q.dist(origin) > 0.5)
                .map(|q| ((*q - origin).unit(), q.dist(origin).clamp(0.5, 1.5)))
                // NOVAstitch (module 0, B16, B24–B26): an object whose stitches all lie within 0.5 mm (a satin
                // serif): towards its farthest stitch and no longer, so the lock stays on what it sewed
                .or_else(|| near.max_by(|a, b| a.dist(origin).total_cmp(&b.dist(origin))).filter(|q| q.dist(origin) > 1e-6).map(|q| ((*q - origin).unit(), q.dist(origin))))
                .unwrap_or((pt(1.0, 0.0), 0.5));
            let deltas: &[f64] = if end { &[0.5, 1.0, 0.5, 0.0] } else { &[0.0, 0.5, 1.0, 0.5, 0.0] };
            deltas.iter().map(|d| origin + dir * (d * len)).collect()
        }
        LockStyle::BackForth => {
            let a = length_mm.max(0.1);
            let ds: &[f64] = if end { &[a, 2.0 * a, a, 0.0] } else { &[0.0, a, 2.0 * a, a] };
            ds.iter().map(|d| along(&path, *d)).collect()
        }
        _ => {
            let Some(d) = shape(style) else { return vec![] };
            let k = scale_pct.max(1.0) / 100.0;
            let pts: Vec<Point> = end_points(d).into_iter().map(|q| q * k).collect();
            if pts.len() < 3 || path.len() < 2 {
                return vec![];
            }
            // the direction mark (last segment) along the first stitch, its start on the lock point
            let (m0, m1) = (pts[pts.len() - 2], pts[pts.len() - 1]);
            let turn = (path[1] - path[0]).y.atan2((path[1] - path[0]).x) - (m1 - m0).y.atan2((m1 - m0).x);
            let (c, s) = (turn.cos(), turn.sin());
            let mut out: Vec<Point> = pts[..pts.len() - 2]
                .iter()
                .map(|q| {
                    let v = *q - m0;
                    origin + pt(v.x * c - v.y * s, v.x * s + v.y * c)
                })
                .collect();
            if end {
                out.reverse();
            }
            out
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn half_stitch_goes_half_way_and_back() {
        let path = [pt(0.0, 0.0), pt(2.0, 0.0), pt(4.0, 0.0)];
        let p = lock_points(LockStyle::HalfStitch, &path, 100.0, 0.7, false);
        let xs: Vec<f64> = p.iter().map(|q| q.x).collect();
        assert_eq!(xs, vec![0.0, 0.75, 1.5, 0.75, 0.0]);
    }

    #[test]
    fn shape_locks_point_along_the_stitch() {
        // the direction mark turned onto the first stitch: the lock ends next to the path
        for style in [LockStyle::Arrow, LockStyle::Bowtie, LockStyle::Cross, LockStyle::Star, LockStyle::Simple, LockStyle::Triangle, LockStyle::Zigzag] {
            let path = [pt(10.0, 10.0), pt(10.0, 15.0)];
            let p = lock_points(style, &path, 100.0, 0.7, false);
            assert!(p.len() >= 3, "{style:?}");
            // every lock stitch stays within a few mm of the lock point
            assert!(p.iter().all(|q| q.dist(path[0]) < 3.5), "{style:?}: {p:?}");
        }
        // scaled
        let big = lock_points(LockStyle::Cross, &[pt(0.0, 0.0), pt(5.0, 0.0)], 200.0, 0.7, false);
        let small = lock_points(LockStyle::Cross, &[pt(0.0, 0.0), pt(5.0, 0.0)], 100.0, 0.7, false);
        let reach = |v: &Vec<Point>| v.iter().map(|q| q.length()).fold(0.0, f64::max);
        assert!((reach(&big) / reach(&small) - 2.0).abs() < 1e-6);
    }

    const SHAPES: [LockStyle; 7] = [LockStyle::Arrow, LockStyle::Bowtie, LockStyle::Cross, LockStyle::Star, LockStyle::Simple, LockStyle::Triangle, LockStyle::Zigzag];

    #[test]
    fn a_shape_lock_on_a_satin_lies_along_the_column_and_inside_it() {
        // NOVAstitch (module 0, B60, contract rev 2446, 2450): columns along x, rows 0.4 mm apart, from x 0 to `long`
        let column = |wide: f64, long: f64| -> Vec<Point> { (0..=(long / 0.2) as usize).map(|k| pt(k as f64 * 0.2, if k % 2 == 0 { 0.0 } else { wide })).collect() };
        for style in SHAPES {
            let full = end_points(shape(style).unwrap()).len() - 2;
            for (wide, long) in [(4.0, 20.0), (1.5, 20.0), (0.8, 20.0), (4.0, 3.0)] {
                let c = column(wide, long);
                for (at, end) in [(c[0], false), (*c.last().unwrap(), true)] {
                    match in_column(style, at, &c, 100.0, end).unwrap() {
                        ColumnLock::Shape(p) => {
                            assert_eq!(p.len(), full);
                            assert!(p.iter().all(|q| q.x > -0.06 && q.x < long + 0.06 && q.y > -0.06 && q.y < wide + 0.06), "{style:?} on {wide} x {long}: {p:?}");
                            assert!(p.windows(2).map(|w| w[0].dist(w[1])).filter(|d| *d > 1e-6).all(|d| d >= MIN_FIGURE_STITCH));
                        }
                        ColumnLock::BackForth => assert!(wide < 4.0, "{style:?} on {wide} x {long}"),
                    }
                }
            }
            // room for it: as written, never larger
            let reach = |p: ColumnLock| match p {
                ColumnLock::Shape(p) => p.iter().flat_map(|a| p.iter().map(move |b| a.dist(*b))).fold(0.0, f64::max),
                ColumnLock::BackForth => panic!("{style:?}"),
            };
            let (c, straight) = (column(8.0, 30.0), [pt(0.0, 0.0), pt(5.0, 0.0)]);
            let asked = reach(ColumnLock::Shape(lock_points(style, &straight, 100.0, 0.7, false)));
            assert!((reach(in_column(style, c[0], &c, 100.0, false).unwrap()) - asked).abs() < 1e-6, "{style:?}");
            assert!((reach(in_column(style, c[0], &c, 50.0, false).unwrap()) - asked / 2.0).abs() < 1e-6, "{style:?}");
            // a column of half a millimetre: back and forth
            assert_eq!(in_column(style, pt(0.0, 0.0), &column(0.3, 0.4), 100.0, false), Some(ColumnLock::BackForth), "{style:?}");
        }
        assert_eq!(in_column(LockStyle::HalfStitch, pt(0.0, 0.0), &column(4.0, 20.0), 100.0, false), None);
    }

    #[test]
    fn back_and_forth_follows_the_path() {
        let path = [pt(0.0, 0.0), pt(0.0, 3.0)];
        let p = lock_points(LockStyle::BackForth, &path, 100.0, 0.5, false);
        let ys: Vec<f64> = p.iter().map(|q| q.y).collect();
        assert_eq!(ys, vec![0.0, 0.5, 1.0, 0.5]);
    }
}
