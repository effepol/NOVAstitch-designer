//! NOVAstitch (module 0, contract rev 2469, with r and b): the shape the design has once sewn, to say whether a needle
//! point of a way between two objects falls on it or on bare fabric. The definition of the bench: a satin, a layered 3D
//! and a fill are the triangles between three stitches in a row; every other object is the line of its stitches. The
//! passages the optimizer writes are ways, not shape. (The bench leaves out the running stitch of a lettering or a group
//! too; the engine is not given what is in a group: a point on one of those lines counts as on the shape, sewn as before.)

use crate::geom::{CellMap, Point};
use crate::flags;
use crate::model::{Object, StitchParams};
use crate::stitches::Run;

/// Half a thread (mm) around the triangles, and around a line.
const THREAD: f64 = 0.2;
const LINE: f64 = 0.1;
/// A point this far (mm) from the shape is still on it.
const TOLERANCE: f64 = 0.3;

struct Piece {
    a: Point,
    b: Point,
    c: Point,
    near: f64,
}

pub struct Sewn {
    pieces: Vec<Piece>,
    grid: CellMap<Vec<u32>>,
}

const CELL: f64 = 2.0;

pub(crate) fn is_passage(id: &str) -> bool {
    id.rsplit_once("-rp").is_some_and(|(_, n)| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()))
}

impl Sewn {
    /// The shape of the objects `items`, each with its stitches.
    pub fn new<'a>(items: impl Iterator<Item = (&'a Object, &'a [Run])>) -> Sewn {
        let mut s = Sewn { pieces: Vec::new(), grid: Default::default() };
        for (o, runs) in items {
            let area = matches!(o.stitch, StitchParams::Satin(_) | StitchParams::Layered3d(_) | StitchParams::Fill(_));
            if is_passage(&o.id) {
                continue;
            }
            for run in runs {
                // a command, underlay or travel between two stitches: no thread of the cover from one to the other
                for row in run.split(|q| q.1 & (flags::COMMANDS | flags::UNDERLAY | flags::TRAVEL) != 0) {
                    let at = |k: usize| row[k.min(row.len() - 1)].0;
                    let (step, near) = if area { (2, THREAD) } else { (1, LINE) };
                    for k in 0..row.len().saturating_sub(step).max(usize::from(!row.is_empty())) {
                        s.add(Piece { a: at(k), b: at(k + 1), c: at(k + step), near: near + TOLERANCE });
                    }
                }
            }
        }
        s
    }

    fn add(&mut self, p: Piece) {
        let k = self.pieces.len() as u32;
        let cell = |v: f64| (v / CELL).floor() as i64;
        let (x0, x1) = (p.a.x.min(p.b.x).min(p.c.x) - p.near, p.a.x.max(p.b.x).max(p.c.x) + p.near);
        let (y0, y1) = (p.a.y.min(p.b.y).min(p.c.y) - p.near, p.a.y.max(p.b.y).max(p.c.y) + p.near);
        for y in cell(y0)..=cell(y1) {
            for x in cell(x0)..=cell(x1) {
                self.grid.entry((x, y)).or_default().push(k);
            }
        }
        self.pieces.push(p);
    }

    /// Whether `q` is on the shape.
    pub fn holds(&self, q: Point) -> bool {
        let key = ((q.x / CELL).floor() as i64, (q.y / CELL).floor() as i64);
        self.grid.get(&key).is_some_and(|v| {
            v.iter().any(|&k| {
                let p = &self.pieces[k as usize];
                [(p.a, p.b), (p.b, p.c), (p.c, p.a)].iter().any(|&(a, b)| seg_dist(q, a, b) <= p.near) || in_triangle(q, p.a, p.b, p.c)
            })
        })
    }
}

fn seg_dist(p: Point, a: Point, b: Point) -> f64 {
    let d = b - a;
    let l2 = d.length_sq();
    let t = if l2 < 1e-12 { 0.0 } else { ((p - a).dot(d) / l2).clamp(0.0, 1.0) };
    (a + d * t).dist(p)
}

/// Strictly inside: a triangle with no area holds nothing (its sides are measured apart).
fn in_triangle(p: Point, a: Point, b: Point, c: Point) -> bool {
    let s = |a: Point, b: Point| (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    let (x, y, z) = (s(a, b), s(b, c), s(c, a));
    (x > 0.0 && y > 0.0 && z > 0.0) || (x < 0.0 && y < 0.0 && z < 0.0)
}

/// A way between two objects is sewn in running stitches this long at most (mm)…
pub const JOIN_STITCH: f64 = 2.5;
/// …but in one stitch up to this length (mm) where a needle point between its ends would fall on bare fabric (rev 2469).
/// Read by the optimizer's judge too, through `Engine::join_points`: the only place it is written.
pub const ONE_STITCH: f64 = 5.0;

/// The needle points between the ends of a way from `a` to `b`, sewn straight in stitches of `step` mm at most (`JOIN_STITCH`
/// between two objects, the passage's own length inside a passage); `on_shape`: whether a point is on the design's shape.
pub fn between(a: Point, b: Point, step: f64, mut on_shape: impl FnMut(Point) -> bool) -> Vec<Point> {
    let len = a.dist(b);
    let n = (len / step.max(0.1)).ceil().max(1.0) as usize;
    let points: Vec<Point> = (1..n).map(|k| a + (b - a) * (k as f64 / n as f64)).collect();
    if len <= ONE_STITCH && points.iter().any(|q| !on_shape(*q)) { Vec::new() } else { points }
}

/// The run of a passage the optimizer wrote (`-rpN`), with one stitch on each straight stretch between two of its nodes
/// where `between` says so (contract rev 2469, with r). The nodes stay. `None`: nothing to change, or not a plain running
/// stitch on its own path (one in the holes of a line keeps them; bean, repeats and patterns as they are).
pub fn passage(o: &Object, run: &Run, mut on_shape: impl FnMut(Point) -> bool) -> Option<Run> {
    let StitchParams::Running(p) = &o.stitch else { return None };
    let plain = p.repeats <= 1 && p.bean_repeats == 0 && p.bean_pattern.is_empty() && p.length_pattern.is_empty() && p.random_length == 0.0;
    let line = p.ripple.is_none() && p.stem.is_none() && p.motif.is_none() && p.zigzag.is_none() && p.cutwork_needle == 0;
    if !is_passage(&o.id) || o.along.is_some() || !plain || !line || o.paths.len() != 1 || run.len() < 3 {
        return None;
    }
    let path = &o.paths[0];
    let mut nodes: Vec<Point> = path.nodes.iter().map(|n| n.point()).collect();
    if path.closed {
        nodes.push(nodes[0]);
    }
    let same = |a: Point, b: Point| a.dist(b) < 1e-3;
    let node = |q: Point| nodes.iter().any(|n| same(*n, q));
    let mut out: Run = Vec::with_capacity(run.len());
    let mut k = 0;
    while k < run.len() {
        out.push(run[k]);
        // the next needle point on a node, with the points of one straight stretch before it
        let a = run[k].0;
        let next = (k + 1..run.len()).find(|&j| node(run[j].0));
        if let Some(j) = next.filter(|&j| j > k + 1 && node(a)) {
            let b = run[j].0;
            let stretch = nodes.windows(2).any(|w| (same(w[0], a) && same(w[1], b)) || (same(w[0], b) && same(w[1], a)));
            let straight = run[k + 1..j].iter().all(|q| q.1 == 0 && seg_dist(q.0, a, b) < 1e-3);
            if stretch && straight && between(a, b, p.length, &mut on_shape).is_empty() {
                k = j;
                continue;
            }
        }
        k += 1;
    }
    (out.len() < run.len()).then_some(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::geom::pt;

    #[test]
    fn a_way_is_one_stitch_only_where_a_needle_point_falls_on_bare_fabric() {
        let way = |len: f64, bare: bool| between(pt(0.0, 0.0), pt(len, 0.0), JOIN_STITCH, |_| !bare).len();
        // (up to 2.5 mm one stitch, as before; then two; over 5 mm as before even on bare fabric)
        assert_eq!([2.0, 2.6, 4.0, 5.0, 5.1, 8.0].map(|l| way(l, true)), [0, 0, 0, 0, 2, 3]);
        assert_eq!([2.0, 2.6, 4.0, 5.0, 5.1, 8.0].map(|l| way(l, false)), [0, 1, 1, 1, 2, 3]);
    }
}
