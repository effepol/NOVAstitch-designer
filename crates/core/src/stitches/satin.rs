//! Satin columns.
//!
//! Follows Ink/Stitch's model (`lib/elements/satin_column/*`, GPL-3.0-or-later):
//! a satin is two *rails* plus optional *rungs* that split the rails into
//! corresponding sections. Stitch pairs are plotted along both rails with the
//! spacing measured perpendicular to the previous stitch (`plot_points_on_rails`).
//! Supports centre-walk / contour / zig-zag underlay, pull compensation,
//! short-stitch inset in tight curves and satin / E-stitch / S-stitch / zig-zag.
//!
//! Extension over Ink/Stitch: a single open sub-path is treated as a satin
//! *centre line* of `width`, so the "satin column" draw tool needs only one stroke.

use crate::geom::{cumulative_lengths, offset_closed, offset_polyline, polyline_length, project, segment_intersection, substring, point_at, Point};
use crate::model::{SatinMethod, SatinParams, SubPath};
use crate::plan::flags;

use super::fill::variety::Variety;
use super::running::running_stitch;
use super::Run;

const FLATTEN_TOL: f64 = 0.05;

pub struct SatinGeometry {
    /// Corresponding sections (rail0 part, rail1 part).
    pub sections: Vec<(Vec<Point>, Vec<Point>)>,
}

fn flatten_with_nodes(sp: &SubPath) -> (Vec<Point>, Vec<usize>) {
    // Flatten segment by segment, recording the point index of every node.
    let n = sp.nodes.len();
    let mut pts: Vec<Point> = Vec::new();
    let mut node_idx = Vec::with_capacity(n);
    if n == 0 {
        return (pts, node_idx);
    }
    pts.push(sp.nodes[0].point());
    node_idx.push(0);
    let segs = if sp.closed { n } else { n - 1 };
    for s in 0..segs {
        let one = SubPath { nodes: vec![sp.nodes[s], sp.nodes[(s + 1) % n]], closed: false };
        let f = one.flatten(FLATTEN_TOL);
        pts.extend(f.into_iter().skip(1));
        node_idx.push(pts.len() - 1);
    }
    (pts, node_idx)
}

fn rails_should_reverse(r0: &[Point], r1: &[Point]) -> bool {
    let (c0, c1) = (cumulative_lengths(r0), cumulative_lengths(r1));
    let (l0, l1) = (*c0.last().unwrap_or(&0.0), *c1.last().unwrap_or(&0.0));
    let (mut same, mut rev) = (0.0, 0.0);
    for i in 0..10 {
        let t = i as f64 / 10.0;
        let p0 = point_at(r0, &c0, t * l0);
        same += p0.dist(point_at(r1, &c1, t * l1));
        rev += p0.dist(point_at(r1, &c1, (1.0 - t) * l1));
    }
    same > rev
}

/// Which two sub-paths (flattened) are the rails, in path order — Ink/Stitch
/// `SatinColumn.rail_indices`. A rung crosses exactly two other paths: with
/// three paths the rails are the two crossing exactly one (one rung, which
/// may well be longer than short rails), with more the two crossing more
/// than two; otherwise (a "#" or no ladder at all) the two longest.
pub fn rail_indices(paths: &[Vec<Point>]) -> (usize, usize) {
    let n = paths.len();
    if n <= 2 {
        return (0, 1.min(n.saturating_sub(1)));
    }
    let crosses = |a: &[Point], b: &[Point]| a.windows(2).any(|u| b.windows(2).any(|v| segment_intersection(u[0], u[1], v[0], v[1]).is_some()));
    let counts: Vec<usize> = (0..n).map(|i| (0..n).filter(|&j| j != i && crosses(&paths[i], &paths[j])).count()).collect();
    let lens: Vec<f64> = paths.iter().map(|p| polyline_length(p)).collect();
    // 0.1 px in Ink/Stitch
    let min_len = 0.1 * 25.4 / 96.0;
    if n == 3 {
        if let Some(rails) = rails_beside_a_short_rung(paths, &counts) {
            return rails;
        }
    }
    let possible: Vec<usize> = (0..n).filter(|&i| lens[i] > min_len && if n == 3 { counts[i] == 1 } else { counts[i] > 2 }).collect();
    if possible.len() == 2 {
        return (possible[0], possible[1]);
    }
    let mut idx: Vec<usize> = (0..n).collect();
    idx.sort_by(|a, b| lens[*b].partial_cmp(&lens[*a]).unwrap_or(std::cmp::Ordering::Equal));
    (idx[0].min(idx[1]), idx[0].max(idx[1]))
}

/// NOVAstitch (module 0, B136): a rung drawn from one rail's end to the other's may stop a rounding short of one
/// of them (a font's "J": 0.0007 mm). Counted as crossings, that rung and the rail it meets became the rails, and the
/// column was sewn from its foot. Rails do not meet each other: when two of the three paths meet and the third meets
/// none, the third is a rail, and the rung is the one of the two that ends nearest to it.
fn rails_beside_a_short_rung(paths: &[Vec<Point>], counts: &[usize]) -> Option<(usize, usize)> {
    let lone = (0..3).find(|&i| counts[i] == 0)?;
    if counts.iter().sum::<usize>() != 2 {
        return None;
    }
    let cum = cumulative_lengths(&paths[lone]);
    let gap = |i: usize| [paths[i].first(), paths[i].last()].into_iter().flatten().map(|&p| project(&paths[lone], &cum, p).1).fold(f64::MAX, f64::min);
    let (a, b) = ((lone + 1) % 3, (lone + 2) % 3);
    let (a, b) = (a.min(b), a.max(b));
    let rail = if gap(a) < gap(b) { b } else { a };
    Some((lone.min(rail), lone.max(rail)))
}

/// Build satin geometry (rails split into sections) from object sub-paths.
pub fn satin_geometry(paths: &[SubPath], p: &SatinParams) -> Option<SatinGeometry> {
    let usable: Vec<&SubPath> = paths.iter().filter(|s| s.nodes.len() >= 2).collect();
    if usable.is_empty() {
        return None;
    }
    if usable.len() == 1 {
        // centre line → rails by offsetting
        let mut c = usable[0].flatten(FLATTEN_TOL);
        if c.len() < 2 {
            return None;
        }
        if p.reverse {
            c.reverse();
        }
        let w = p.width.max(0.1) * 0.5;
        let (mut r0, mut r1) = if usable[0].closed {
            (offset_closed(&c, -w), offset_closed(&c, w))
        } else {
            (offset_polyline(&c, -w), offset_polyline(&c, w))
        };
        if p.swap_rails {
            std::mem::swap(&mut r0, &mut r1);
        }
        if !p.guides.is_empty() {
            // direction guides: they cut both rails, the stitches turn evenly between them
            let (mut c0, mut c1) = (cumulative_lengths(&r0), cumulative_lengths(&r1));
            let mut cuts = guide_cuts(&p.guides, &r0, &c0, &r1, &c1, p.width.max(0.1) * 2.0);
            // NOVAstitch (module 0, B37): on a closed line a slanted guide across the point where the line closes
            // cuts one rail just after its start and the other just before its end; that section took a sliver of
            // one rail and the whole other one, stitches across the whole shape. The rings start again at that guide
            if usable[0].closed {
                let (l0, l1) = (*c0.last().unwrap_or(&0.0), *c1.last().unwrap_or(&0.0));
                let across = |&(d0, d1): &(f64, f64)| l0 > 0.0 && l1 > 0.0 && (d0 / l0 - d1 / l1).abs() > 0.5;
                if let Some(&(d0, d1)) = cuts.iter().find(|c| across(c)) {
                    r0 = ring_restart(&r0, &c0, d0);
                    r1 = ring_restart(&r1, &c1, d1);
                    (c0, c1) = (cumulative_lengths(&r0), cumulative_lengths(&r1));
                    cuts = guide_cuts(&p.guides, &r0, &c0, &r1, &c1, p.width.max(0.1) * 2.0);
                    // the guide is now at both ends; another across the start (two guides there) is left out
                    let (l0, l1) = (*c0.last().unwrap_or(&0.0), *c1.last().unwrap_or(&0.0));
                    cuts.retain(|&(a, b)| (a / l0 - b / l1).abs() <= 0.5);
                }
            }
            if !cuts.is_empty() {
                return Some(SatinGeometry { sections: sections_from_cuts(&r0, &c0, &r1, &c1, cuts, false) });
            }
        }
        // every vertex pair is a natural rung
        let sections = (1..c.len()).map(|i| (vec![r0[i - 1], r0[i]], vec![r1[i - 1], r1[i]])).collect();
        return Some(SatinGeometry { sections });
    }

    let flat: Vec<Vec<Point>> = usable.iter().map(|s| s.flatten(0.2)).collect();
    let (ia, ib) = rail_indices(&flat);
    let (mut r0, mut n0) = flatten_with_nodes(usable[ia]);
    let (mut r1, mut n1) = flatten_with_nodes(usable[ib]);
    if p.swap_rails {
        std::mem::swap(&mut r0, &mut r1);
        std::mem::swap(&mut n0, &mut n1);
    }
    let (rev0, rev1) = match p.reverse_rails {
        crate::model::RailReverse::Automatic => (false, rails_should_reverse(&r0, &r1)),
        crate::model::RailReverse::None => (false, false),
        crate::model::RailReverse::First => (true, false),
        crate::model::RailReverse::Second => (false, true),
        crate::model::RailReverse::Both => (true, true),
    };
    if rev0 {
        r0.reverse();
        let last = r0.len() - 1;
        n0 = n0.iter().rev().map(|i| last - i).collect();
    }
    if rev1 {
        r1.reverse();
        let last = r1.len() - 1;
        n1 = n1.iter().rev().map(|i| last - i).collect();
    }
    let (c0, c1) = (cumulative_lengths(&r0), cumulative_lengths(&r1));
    let (l0, l1) = (*c0.last().unwrap(), *c1.last().unwrap());

    // rungs → cut positions
    let mut cuts: Vec<(f64, f64)> = Vec::new();
    for (k, sp) in usable.iter().enumerate() {
        if k == ia || k == ib {
            continue;
        }
        let rung = sp.flatten(0.1);
        if rung.len() < 2 {
            continue;
        }
        let hit = |rail: &[Point], cum: &[f64]| -> Option<f64> {
            for w in rung.windows(2) {
                // extend rung slightly so it reliably crosses
                let dir = (w[1] - w[0]).unit() * 0.5;
                let (a, b) = (w[0] - dir, w[1] + dir);
                for i in 1..rail.len() {
                    if let Some((_, q)) = segment_intersection(a, b, rail[i - 1], rail[i]) {
                        return Some(project(rail, cum, q).0);
                    }
                }
            }
            None
        };
        if let (Some(d0), Some(d1)) = (hit(&r0, &c0), hit(&r1, &c1)) {
            cuts.push((d0, d1));
        }
    }
    // direction guides are rungs too
    let width = (0..10).map(|k| point_at(&r0, &c0, l0 * k as f64 / 9.0).dist(point_at(&r1, &c1, l1 * k as f64 / 9.0))).fold(0.0, f64::max);
    cuts.extend(guide_cuts(&p.guides, &r0, &c0, &r1, &c1, width.max(1.0) * 1.5));
    if cuts.is_empty() && n0.len() == n1.len() && n0.len() > 2 {
        // Ink/Stitch convention: equal node counts → nodes act as rungs
        for k in 1..n0.len() - 1 {
            cuts.push((c0[n0[k]], c1[n1[k]]));
        }
    }
    Some(SatinGeometry { sections: sections_from_cuts(&r0, &c0, &r1, &c1, cuts, p.reverse) })
}

/// NOVAstitch (module 0, B37): a closed ring (last point = first) started again at arc position `d`.
fn ring_restart(r: &[Point], c: &[f64], d: f64) -> Vec<Point> {
    let l = *c.last().unwrap_or(&0.0);
    let mut out = substring(r, c, d, l);
    out.extend(substring(r, c, 0.0, d).into_iter().skip(1));
    out
}

/// Rails split at the cuts (arc positions on both rails), in rail order.
fn sections_from_cuts(r0: &[Point], c0: &[f64], r1: &[Point], c1: &[f64], mut cuts: Vec<(f64, f64)>, reverse: bool) -> Vec<(Vec<Point>, Vec<Point>)> {
    let (l0, l1) = (*c0.last().unwrap_or(&0.0), *c1.last().unwrap_or(&0.0));
    cuts.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap());
    let mut sections = Vec::new();
    let (mut s0, mut s1) = (0.0, 0.0);
    for (d0, d1) in cuts.into_iter().chain(std::iter::once((l0, l1))) {
        if d0 - s0 < 1e-6 && d1 - s1 < 1e-6 {
            continue;
        }
        // a guide that would turn back along the second rail is held at the last cut
        let d1c = d1.max(s1);
        sections.push((substring(r0, c0, s0, d0), substring(r1, c1, s1, d1c)));
        s0 = d0;
        s1 = d1c;
    }
    if reverse {
        sections.reverse();
        for (a, b) in sections.iter_mut() {
            a.reverse();
            b.reverse();
        }
    }
    sections
}

/// Where direction guides cross the rails: each guide is taken as a line
/// (lengthened by `reach` both ways, so a short guide still meets both rails)
/// and cut at the crossing nearest its middle on each rail.
fn guide_cuts(guides: &[[[f64; 2]; 2]], r0: &[Point], c0: &[f64], r1: &[Point], c1: &[f64], reach: f64) -> Vec<(f64, f64)> {
    let mut cuts = Vec::new();
    for g in guides {
        let (a, b) = (Point::from_arr(g[0]), Point::from_arr(g[1]));
        let d = b - a;
        if d.length() < 1e-6 {
            continue;
        }
        let u = d.unit();
        let (ea, eb) = (a - u * reach, b + u * reach);
        let mid = a.lerp(b, 0.5);
        let hit = |rail: &[Point], cum: &[f64]| -> Option<f64> {
            let mut best: Option<(f64, f64)> = None;
            for i in 1..rail.len() {
                if let Some((_, q)) = segment_intersection(ea, eb, rail[i - 1], rail[i]) {
                    let dm = q.dist(mid);
                    if best.is_none_or(|bb| dm < bb.0) {
                        best = Some((dm, project(rail, cum, q).0));
                    }
                }
            }
            best.map(|x| x.1)
        };
        if let (Some(d0), Some(d1)) = (hit(r0, c0), hit(r1, c1)) {
            cuts.push((d0, d1));
        }
    }
    cuts
}

fn stitch_distance(p0: Point, p1: Point, prev0: Point, prev1: Point) -> f64 {
    let prev = prev1 - prev0;
    if prev.length() < 0.01 {
        // distance of prev0 to segment p0p1
        let ab = p1 - p0;
        let l2 = ab.length_sq();
        let t = if l2 < 1e-18 { 0.0 } else { ((prev0 - p0).dot(ab) / l2).clamp(0.0, 1.0) };
        return (p0 + ab * t).dist(prev0);
    }
    let normal = prev.unit().perp();
    let d0 = p0 - prev0;
    let d1 = p1 - prev1;
    d0.dot(normal).abs().max(d1.dot(normal).abs())
}

/// Expand (+) or contract (−) a pair about its middle, each end by its own
/// amount — Ink/Stitch `utils.geometry.offset_points`. A contraction past
/// the middle is scaled back so the two meet there (they never cross).
fn offset_points(a: Point, b: Point, off: [f64; 2]) -> (Point, Point) {
    let d = a.dist(b);
    if d < 1e-4 {
        return (a, b);
    }
    let (mut oa, mut ob) = (off[0], off[1]);
    let total = oa + ob;
    if total < -d {
        let s = -d / total;
        oa *= s;
        ob *= s;
    }
    let u = (a - b) / d;
    (a + u * oa, b - u * ob)
}

/// How far each pair is grown (+) or shrunk (−) on each rail: mm plus a
/// share of the pair's length (Ink/Stitch `offset_px` / `offset_proportional`,
/// index 0 = first rail).
#[derive(Debug, Clone, Copy, Default)]
struct Offsets {
    mm: [f64; 2],
    prop: [f64; 2],
}

impl Offsets {
    fn even(mm: f64, prop: f64) -> Self {
        Offsets { mm: [mm; 2], prop: [prop; 2] }
    }
}

/// The cover's randomness (Ink/Stitch `SatinProcessor` with `use_random`):
/// every pair's width on each rail and every stitch's spacing.
#[derive(Debug, Clone, Copy)]
struct Random {
    wider: [f64; 2],
    narrower: [f64; 2],
    spacing: f64,
    seed: u32,
}

impl Random {
    fn of(p: &SatinParams) -> Self {
        let sr = p.second_rail.unwrap_or_default();
        Random {
            wider: [p.random_wider, sr.random_wider.unwrap_or(p.random_wider)],
            narrower: [p.random_narrower, sr.random_narrower.unwrap_or(p.random_narrower)],
            spacing: p.random_spacing.max(0.0),
            seed: p.random_seed,
        }
    }
}

/// Offsets (and with `random`, varies) the plotted pairs. One counter
/// numbers the rolls for widths and spacings, as in Ink/Stitch.
struct Processor<'a> {
    off: Offsets,
    random: Option<&'a Random>,
    cycle: u64,
}

impl Processor<'_> {
    /// Roll number `cycle`: two uniform numbers.
    fn roll(&mut self) -> [f64; 2] {
        let Some(r) = self.random else { return [0.5; 2] };
        self.cycle += 1;
        [0, 1].map(|k| crate::prng::uniform(r.seed, 0x5a71_0000 + self.cycle, k))
    }

    fn process(&mut self, a: Point, b: Point) -> (Point, Point) {
        let mut prop = self.off.prop;
        if let Some(r) = self.random {
            let roll = self.roll();
            for k in 0..2 {
                prop[k] = prop[k] - r.narrower[k] + roll[k] * (r.wider[k] + r.narrower[k]);
            }
        }
        let w = a.dist(b);
        offset_points(a, b, [self.off.mm[0] + w * prop[0], self.off.mm[1] + w * prop[1]])
    }

    fn spacing_multiple(&mut self) -> f64 {
        match self.random {
            Some(r) => (1.0 + (self.roll()[0] - 0.5) * 2.0 * r.spacing).max(0.01),
            None => 1.0,
        }
    }
}

/// Port of Ink/Stitch `plot_points_on_rails`. `offset` grows (+) or shrinks (−)
/// each pair: absolute mm per side plus a proportion of the local width.
pub fn plot_points_on_rails(geo: &SatinGeometry, spacing: f64, offset_mm: f64, offset_prop: f64) -> Vec<(Point, Point)> {
    plot_pairs(geo, spacing, Offsets::even(offset_mm, offset_prop), None)
}

fn plot_pairs(geo: &SatinGeometry, spacing: f64, off: Offsets, random: Option<&Random>) -> Vec<(Point, Point)> {
    let spacing = spacing.max(0.05);
    let mut proc = Processor { off, random, cycle: 0 };
    let mut pairs = Vec::new();
    let (mut old0, mut old1) = (Point::ZERO, Point::ZERO);
    for (i, (s0, s1)) in geo.sections.iter().enumerate() {
        if s0.len() < 2 || s1.len() < 2 {
            continue;
        }
        if i == 0 || pairs.is_empty() {
            old0 = s0[0];
            old1 = s1[0];
            pairs.push(proc.process(old0, old1));
        }
        let (c0, c1) = (cumulative_lengths(s0), cumulative_lengths(s1));
        let (l0, l1) = (*c0.last().unwrap(), *c1.last().unwrap());
        let num_points = l0.max(l1).max(0.01) / spacing;
        let step = 1.0 / num_points;
        let mut m = proc.spacing_multiple();
        let mut current = spacing * m;
        let dist = stitch_distance(s0[0], s1[0], old0, old1);
        let mut to_travel = (1.0 - (dist / spacing).min(1.0)) * step * m;
        let mut cursor = 0.0;
        let mut iterations = 0;
        let mut guard = 0;
        while cursor + to_travel <= 1.0 && guard < 100_000 {
            guard += 1;
            iterations += 1;
            let t = cursor + to_travel;
            let p0 = point_at(s0, &c0, t * l0);
            let p1 = point_at(s1, &c1, t * l1);
            if iterations <= 2 {
                let d = stitch_distance(p0, p1, old0, old1);
                if d > 0.01 && ((current - d) / current).abs() > 0.05 {
                    to_travel *= current / d;
                    if iterations == 1 {
                        to_travel = to_travel.min(1.0 - cursor);
                    }
                    continue;
                }
            }
            cursor += to_travel;
            m = proc.spacing_multiple();
            to_travel = step * m;
            current = spacing * m;
            old0 = p0;
            old1 = p1;
            pairs.push(proc.process(p0, p1));
            iterations = 0;
        }
    }
    if let Some((s0, s1)) = geo.sections.last() {
        if let (Some(e0), Some(e1)) = (s0.last(), s1.last()) {
            if stitch_distance(*e0, *e1, old0, old1) > 0.1 {
                pairs.push(proc.process(*e0, *e1));
            }
        }
    }
    pairs
}

/// Shorten every other stitch where it lies close to the one before
/// (inside tight curves), so the thread does not build up there — Ink/Stitch
/// `inset_short_stitches_sawtooth`: at most half the stitch per end, and
/// with the default split no more than a third of the max stitch length,
/// so an inset end never passes a split point.
fn inset_short_stitches(pairs: &[(Point, Point)], p: &SatinParams, split: &Splitter) -> Vec<(Point, Point)> {
    let min_dist = p.short_stitch_distance;
    let inset = p.short_stitch_inset.min(0.5);
    // off at 0 (and NaN)
    if min_dist.partial_cmp(&0.0) != Some(std::cmp::Ordering::Greater) || inset.partial_cmp(&0.0) != Some(std::cmp::Ordering::Greater) {
        return pairs.to_vec();
    }
    let mut out = pairs.to_vec();
    // NOVAstitch (module 0, contract rev 2261): the first and the last row of the column are never shortened. The
    // closing row at the head can fall a fraction of the spacing after the row before (`plot_pairs`); shortened, the
    // head was left up to `inset` × width short on both rails and the thread went on from inside the column.
    for i in (1..pairs.len().saturating_sub(1)).step_by(2) {
        let (a, b) = pairs[i];
        let (pa, pb) = pairs[i - 1];
        let mut inset_mm = inset * a.dist(b);
        if split.staggers == 0 && split.max_len > 0.0 && !split.random_phase {
            inset_mm = inset_mm.min(split.max_len / 3.0);
        }
        let off = [if a.dist(pa) < min_dist { -inset_mm } else { 0.0 }, if b.dist(pb) < min_dist { -inset_mm } else { 0.0 }];
        out[i] = offset_points(a, b, off);
    }
    out
}

/// Shortest split length (mm): a 1e-6 mm maximum would split every stitch
/// into millions of points (a hang); Ink/Stitch-sized values are unchanged.
const MIN_SPLIT: f64 = 0.05;

/// A split length brought into range (0 = no splitting).
fn split_len(v: f64) -> f64 {
    if v > 0.0 { v.max(MIN_SPLIT) } else { 0.0 }
}

/// Ink/Stitch `split_segment_even_n`: `n` equal parts, each split point
/// moved by up to `jitter` of a part.
fn split_even_n(a: Point, b: Point, n: usize, jitter: f64, seed: u32, row: usize) -> Vec<Point> {
    if n <= 1 {
        return vec![];
    }
    let mut ts: Vec<f64> = (1..n)
        .map(|k| {
            let j = if jitter > 0.0 { crate::prng::uniform(seed, 0x5011_7001 + row as u64, k as u64) * 2.0 - 1.0 } else { 0.0 };
            (k as f64 + j * jitter) / n as f64
        })
        .collect();
    ts.sort_by(|x, y| x.total_cmp(y));
    ts.into_iter().map(|t| a.lerp(b, t.clamp(0.0, 1.0))).collect()
}

/// Ink/Stitch `split_segment_stagger_phase`: a point every `len`, starting
/// `(row / staggers) % 1` of a length from `a`, keeping those strictly
/// between `min` and `max` (distances from `a`).
fn split_stagger_phase(a: Point, b: Point, len: f64, staggers: f64, row: usize, min: f64, max: f64) -> Vec<Point> {
    let d = a.dist(b);
    let phase = (row as f64 / staggers).rem_euclid(1.0);
    let mut progress = phase * len;
    let mut out = Vec::new();
    while progress < d {
        if progress > min && progress < max {
            out.push(a.lerp(b, progress / d));
        }
        progress += len;
    }
    out
}

/// How long satin stitches are split (Ink/Stitch `split_method`): the
/// default (even parts, with random jitter or a random phase), or
/// staggered — `staggers` 1 is Ink/Stitch's "simple".
#[derive(Debug, Clone)]
struct Splitter {
    max_len: f64,
    staggers: u32,
    jitter: f64,
    random_phase: bool,
    min_len: f64,
    seed: u32,
    /// NOVAstitch (module n): the variety's lengths and shifts instead of Filum's split.
    variety: Option<Variety>,
    /// NOVAstitch (module n, 04/12): the pull compensation in the stitches (mm, both sides;
    /// share of the width, both sides), to tell a stitch's column width from its length.
    comp_mm: f64,
    comp_prop: f64,
}

impl Splitter {
    fn new(p: &SatinParams) -> Self {
        let max_len = split_len(p.max_stitch_length);
        Splitter {
            max_len,
            staggers: p.split_staggers,
            jitter: p.split_jitter.clamp(0.0, 1.0),
            random_phase: p.split_random_phase,
            min_len: if p.split_min_length > 0.0 { p.split_min_length.min(max_len) } else { max_len },
            seed: p.random_seed,
            variety: Variety::new(&p.split_length_pattern, &p.split_offset_pattern, p.split_length_range, p.split_offset_range, max_len, p.split_staggers.max(1), p.random_seed),
            comp_mm: 0.0,
            comp_prop: 0.0,
        }
    }

    /// The same split without randomness (Ink/Stitch's `get_split_points`
    /// with its default arguments).
    fn plain(&self) -> Self {
        Splitter { jitter: 0.0, random_phase: false, min_len: self.max_len, variety: None, ..self.clone() }
    }

    /// Split points of the stitch from `a` to `b` (sewn from `a_short` to
    /// `b_short`), stitch number `row`, sewn backwards with `from_end`;
    /// `count`: that many parts (the default split's way back matches the
    /// stitch before it). Also returns the parts made — Ink/Stitch
    /// `get_split_points`.
    #[allow(clippy::too_many_arguments)]
    fn split(&self, a: Point, b: Point, a_short: Point, b_short: Point, count: Option<usize>, row: usize, from_end: bool) -> (Vec<Point>, Option<usize>) {
        if let Some(v) = &self.variety {
            // NOVAstitch (module n): the stitch split on the variety's grid, measured
            // from the same rail every time (as the staggered split). Decision of 04/12:
            // a column up to 2 mm wide stays whole; up to the variety's longest length
            // the variety is scaled to the stitch and splits it once (narrow satin);
            // longer stitches as before
            use super::fill::variety::{NARROW_MIN_PIECE, SATIN_MIN_WIDTH, SATIN_WIDTH_TOLERANCE};
            let d = a.dist(b);
            let width = (d - self.comp_mm) / (1.0 + self.comp_prop).max(0.1);
            if width <= SATIN_MIN_WIDTH + SATIN_WIDTH_TOLERANCE {
                return (vec![], None);
            }
            let narrow = d <= v.longest() + 1e-9;
            let scaled;
            let (v, gap) = if narrow {
                scaled = v.narrow(d);
                (&scaled, NARROW_MIN_PIECE)
            } else {
                (v, 0.25_f64.min(v.longest() * 0.3))
            };
            let (a, b, a_short, b_short) = if from_end { (b, a, b_short, a_short) } else { (a, b, a_short, b_short) };
            let proj = |q: Point| ((q - a).dot(b - a) / d).clamp(0.0, d);
            let (lo, hi) = (proj(a_short), proj(b_short));
            let (lo, hi) = if narrow { (lo + NARROW_MIN_PIECE, hi - NARROW_MIN_PIECE) } else { (lo, hi) };
            let mut pts: Vec<Point> = v.points(row as i64, 0.0, d, gap).into_iter().filter(|t| *t > lo && *t < hi).map(|t| a.lerp(b, t / d)).collect();
            if narrow {
                // one split: two pieces
                pts.truncate(1);
            }
            if from_end {
                pts.reverse();
            }
            return (pts, None);
        }
        if self.max_len <= 0.0 {
            return (vec![], None);
        }
        let d = a.dist(b);
        if self.staggers >= 1 {
            if d <= self.max_len {
                return (vec![], None);
            }
            let (a, b, a_short, b_short) = if from_end { (b, a, b_short, a_short) } else { (a, b, a_short, b_short) };
            let proj = |q: Point| ((q - a).dot(b - a) / d).clamp(0.0, d);
            let mut pts = split_stagger_phase(a, b, self.max_len, self.staggers as f64, row, proj(a_short), proj(b_short));
            if from_end {
                pts.reverse();
            }
            return (pts, None);
        }
        if d <= self.min_len {
            return (vec![], Some(1));
        }
        if self.random_phase {
            // Ink/Stitch split_segment_random_phase: a random start, then
            // lengths varied by the jitter; none right next to the ends
            let len = a_short.dist(b_short);
            let mut rng = crate::prng::Stream::new(self.seed, 0x5011_7000 + row as u64);
            let mut t = self.max_len * rng.next();
            let mut out = Vec::new();
            while t < len {
                out.push(a_short.lerp(b_short, t / len));
                // never a zero step (jitter 1 can draw one)
                t += (self.max_len * (1.0 + self.jitter * (rng.next() - 0.5) * 2.0)).max(self.max_len * 0.05);
            }
            let min_stitch = 0.25;
            if out.len() > 1 && out[0].dist(a) <= min_stitch {
                out.remove(0);
            }
            if out.len() > 1 && out.last().unwrap().dist(b) <= min_stitch {
                out.pop();
            }
            return (out, None);
        }
        let n = count.unwrap_or_else(|| (d / self.max_len).ceil() as usize);
        (split_even_n(a, b, n, self.jitter, self.seed, row), Some(n))
    }
}

/// Push compensation: the column's ends pulled in.
fn shape_pairs(pairs: Vec<(Point, Point)>, p: &SatinParams) -> Vec<(Point, Point)> {
    let mut pairs = pairs;
    if p.push_comp > 0.0 && pairs.len() > 2 {
        // drop the stitches within push_comp of either end of the column
        let mid: Vec<Point> = pairs.iter().map(|(a, b)| a.lerp(*b, 0.5)).collect();
        let mut s = vec![0.0];
        for i in 1..mid.len() {
            s.push(s[i - 1] + mid[i].dist(mid[i - 1]));
        }
        let total = s[s.len() - 1];
        if total > 3.0 * p.push_comp {
            pairs = pairs.into_iter().zip(s).filter(|(_, d)| *d >= p.push_comp && *d <= total - p.push_comp).map(|(x, _)| x).collect();
        }
    }
    pairs
}

fn push(run: &mut Run, p: Point, f: u8) {
    if let Some(&(last, _)) = run.last() {
        if last.dist(p) < 1e-6 {
            return;
        }
    }
    run.push((p, f));
}

fn underlay(geo: &SatinGeometry, p: &SatinParams, which: super::underlay::SatinUnderlay, contour_passes: u32, run: &mut Run, density: f64) {
    let u = flags::UNDERLAY;
    let len = p.underlay_stitch_length.clamp(0.5, 8.0);
    let sr = p.second_rail.unwrap_or_default();
    if which.center {
        let pairs = plot_points_on_rails(geo, 0.5, 0.0, 0.0);
        let pos = p.center_walk_position.clamp(0.0, 1.0);
        let center: Vec<Point> = pairs.iter().map(|(a, b)| a.lerp(*b, pos)).collect();
        let fwd = running_stitch(&center, len, 0.1);
        // there and back, as often as asked: an even count ends at the start,
        // where the cover begins; an odd one at the end, and the cover comes
        // back (Ink/Stitch: the column begins and ends at its start)
        let n = p.center_walk_repeats.max(1);
        for k in 0..n {
            let pass: Box<dyn Iterator<Item = &Point>> = if k % 2 == 0 { Box::new(fwd.iter()) } else { Box::new(fwd.iter().rev()) };
            for q in pass {
                push(run, *q, u);
            }
        }
    }
    if which.contour {
        let off = Offsets {
            mm: [-p.contour_inset, -sr.contour_inset.unwrap_or(p.contour_inset)],
            prop: [-p.contour_inset_pct, -sr.contour_inset_pct.unwrap_or(p.contour_inset_pct)],
        };
        let pairs = plot_pairs(geo, 0.5, off, None);
        let left: Vec<Point> = pairs.iter().map(|x| x.0).collect();
        let right: Vec<Point> = pairs.iter().rev().map(|x| x.1).collect();
        let (left, right) = (running_stitch(&left, len, 0.1), running_stitch(&right, len, 0.1));
        // each pass: the first side forward, the second back (NOVAstitch: repeatable)
        for _ in 0..contour_passes.max(1) {
            for q in &left {
                push(run, *q, u);
            }
            for q in &right {
                push(run, *q, u);
            }
        }
        if let Some(f) = left.first() {
            push(run, *f, u);
        }
    }
    if which.zigzag {
        let sp = (p.zigzag_underlay_spacing * density).max(0.5);
        let off = Offsets {
            mm: [-p.zigzag_underlay_inset, -sr.zigzag_underlay_inset.unwrap_or(p.zigzag_underlay_inset)],
            prop: [-p.zigzag_inset_pct, -sr.zigzag_inset_pct.unwrap_or(p.zigzag_inset_pct)],
        };
        let pairs = plot_pairs(geo, sp / 2.0, off, None);
        // forward: alternate sides; back: the other alternation (ends at start)
        let fwd: Vec<Point> = pairs.iter().enumerate().map(|(i, (a, b))| if i % 2 == 0 { *a } else { *b }).collect();
        let back: Vec<Point> = pairs.iter().enumerate().rev().map(|(i, (a, b))| if i % 2 == 0 { *b } else { *a }).collect();
        let all: Vec<Point> = fwd.into_iter().chain(back).collect();
        // long zig-zags split (Ink/Stitch zigzag_underlay_max_stitch_length_mm)
        let all = if p.zigzag_underlay_max_stitch > 0.0 { crate::geom::resample_max(&all, p.zigzag_underlay_max_stitch.max(0.5)) } else { all };
        for q in all {
            push(run, q, u);
        }
    }
}

/// Generate satin stitches. `extra_pull` comes from the fabric profile,
/// `density` scales the zig-zag spacing (fabric profile).
pub fn satin(paths: &[SubPath], p: &SatinParams, extra_pull: f64, density: f64) -> Vec<Run> {
    let fabric = crate::model::FabricProfile { pull_comp: extra_pull, density_scale: density, ..crate::model::Fabric::Cotton.profile() };
    satin_on(paths, p, &fabric)
}

/// A satin column on a fabric (its compensation, density and auto underlay rules).
pub fn satin_on(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile) -> Vec<Run> {
    if p.multi && paths.len() > 1 {
        let single = SatinParams { multi: false, ..p.clone() };
        return paths.iter().flat_map(|sp| satin_on(std::slice::from_ref(sp), &single, fabric)).collect();
    }
    let Some(geo) = satin_geometry(paths, p) else { return vec![] };
    // NOVAstitch (module n): bisatin, two columns half as wide (not over foam)
    if p.bisatin && p.foam.is_none() {
        return vec![bisatin(&geo, p, fabric)];
    }
    vec![column(&geo, p, fabric)]
}

/// NOVAstitch (module n): the column split along its middle line into two
/// columns half as wide, each with its own underlay and compensation (so
/// they overlap in the middle by it); the first sewn from start to end, the
/// second back from the end, joined without a trim or a jump.
fn bisatin(geo: &SatinGeometry, p: &SatinParams, fabric: &crate::model::FabricProfile) -> Run {
    let (first, second) = halves(geo);
    let mut run = column(&first, p, fabric);
    let Some(&(end, _)) = run.last() else { return column(&second, p, fabric) };
    // the second column the way that begins nearer where the first ended
    let (fwd, back) = (column(&second, p, fabric), column(&reversed(&second), p, fabric));
    let near = |r: &Run| r.first().map_or(f64::INFINITY, |q| q.0.dist(end));
    let next = if near(&back) <= near(&fwd) { back } else { fwd };
    if let Some(&(start, _)) = next.first() {
        for q in running_stitch(&[end, start], 2.5, 0.1).into_iter().skip(1) {
            push(&mut run, q, flags::TRAVEL);
        }
    }
    for (q, f) in next {
        push(&mut run, q, f);
    }
    run
}

/// The two halves of a column: (first rail, middle) and (middle, second rail).
fn halves(geo: &SatinGeometry) -> (SatinGeometry, SatinGeometry) {
    let mut a = Vec::new();
    let mut b = Vec::new();
    for (s0, s1) in &geo.sections {
        let (c0, c1) = (cumulative_lengths(s0), cumulative_lengths(s1));
        let (l0, l1) = (*c0.last().unwrap_or(&0.0), *c1.last().unwrap_or(&0.0));
        let n = ((l0.max(l1) / 0.2).ceil() as usize).clamp(1, 4000) + 1;
        let mid: Vec<Point> = (0..n)
            .map(|k| {
                let t = k as f64 / (n - 1) as f64;
                point_at(s0, &c0, l0 * t).lerp(point_at(s1, &c1, l1 * t), 0.5)
            })
            .collect();
        a.push((s0.clone(), mid.clone()));
        b.push((mid, s1.clone()));
    }
    (SatinGeometry { sections: a }, SatinGeometry { sections: b })
}

/// The same column sewn from its end to its start.
fn reversed(geo: &SatinGeometry) -> SatinGeometry {
    let rev = |v: &Vec<Point>| v.iter().rev().copied().collect::<Vec<Point>>();
    SatinGeometry { sections: geo.sections.iter().rev().map(|(s0, s1)| (rev(s0), rev(s1))).collect() }
}

/// One column: its underlay, then its cover.
fn column(geo: &SatinGeometry, p: &SatinParams, fabric: &crate::model::FabricProfile) -> Run {
    let (extra_pull, density) = (fabric.pull_comp, fabric.density_scale);
    let mut run: Run = Vec::new();
    // auto underlay: by the column's mean width
    let w = if p.underlay_auto {
        let pairs = plot_points_on_rails(&geo, 1.0, 0.0, 0.0);
        pairs.iter().map(|(a, b)| a.dist(*b)).sum::<f64>() / pairs.len().max(1) as f64
    } else {
        0.0
    };
    let which = super::underlay::satin_underlay(w, p, fabric);
    let passes = super::underlay::satin_contour_passes(w, p, fabric);
    // an odd centre walk ends at the far end: the cover runs back from there
    let back = which.center && p.center_walk_repeats.max(1) % 2 == 1;
    if back {
        // the other underlays first (they return to the start), the walk last
        underlay(&geo, p, super::underlay::SatinUnderlay { center: false, ..which }, passes, &mut run, density);
        underlay(&geo, p, super::underlay::SatinUnderlay { center: true, contour: false, zigzag: false }, passes, &mut run, density);
    } else {
        underlay(&geo, p, which, passes, &mut run, density);
    }
    let mut top = top_layer(&geo, p, extra_pull, density);
    // Ink/Stitch plots the cover from the start and sews it backwards
    if back {
        top.reverse();
    }
    for q in top {
        push(&mut run, q, 0);
    }
    run
}

/// The cover stitches (Ink/Stitch `do_satin`, `do_e_stitch`, `do_s_stitch`,
/// `do_zigzag`): pairs plotted with pull compensation and the random
/// texture, short stitches inset, long stitches split.
fn top_layer(geo: &SatinGeometry, p: &SatinParams, extra_pull: f64, density: f64) -> Vec<Point> {
    top_rows(geo, p, extra_pull, density).0
}

/// `top_layer`, and for every row (a pair of points across the column) where its points end in
/// the cover (exclusive) and the middle of the row (NOVAstitch, contract rev 1908–1911: where a
/// visit of the column cuts the cover). Each row's points include the stitches that come to it
/// from the row before.
fn top_rows(geo: &SatinGeometry, p: &SatinParams, extra_pull: f64, density: f64) -> (Vec<Point>, Vec<(usize, Point)>) {
    let sr = p.second_rail.unwrap_or_default();
    // ours are the total width, Ink/Stitch's (and these) each side
    let off = Offsets {
        mm: [(p.pull_comp + extra_pull) * 0.5, (sr.pull_comp.unwrap_or(p.pull_comp) + extra_pull) * 0.5],
        prop: [p.pull_comp_pct / 100.0 * 0.5, sr.pull_comp_pct.unwrap_or(p.pull_comp_pct) / 100.0 * 0.5],
    };
    let spacing = (p.spacing * density).max(0.1);
    let random = Random::of(p);
    let split = Splitter { comp_mm: off.mm[0] + off.mm[1], comp_prop: off.prop[0] + off.prop[1], ..Splitter::new(p) };
    let out: std::cell::RefCell<Vec<Point>> = std::cell::RefCell::new(Vec::new());
    let mut rows: Vec<(usize, Point)> = Vec::new();
    let add = |q: Point| {
        let mut out = out.borrow_mut();
        if out.last().is_none_or(|l| l.dist(q) >= 1e-6) {
            out.push(q);
        }
    };
    let mut row = |a: Point, b: Point| rows.push((out.borrow().len(), a.lerp(b, 0.5)));
    match p.method {
        SatinMethod::Satin => {
            let pairs = shape_pairs(plot_pairs(geo, spacing, off, Some(&random)), p);
            let short = inset_short_stitches(&pairs, p, &split);
            let mut last: Option<(Point, Point)> = None;
            let mut last_count = None;
            for (i, (&(a, b), &(a_s, b_s))) in pairs.iter().zip(&short).enumerate() {
                if let Some((lb, lb_s)) = last {
                    split.split(lb, a, lb_s, a_s, last_count, 2 * i, true).0.into_iter().for_each(add);
                }
                add(a_s);
                let (pts, count) = split.split(a, b, a_s, b_s, None, 2 * i + 1, false);
                pts.into_iter().for_each(add);
                last_count = count;
                add(b_s);
                row(a, b);
                last = Some((b, b_s));
            }
        }
        SatinMethod::EStitch => {
            let pairs = shape_pairs(plot_pairs(geo, spacing, off, Some(&random)), p);
            let short = inset_short_stitches(&pairs, p, &split);
            let mut last: Option<Point> = None;
            for (i, (&(a, b), &(a_s, b_s))) in pairs.iter().zip(&short).enumerate() {
                let (pts, _) = split.split(a, b, a_s, b_s, None, 2 * i + 1, false);
                // spacing wider than the max stitch length: the step along the rail is split too
                if let Some(l) = last {
                    if split.max_len > 0.0 && spacing > split.max_len {
                        split.plain().split(l, a, l, a, None, 0, false).0.into_iter().for_each(add);
                    }
                }
                add(a_s);
                pts.iter().copied().for_each(add);
                add(b_s);
                pts.iter().rev().copied().for_each(add);
                add(a_s);
                row(a, b);
                last = Some(a_s);
            }
        }
        SatinMethod::SStitch => {
            let pairs = shape_pairs(plot_pairs(geo, spacing, off, Some(&random)), p);
            let short = inset_short_stitches(&pairs, p, &split);
            for (i, (&(a, b), &(a_s, b_s))) in pairs.iter().zip(&short).enumerate() {
                let mut pts = vec![a_s];
                pts.extend(split.split(a, b, a_s, b_s, None, i, false).0);
                pts.push(b_s);
                if i % 2 == 0 {
                    pts.reverse();
                }
                pts.into_iter().for_each(add);
                row(a, b);
            }
        }
        SatinMethod::Zigzag => {
            // pairs at double density, one point of each in turn, paired up again
            let pairs = shape_pairs(plot_pairs(geo, spacing / 2.0, off, Some(&random)), p);
            let points: Vec<Point> = pairs.iter().enumerate().map(|(i, (a, b))| if i % 2 == 0 { *a } else { *b }).collect();
            let pairs: Vec<(Point, Point)> = points.as_chunks::<2>().0.iter().map(|c| (c[0], c[1])).collect();
            let short = inset_short_stitches(&pairs, p, &split);
            let mut last: Option<(Point, Point)> = None;
            for (i, (&(a, b), &(a_s, b_s))) in pairs.iter().zip(&short).enumerate() {
                if let Some((lb, lb_s)) = last {
                    split.split(lb, a, lb_s, a_s, None, 2 * i, true).0.into_iter().for_each(add);
                }
                add(a_s);
                split.split(a, b, a_s, b_s, None, 2 * i + 1, false).0.into_iter().for_each(add);
                add(b_s);
                row(a, b);
                last = Some((b, b_s));
            }
        }
    }
    (out.into_inner(), rows)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_rung_longer_than_short_rails_stays_a_rung() {
        // Barstitch's "t" crossbar: two 4.5 mm rails, one 6.9 mm rung across both
        let line = |a: (f64, f64), b: (f64, f64)| SubPath { closed: false, nodes: vec![crate::model::Node::corner(a.0, a.1), crate::model::Node::corner(b.0, b.1)] };
        let paths = vec![line((11.88, 16.40), (7.37, 16.35)), line((11.88, 20.37), (7.48, 20.37)), line((9.55, 15.0), (9.55, 21.88))];
        let flat: Vec<Vec<Point>> = paths.iter().map(|s| s.flatten(0.2)).collect();
        assert_eq!(rail_indices(&flat), (0, 1));
        let geo = satin_geometry(&paths, &SatinParams { width: 3.0, pull_comp: 0.0, ..Default::default() }).unwrap();
        for (a, b) in plot_points_on_rails(&geo, 0.4, 0.0, 0.0) {
            assert!(a.dist(b) < 4.5, "stitch {a:?} → {b:?} leaves the 4 mm column");
            assert!(a.y.min(b.y) > 16.0 && a.y.max(b.y) < 20.6, "stitch {a:?} → {b:?} reaches the rung's ends");
        }
        // a "#": two rails and two rungs, all crossing two others → the longest are the rails
        let hash = vec![line((0.0, 0.0), (20.0, 0.0)), line((0.0, 4.0), (20.0, 4.0)), line((5.0, -1.0), (5.0, 5.0)), line((15.0, -1.0), (15.0, 5.0))];
        let flat: Vec<Vec<Point>> = hash.iter().map(|s| s.flatten(0.2)).collect();
        assert_eq!(rail_indices(&flat), (0, 1));
    }

    #[test]
    fn a_rung_a_rounding_short_of_a_rail_stays_a_rung() {
        // NOVAstitch (module 0, B136): a font's "J": the rung joins the rails' feet, 0.0007 mm short of the first
        let path = |p: &[(f64, f64)]| SubPath { closed: false, nodes: p.iter().map(|q| crate::model::Node::corner(q.0, q.1)).collect() };
        let paths = vec![path(&[(5.0, 0.0), (0.0, 17.0)]), path(&[(9.1, 0.0), (3.5, 17.1)]), path(&[(3.5, 17.1), (0.0007, 17.0001)])];
        let flat: Vec<Vec<Point>> = paths.iter().map(|s| s.flatten(0.2)).collect();
        assert_eq!(rail_indices(&flat), (0, 1));
        let geo = satin_geometry(&paths, &SatinParams { width: 3.0, pull_comp: 0.0, ..Default::default() }).unwrap();
        for (a, b) in plot_points_on_rails(&geo, 0.4, 0.0, 0.0) {
            assert!(a.dist(b) < 4.5, "stitch {a:?} → {b:?} leaves the 4 mm column");
        }
        // the same in any order of the paths
        for (o, rails) in [([2, 0, 1], (1, 2)), ([0, 2, 1], (0, 2)), ([1, 0, 2], (0, 1))] {
            assert_eq!(rail_indices(&o.map(|i| flat[i].clone())), rails, "order {o:?}");
        }
    }

    #[test]
    fn direction_guides_turn_the_stitches() {
        // a straight centre-line satin: stitches across (vertical) unless guided
        let line = vec![SubPath { closed: false, nodes: vec![crate::model::Node::corner(0.0, 0.0), crate::model::Node::corner(30.0, 0.0)] }];
        let plain = SatinParams { width: 4.0, center_walk: false, pull_comp: 0.0, short_stitch_inset: 0.0, ..Default::default() };
        let angle_at = |p: &SatinParams, x: f64| -> f64 {
            let geo = satin_geometry(&line, p).unwrap();
            let pairs = plot_points_on_rails(&geo, 0.4, 0.0, 0.0);
            let (a, b) = pairs.iter().min_by(|u, v| ((u.0.x + u.1.x) / 2.0 - x).abs().partial_cmp(&((v.0.x + v.1.x) / 2.0 - x).abs()).unwrap()).copied().unwrap();
            (b - a).y.atan2((b - a).x).to_degrees().abs()
        };
        assert!((angle_at(&plain, 15.0) - 90.0).abs() < 2.0);
        // two guides slanted at 45°: the stitches between them slant too
        let guided = SatinParams { guides: vec![[[8.0, -2.0], [12.0, 2.0]], [[18.0, -2.0], [22.0, 2.0]]], ..plain.clone() };
        let a = angle_at(&guided, 15.0);
        assert!((a - 45.0).abs() < 8.0 || (a - 135.0).abs() < 8.0, "{a}");
        // a guide works on two-rail satins as a rung
        let rails = vec![
            SubPath { closed: false, nodes: vec![crate::model::Node::corner(0.0, -2.0), crate::model::Node::corner(30.0, -2.0)] },
            SubPath { closed: false, nodes: vec![crate::model::Node::corner(0.0, 2.0), crate::model::Node::corner(30.0, 2.0)] },
        ];
        let geo = satin_geometry(&rails, &guided).unwrap();
        assert!(geo.sections.len() >= 3, "{} sections", geo.sections.len());
    }
    use crate::geom::pt;

    fn line(a: Point, b: Point) -> SubPath {
        SubPath::polyline(&[a, b], false)
    }

    #[test]
    fn two_rails_density() {
        let paths = vec![line(pt(0.0, 0.0), pt(20.0, 0.0)), line(pt(0.0, 4.0), pt(20.0, 4.0))];
        let p = SatinParams { center_walk: false, pull_comp: 0.0, short_stitch_inset: 0.0, ..Default::default() };
        let runs = satin(&paths, &p, 0.0, 1.0);
        let n = runs[0].len();
        // 20mm / 0.4mm spacing → ~51 pairs → ~102 stitches
        assert!((95..=110).contains(&n), "got {n}");
    }

    #[test]
    fn centerline_width() {
        let paths = vec![line(pt(0.0, 0.0), pt(10.0, 0.0))];
        let p = SatinParams { width: 4.0, center_walk: false, pull_comp: 0.0, short_stitch_inset: 0.0, ..Default::default() };
        let runs = satin(&paths, &p, 0.0, 1.0);
        for (q, _) in &runs[0] {
            assert!((q.y.abs() - 2.0).abs() < 1e-6);
        }
    }

    #[test]
    fn reversed_rail_detected() {
        let paths = vec![line(pt(0.0, 0.0), pt(20.0, 0.0)), line(pt(20.0, 4.0), pt(0.0, 4.0))];
        let p = SatinParams { center_walk: false, short_stitch_inset: 0.0, pull_comp: 0.0, ..Default::default() };
        let runs = satin(&paths, &p, 0.0, 1.0);
        // consecutive stitches should be roughly vertical (cross the column), not diagonal
        let (a, b) = (runs[0][0].0, runs[0][1].0);
        assert!((a.x - b.x).abs() < 0.5);
    }
}

#[cfg(test)]
mod multi_tests {
    use super::*;
    use crate::geom::pt;

    #[test]
    fn multi_makes_one_column_per_subpath() {
        let ring = |r: f64| {
            let pts: Vec<Point> = (0..32).map(|i| {
                let a = i as f64 / 32.0 * std::f64::consts::TAU;
                pt(r * a.cos(), r * a.sin())
            }).collect();
            SubPath::polyline(&pts, true)
        };
        let p = SatinParams { multi: true, width: 1.0, center_walk: false, ..Default::default() };
        let runs = satin(&[ring(10.0), ring(4.0)], &p, 0.0, 1.0);
        assert_eq!(runs.len(), 2);
        for (run, r) in runs.iter().zip([10.0, 4.0]) {
            for (q, _) in run {
                assert!((q.length() - r).abs() < 0.8, "{} vs {r}", q.length());
            }
        }
    }
}

#[cfg(test)]
mod underlay_detail_tests {
    use super::*;

    #[test]
    fn centre_walk_repeats_and_position() {
        let line = vec![SubPath { closed: false, nodes: vec![crate::model::Node::corner(0.0, 0.0), crate::model::Node::corner(30.0, 0.0)] }];
        let ul = |p: &SatinParams| -> Vec<Point> { satin(&line, p, 0.0, 1.0).iter().flatten().filter(|x| x.1 & flags::UNDERLAY != 0).map(|x| x.0).collect() };
        let base = SatinParams { width: 4.0, center_walk: true, ..Default::default() };
        let two = ul(&base).len();
        let four = ul(&SatinParams { center_walk_repeats: 4, ..base.clone() }).len();
        assert!(four as f64 > two as f64 * 1.8, "{two} {four}");
        // off centre: towards the second rail
        let off = ul(&SatinParams { center_walk_position: 0.9, ..base.clone() });
        let y = off.iter().map(|q| q.y).sum::<f64>() / off.len() as f64;
        assert!(y.abs() > 1.2, "{y}");
    }
}

#[cfg(test)]
mod contour_repeat_tests {
    use super::*;
    use crate::model::Fabric;

    /// A column between rails y = 0 and y = `w`, 30 mm long.
    fn column(w: f64) -> Vec<SubPath> {
        let rail = |y: f64| SubPath { closed: false, nodes: vec![crate::model::Node::corner(0.0, y), crate::model::Node::corner(30.0, y)] };
        vec![rail(0.0), rail(w)]
    }
    /// How many times the contour underlay runs along the first rail: crossings of x = 15
    /// at the contour inset (0.4 mm in), told apart from the zig-zag underlay (0.6 mm in).
    fn contour_passes(w: f64, p: &SatinParams, fabric: Fabric) -> usize {
        let run: Vec<(Point, u8)> = satin_on(&column(w), p, &fabric.profile()).into_iter().flatten().collect();
        let ul: Vec<Point> = run.iter().filter(|x| x.1 & flags::UNDERLAY != 0).map(|x| x.0).collect();
        ul.windows(2).filter(|s| (s[0].y - p.contour_inset).abs() < 0.05 && (s[1].y - p.contour_inset).abs() < 0.05 && (s[0].x - 15.0) * (s[1].x - 15.0) <= 0.0).count()
    }

    #[test]
    fn a_file_without_the_field_reads_one_pass() {
        let p: SatinParams = serde_json::from_str(r#"{"width": 3.0}"#).unwrap();
        assert_eq!(p.contour_underlay_repeats, 1);
        assert_eq!(SatinParams::default().contour_underlay_repeats, 1);
    }

    #[test]
    fn contour_repeats_by_hand() {
        let p = SatinParams { center_walk: false, contour_underlay: true, ..Default::default() };
        assert_eq!(contour_passes(3.0, &p, Fabric::Cotton), 1);
        assert_eq!(contour_passes(3.0, &SatinParams { contour_underlay_repeats: 2, ..p.clone() }, Fabric::Cotton), 2);
        assert_eq!(contour_passes(3.0, &SatinParams { contour_underlay_repeats: 3, ..p.clone() }, Fabric::Cotton), 3);
    }

    #[test]
    fn auto_underlay_on_knit_doubles_the_contour() {
        let p = SatinParams { underlay_auto: true, ..Default::default() };
        assert_eq!(contour_passes(3.0, &p, Fabric::Knit), 2, "3 mm on knit: two contour passes");
        assert_eq!(contour_passes(3.0, &p, Fabric::Cotton), 1, "3 mm on cotton: one");
        assert!(contour_passes(1.5, &p, Fabric::Knit) < 2, "1.5 mm on knit: no double contour");
    }
}

#[cfg(test)]
mod texture_tests {
    use super::*;

    fn line() -> Vec<SubPath> {
        vec![SubPath { closed: false, nodes: vec![crate::model::Node::corner(0.0, 0.0), crate::model::Node::corner(30.0, 0.0)] }]
    }
    fn top(p: &SatinParams) -> Vec<Point> {
        satin(&line(), p, 0.0, 1.0).iter().flatten().filter(|x| x.1 & flags::UNDERLAY == 0).map(|x| x.0).collect()
    }

    #[test]
    fn push_comp_shortens_the_column() {
        let p = SatinParams { width: 4.0, center_walk: false, pull_comp: 0.0, short_stitch_inset: 0.0, ..Default::default() };
        let span = |v: &Vec<Point>| v.iter().map(|q| q.x).fold(f64::MIN, f64::max) - v.iter().map(|q| q.x).fold(f64::MAX, f64::min);
        let (a, b) = (span(&top(&p)), span(&top(&SatinParams { push_comp: 1.0, ..p.clone() })));
        assert!((a - b - 2.0).abs() < 0.6, "{a} {b}");
    }

    #[test]
    fn random_width_varies_and_is_repeatable() {
        let p = SatinParams { width: 4.0, center_walk: false, pull_comp: 0.0, short_stitch_inset: 0.0, random_wider: 0.2, random_narrower: 0.2, ..Default::default() };
        let ys: Vec<f64> = top(&p).iter().map(|q| q.y.abs()).collect();
        let (lo, hi) = (ys.iter().cloned().fold(f64::MAX, f64::min), ys.iter().cloned().fold(f64::MIN, f64::max));
        assert!(hi - lo > 0.3, "{lo} {hi}");
        assert_eq!(top(&p), top(&p));
    }

    #[test]
    fn staggered_splits_do_not_line_up() {
        let p = SatinParams { width: 10.0, center_walk: false, pull_comp: 0.0, short_stitch_inset: 0.0, max_stitch_length: 4.0, split_staggers: 3, ..Default::default() };
        let even = SatinParams { split_staggers: 0, ..p.clone() };
        // the y of split points (inside the column): more distinct values when staggered
        let inner = |v: Vec<Point>| { let mut ys: Vec<i64> = v.iter().filter(|q| q.y.abs() < 4.9).map(|q| (q.y * 10.0).round() as i64).collect(); ys.sort(); ys.dedup(); ys.len() };
        assert!(inner(top(&p)) > inner(top(&even)), "{} {}", inner(top(&p)), inner(top(&even)));
    }
}

#[cfg(test)]
mod random_split_tests {
    use super::*;
    use crate::geom::pt;
    use crate::model::{Fabric, RailReverse, SatinParams, SubPath};

    fn rails() -> Vec<SubPath> {
        vec![SubPath::polyline(&[pt(0.0, 0.0), pt(40.0, 0.0)], false), SubPath::polyline(&[pt(0.0, 10.0), pt(40.0, 10.0)], false)]
    }
    fn sewn(p: &SatinParams) -> Vec<Point> {
        satin_on(&rails(), p, &Fabric::Cotton.profile()).into_iter().flatten().filter(|x| x.1 == 0).map(|x| x.0).collect()
    }
    fn base() -> SatinParams {
        SatinParams { center_walk: false, contour_underlay: false, zigzag_underlay: false, underlay_auto: false, pull_comp: 0.0, short_stitch_inset: 0.0, ..Default::default() }
    }

    #[test]
    fn random_spacing_varies_the_gaps() {
        let gaps = |p: &SatinParams| -> Vec<f64> { sewn(p).iter().filter(|q| q.y.abs() < 1e-6).map(|q| q.x).collect::<Vec<_>>().windows(2).map(|w| w[1] - w[0]).collect() };
        let even = gaps(&base());
        let rnd = gaps(&SatinParams { random_spacing: 0.4, ..base() });
        let spread = |g: &[f64]| g.iter().cloned().fold(0.0, f64::max) - g.iter().cloned().fold(f64::MAX, f64::min);
        assert!(spread(&rnd[1..rnd.len() - 1]) > spread(&even[1..even.len() - 1]) + 0.1, "{:?}", &rnd[..6]);
        assert_eq!(gaps(&SatinParams { random_spacing: 0.4, ..base() }), rnd, "repeatable");
    }

    #[test]
    fn split_jitter_and_random_phase_move_the_split_points() {
        let split = SatinParams { max_stitch_length: 4.0, ..base() };
        let mids = |p: &SatinParams| -> Vec<f64> { sewn(p).iter().filter(|q| q.y > 0.5 && q.y < 9.5).map(|q| (q.y * 1000.0).round() / 1000.0).collect() };
        let even = mids(&split);
        let distinct = |v: &[f64]| v.iter().map(|y| (y * 100.0) as i64).collect::<std::collections::BTreeSet<_>>().len();
        assert!(distinct(&even) <= 4, "even splits sit on a few lines");
        assert!(distinct(&mids(&SatinParams { split_jitter: 0.5, ..split.clone() })) > 10, "jitter scatters them");
        assert!(distinct(&mids(&SatinParams { split_random_phase: true, ..split.clone() })) > 10, "a random phase too");
    }

    #[test]
    fn reversing_a_rail_by_hand() {
        let auto = sewn(&base());
        let first = sewn(&SatinParams { reverse_rails: RailReverse::First, ..base() });
        // with the first rail reversed the stitches cross the column diagonally
        let slant = |v: &[Point]| v.windows(2).map(|w| (w[1].x - w[0].x).abs()).fold(0.0, f64::max);
        assert!(slant(&first) > slant(&auto) + 10.0);
        assert_eq!(sewn(&SatinParams { reverse_rails: RailReverse::None, ..base() }), auto, "parallel rails need no reversing");
    }
}

/// Regressions against Ink/Stitch 3.1 (`satin_column.py`): splitting,
/// short-stitch inset and random texture for every satin method, the
/// staggered split, and the second rail's own values.
#[cfg(test)]
mod ink_parity_tests {
    use super::*;
    use crate::geom::pt;
    use crate::model::SecondRail;

    /// Two straight rails `w` apart, 60 mm long.
    fn rails(w: f64) -> Vec<SubPath> {
        vec![SubPath::polyline(&[pt(20.0, 0.0), pt(80.0, 0.0)], false), SubPath::polyline(&[pt(20.0, w), pt(80.0, w)], false)]
    }
    /// A tight arc: the inner rail (radius 2) much shorter than the outer (8).
    fn tight() -> Vec<SubPath> {
        let arc = |r: f64| -> SubPath {
            let pts: Vec<Point> = (0..=48)
                .map(|i| {
                    let a = std::f64::consts::PI * (1.0 - i as f64 / 48.0);
                    pt(48.0 + r * a.cos(), 50.0 - r * a.sin())
                })
                .collect();
            SubPath::polyline(&pts, false)
        };
        vec![arc(8.0), arc(2.0)]
    }
    fn base() -> SatinParams {
        SatinParams { center_walk: false, contour_underlay: false, zigzag_underlay: false, underlay_auto: false, pull_comp: 0.0, ..Default::default() }
    }
    fn top(paths: &[SubPath], p: &SatinParams) -> Vec<Point> {
        satin(paths, p, 0.0, 1.0).into_iter().flatten().filter(|x| x.1 & flags::UNDERLAY == 0).map(|x| x.0).collect()
    }
    fn under(paths: &[SubPath], p: &SatinParams) -> Vec<Point> {
        satin(paths, p, 0.0, 1.0).into_iter().flatten().filter(|x| x.1 & flags::UNDERLAY != 0).map(|x| x.0).collect()
    }
    fn longest(v: &[Point]) -> f64 {
        v.windows(2).map(|w| w[0].dist(w[1])).fold(0.0, f64::max)
    }
    fn y_range(v: &[Point]) -> (f64, f64) {
        (v.iter().map(|q| q.y).fold(f64::MAX, f64::min), v.iter().map(|q| q.y).fold(f64::MIN, f64::max))
    }

    #[test]
    fn every_method_keeps_the_max_stitch_length() {
        // a 14 mm column split at 4 mm: Ink/Stitch's longest stitch is 3.5 mm
        for method in [SatinMethod::Satin, SatinMethod::EStitch, SatinMethod::SStitch, SatinMethod::Zigzag] {
            let p = SatinParams { method, max_stitch_length: 4.0, ..base() };
            let v = top(&rails(14.0), &p);
            assert!(longest(&v) < 3.51, "{method:?}: {}", longest(&v));
            assert!(longest(&top(&rails(14.0), &SatinParams { max_stitch_length: 0.0, ..p.clone() })) > 13.9, "{method:?} unsplit");
        }
        // E-stitch spaced wider than the max length: the step along the rail is split too
        let p = SatinParams { method: SatinMethod::EStitch, spacing: 5.0, max_stitch_length: 2.0, ..base() };
        let v = top(&rails(1.5), &p);
        assert!(longest(&v) <= 2.0 + 1e-9, "{}", longest(&v));
    }

    #[test]
    fn short_stitch_inset_works_for_every_method() {
        for method in [SatinMethod::EStitch, SatinMethod::SStitch, SatinMethod::Zigzag] {
            let on = SatinParams { method, short_stitch_inset: 0.3, short_stitch_distance: 0.5, ..base() };
            let off = SatinParams { short_stitch_inset: 0.0, ..on.clone() };
            // inset stitches stop short of the inner rail (radius 2)
            let inside = |v: Vec<Point>| v.iter().filter(|q| q.dist(pt(48.0, 50.0)) > 2.5 && q.dist(pt(48.0, 50.0)) < 7.5).count();
            assert_eq!(inside(top(&tight(), &off)), 0, "{method:?}");
            assert!(inside(top(&tight(), &on)) > 10, "{method:?}");
        }
    }

    #[test]
    fn short_stitch_inset_is_capped() {
        // Ink/Stitch: at most 50 % per end (80 % would cross the ends over)
        let p = SatinParams { short_stitch_inset: 0.8, short_stitch_distance: 0.6, ..base() };
        let geo = satin_geometry(&tight(), &p).unwrap();
        let pairs = plot_points_on_rails(&geo, 0.4, 0.0, 0.0);
        let short = inset_short_stitches(&pairs, &p, &Splitter::new(&p));
        let mut collapsed = 0;
        for ((a, b), (sa, sb)) in pairs.iter().zip(&short) {
            assert!((*sb - *sa).dot(*b - *a) >= -1e-9, "ends crossed: {sa:?} {sb:?}");
            assert!(sa.dist(*a) <= 0.5 * a.dist(*b) + 1e-9 && sb.dist(*b) <= 0.5 * a.dist(*b) + 1e-9);
            collapsed += (sa.dist(*sb) < 1e-6) as usize;
        }
        assert!(collapsed > 0, "both ends inset by half meet in the middle");
        // with the default split: no more than a third of the max length
        let p = SatinParams { short_stitch_inset: 0.5, max_stitch_length: 1.5, ..p };
        let short = inset_short_stitches(&pairs, &p, &Splitter::new(&p));
        for ((a, b), (sa, sb)) in pairs.iter().zip(&short) {
            assert!(sa.dist(*a) <= 0.5 + 1e-9 && sb.dist(*b) <= 0.5 + 1e-9);
        }
    }

    #[test]
    fn random_width_and_spacing_for_every_method() {
        for method in [SatinMethod::EStitch, SatinMethod::SStitch, SatinMethod::Zigzag] {
            let plain = SatinParams { method, ..base() };
            let rnd = SatinParams { random_wider: 0.2, random_narrower: 0.2, random_seed: 3, ..plain.clone() };
            let spread = |v: Vec<Point>| {
                let (lo, hi) = y_range(&v);
                hi - lo
            };
            assert!((spread(top(&rails(10.0), &plain)) - 10.0).abs() < 1e-6, "{method:?}");
            assert!(spread(top(&rails(10.0), &rnd)) > 11.0, "{method:?}");
            let gaps = |v: Vec<Point>| -> Vec<f64> {
                let xs: Vec<f64> = v.iter().filter(|q| q.y.abs() < 1e-6).map(|q| q.x).collect();
                xs.windows(2).map(|w| w[1] - w[0]).filter(|d| *d > 0.01).collect()
            };
            let even = gaps(top(&rails(10.0), &plain));
            let g = gaps(top(&rails(10.0), &SatinParams { random_spacing: 0.5, ..plain.clone() }));
            let spread_of = |g: &[f64]| g.iter().cloned().fold(f64::MIN, f64::max) - g.iter().cloned().fold(f64::MAX, f64::min);
            assert!(spread_of(&g) > spread_of(&even) + 0.2, "{method:?}: random spacing {}", spread_of(&g));
        }
    }

    #[test]
    fn staggered_split_keeps_the_length_and_steps_the_phase() {
        // Ink/Stitch split_segment_stagger_phase: points every 3 mm, starting
        // (row / staggers) % 1 of 3 mm along
        let p = SatinParams { max_stitch_length: 3.0, split_staggers: 3, ..base() };
        let v = top(&rails(14.0), &p);
        assert!(longest(&v) <= 3.0 + 1e-6, "{}", longest(&v));
        // the stitches from the first rail across (rows 1, 3, 5, ...): their
        // first split point 1, 3, 2 mm from the first rail, over and over
        let mut firsts = Vec::new();
        for w in v.windows(2) {
            if firsts.len() < 6 && w[0].y.abs() < 1e-9 && w[1].y > 1e-9 && w[1].y < 14.0 - 1e-9 {
                firsts.push((w[1].y * 1000.0).round() / 1000.0);
            }
        }
        assert_eq!(firsts, vec![1.0, 3.0, 2.0, 1.0, 3.0, 2.0]);
        // "simple" (one stagger): every 3 mm from the first rail (both ways
        // across, Ink/Stitch measures the stitch back from its end), not centred
        let simple = SatinParams { split_staggers: 1, ..p.clone() };
        let v = top(&rails(14.0), &simple);
        let mut ys: Vec<i64> = v.iter().filter(|q| q.y > 1e-6 && q.y < 14.0 - 1e-6).map(|q| (q.y * 10.0).round() as i64).collect();
        ys.sort();
        ys.dedup();
        assert_eq!(ys, vec![30, 60, 90, 120]);
    }

    #[test]
    fn default_split_returns_in_as_many_parts() {
        // Ink/Stitch do_satin: the stitch back (along the rail and across) is
        // split into as many parts as the one before it
        let p = SatinParams { max_stitch_length: 3.0, ..base() };
        let v = top(&rails(14.0), &p);
        let on_rail: Vec<usize> = v.iter().enumerate().filter(|(_, q)| q.y.abs() < 1e-9 || (q.y - 14.0).abs() < 1e-9).map(|(i, _)| i).collect();
        for w in on_rail.windows(2) {
            assert!(w[1] - w[0] == 5, "{} parts", w[1] - w[0]);
        }
    }

    #[test]
    fn second_rail_values() {
        // pull compensation "0.2 0.5" (ours: totals 0.4 and 1.0)
        let sr = SecondRail { pull_comp: Some(1.0), ..Default::default() };
        let (lo, hi) = y_range(&top(&rails(4.0), &SatinParams { pull_comp: 0.4, second_rail: Some(sr), ..base() }));
        assert!((lo + 0.2).abs() < 1e-6 && (hi - 4.5).abs() < 1e-6, "{lo} {hi}");
        // as a share of the width, "10 30" (ours: totals 20 and 60)
        let sr = SecondRail { pull_comp_pct: Some(60.0), ..Default::default() };
        let (lo, hi) = y_range(&top(&rails(4.0), &SatinParams { pull_comp_pct: 20.0, second_rail: Some(sr), ..base() }));
        assert!((lo + 0.4).abs() < 1e-6 && (hi - 5.2).abs() < 1e-6, "{lo} {hi}");
        // contour and zig-zag underlay insets per rail
        let sr = SecondRail { contour_inset: Some(1.0), contour_inset_pct: Some(0.1), ..Default::default() };
        let (lo, hi) = y_range(&under(&rails(4.0), &SatinParams { contour_underlay: true, contour_inset: 0.2, contour_inset_pct: 0.0, second_rail: Some(sr), ..base() }));
        assert!((lo - 0.2).abs() < 1e-6 && (hi - 2.6).abs() < 1e-6, "{lo} {hi}");
        let sr = SecondRail { zigzag_underlay_inset: Some(1.5), ..Default::default() };
        let (lo, hi) = y_range(&under(&rails(4.0), &SatinParams { zigzag_underlay: true, zigzag_underlay_inset: 0.5, second_rail: Some(sr), ..base() }));
        assert!((lo - 0.5).abs() < 1e-6 && (hi - 2.5).abs() < 1e-6, "{lo} {hi}");
        let sr = SecondRail { zigzag_inset_pct: Some(0.25), ..Default::default() };
        let (lo, hi) = y_range(&under(&rails(4.0), &SatinParams { zigzag_underlay: true, zigzag_underlay_inset: 0.0, zigzag_inset_pct: 0.0, second_rail: Some(sr), ..base() }));
        assert!(lo.abs() < 1e-6 && (hi - 3.0).abs() < 1e-6, "{lo} {hi}");
        // random width on the second rail only
        let sr = SecondRail { random_wider: Some(0.2), random_narrower: Some(0.0), ..Default::default() };
        let (lo, hi) = y_range(&top(&rails(10.0), &SatinParams { second_rail: Some(sr), ..base() }));
        assert!(lo.abs() < 1e-9 && hi > 11.0, "{lo} {hi}");
        // none set: the same as the first rail
        let same = SatinParams { pull_comp: 0.4, ..base() };
        assert_eq!(top(&rails(4.0), &same), top(&rails(4.0), &SatinParams { second_rail: Some(SecondRail::default()), ..same.clone() }));
    }

    #[test]
    fn insets_past_the_middle_meet_there() {
        // Ink/Stitch offset_points: a 3 mm inset on a 4 mm column puts both
        // ends of the contour underlay in the middle, they never cross
        let v = under(&rails(4.0), &SatinParams { contour_underlay: true, contour_inset: 3.0, ..base() });
        assert!(v.iter().all(|q| (q.y - 2.0).abs() < 1e-6), "{:?}", &v[..4]);
        let (a, b) = offset_points(pt(0.0, 0.0), pt(0.0, 4.0), [-3.0, -3.0]);
        assert!(a.dist(pt(0.0, 2.0)) < 1e-9 && b.dist(pt(0.0, 2.0)) < 1e-9, "scaled to meet: {a:?} {b:?}");
        let (a, b) = offset_points(pt(0.0, 0.0), pt(0.0, 4.0), [-6.0, -2.0]);
        assert!(a.dist(b) < 1e-9 && a.dist(pt(0.0, 3.0)) < 1e-9, "in proportion: {a:?} {b:?}");
    }
}

// ---------------------------------------------------------------------------
// NOVAstitch («b parte 3», 01/12): a satin column that keeps the start (S)
// and end (E) the user set, when S is in the middle of the column. Straight
// stitches run under the column from S to an end X, the underlay is sewn once
// (starting and ending at X), then the satin; with E in the middle too, the
// satin is sewn in two stretches meeting at E: X → E, straight stitches under
// the rest to the other end Y, then Y → E.

/// How near an end of the column (along it, mm) S may be and still count as at that end.
const AT_END: f64 = 1.0;
/// Length of the straight stitches under the column, mm.
const UNDER_RUN: f64 = 2.5;

/// A place along the column: the section and how far along it (0..1).
#[derive(Clone, Copy, Debug)]
struct Along {
    section: usize,
    t: f64,
    /// Distance from the column's start along its centre, mm.
    s: f64,
}

/// The column's centre, sampled section by section (every ~0.2 mm).
fn centre(geo: &SatinGeometry) -> Vec<(Point, Along)> {
    let mut out: Vec<(Point, Along)> = Vec::new();
    let mut s = 0.0;
    for (k, (s0, s1)) in geo.sections.iter().enumerate() {
        let (c0, c1) = (cumulative_lengths(s0), cumulative_lengths(s1));
        let (l0, l1) = (*c0.last().unwrap_or(&0.0), *c1.last().unwrap_or(&0.0));
        let n = ((l0.max(l1) / 0.2).ceil() as usize).clamp(1, 4000);
        for j in 0..=n {
            if k > 0 && j == 0 {
                continue;
            }
            let t = j as f64 / n as f64;
            let q = point_at(s0, &c0, l0 * t).lerp(point_at(s1, &c1, l1 * t), 0.5);
            if let Some(&(prev, _)) = out.last() {
                s += prev.dist(q);
            }
            out.push((q, Along { section: k, t, s }));
        }
    }
    out
}

/// The place along the column nearest a point.
fn nearest(c: &[(Point, Along)], p: Point) -> Option<(usize, Along)> {
    c.iter().enumerate().min_by(|a, b| a.1 .0.dist(p).partial_cmp(&b.1 .0.dist(p)).unwrap()).map(|(i, x)| (i, x.1))
}

/// NOVAstitch (module 0, board B91, B92): whether two places of the column near `p` are two passages of it
/// over the same spot: between them the column goes away from `p`, by more than `AT_END`.
fn passes_apart(c: &[(Point, Along)], p: Point, i: usize, j: usize) -> bool {
    let away = c[i].0.dist(p).max(c[j].0.dist(p)) + AT_END;
    c[i.min(j)..=i.max(j)].iter().any(|x| x.0.dist(p) > away)
}

/// NOVAstitch (module 0, board B91, B92): the place of S or E on a column that may pass again over itself,
/// the lines' rule (`line_place`). Within `AT_END` of a head it is that head, even where another stretch
/// passes nearer (of both heads: the nearer; the same distance: the first for S, the last for E, `last`).
/// Elsewhere the nearest place; on several passages at the same distance the first, or the last with `last`.
/// On a column that does not come back over that spot: `nearest`.
fn place(geo: &SatinGeometry, c: &[(Point, Along)], p: Point, last: bool) -> Option<(usize, Along)> {
    /// The centre is sampled every 0.2 mm: two passages this close to equal are at the same distance.
    const SAME: f64 = 0.1;
    let (i0, a0) = nearest(c, p)?;
    let end = c.len() - 1;
    let total = c[end].1.s;
    // how far from a head's line, when S or E is on that head and not on the stretch `nearest` found
    let head = |at: usize, line: Option<(Point, Point)>| -> Option<f64> {
        let (a, b) = line?;
        let ab = b - a;
        let l2 = ab.dot(ab);
        let t = if l2 < 1e-18 { 0.0 } else { ((p - a).dot(ab) / l2).clamp(0.0, 1.0) };
        let d = (a + ab * t).dist(p);
        let (there, far) = if at == 0 { (a0.s < AT_END, a0.s > total - AT_END) } else { (a0.s > total - AT_END, a0.s < AT_END) };
        // board B96: right on this head's line while the centre is nearest at the other head (a short, slanted column)
        (there || (far && d <= SAME_HOLE) || (d <= AT_END && passes_apart(c, p, at, i0))).then_some(d)
    };
    let first_line = geo.sections.first().and_then(|(a, b)| Some((*a.first()?, *b.first()?)));
    let last_line = geo.sections.last().and_then(|(a, b)| Some((*a.last()?, *b.last()?)));
    let on = match (head(0, first_line), head(end, last_line)) {
        (Some(da), Some(db)) if (da - db).abs() <= 1e-6 => Some(if last { end } else { 0 }),
        (Some(da), Some(db)) => Some(if db < da { end } else { 0 }),
        (Some(_), None) => Some(0),
        (None, Some(_)) => Some(end),
        (None, None) => None,
    };
    if let Some(at) = on {
        // already on that head: its place as `nearest` found it
        let far = if at == 0 { a0.s > total - AT_END } else { a0.s < AT_END };
        return Some(if far || passes_apart(c, p, at, i0) { (at, c[at].1) } else { (i0, a0) });
    }
    let limit = c[i0].0.dist(p) + SAME;
    let other = |k: &usize| c[*k].0.dist(p) <= limit && passes_apart(c, p, *k, i0);
    let far = if last { (i0..=end).rev().find(other) } else { (0..=i0).find(other) };
    Some(far.map_or((i0, a0), |k| near_place(c, p, k)))
}

/// NOVAstitch (module 0, board B92): the place nearest `p` on the passage `k` is on.
fn near_place(c: &[(Point, Along)], p: Point, k: usize) -> (usize, Along) {
    if let Some((i, a)) = nearest(c, p) {
        if !passes_apart(c, p, i, k) {
            return (i, a);
        }
    }
    let away = c[k].0.dist(p) + AT_END;
    let lo = (0..k).rev().find(|&i| c[i].0.dist(p) > away).map_or(0, |i| i + 1);
    let hi = (k..c.len()).find(|&i| c[i].0.dist(p) > away).unwrap_or(c.len());
    let i = (lo..hi).min_by(|&a, &b| c[a].0.dist(p).partial_cmp(&c[b].0.dist(p)).unwrap()).unwrap_or(k);
    (i, c[i].1)
}

/// The column cut at a place: (start → there, there → end).
fn cut(geo: &SatinGeometry, at: Along) -> (SatinGeometry, SatinGeometry) {
    let (s0, s1) = &geo.sections[at.section];
    let (c0, c1) = (cumulative_lengths(s0), cumulative_lengths(s1));
    let (l0, l1) = (*c0.last().unwrap_or(&0.0), *c1.last().unwrap_or(&0.0));
    let a = (substring(s0, &c0, 0.0, l0 * at.t), substring(s1, &c1, 0.0, l1 * at.t));
    let b = (substring(s0, &c0, l0 * at.t, l0), substring(s1, &c1, l1 * at.t, l1));
    let mut first: Vec<(Vec<Point>, Vec<Point>)> = geo.sections[..at.section].to_vec();
    if a.0.len() >= 2 && a.1.len() >= 2 {
        first.push(a);
    }
    let mut second: Vec<(Vec<Point>, Vec<Point>)> = Vec::new();
    if b.0.len() >= 2 && b.1.len() >= 2 {
        second.push(b);
    }
    second.extend(geo.sections[at.section + 1..].iter().cloned());
    (SatinGeometry { sections: first }, SatinGeometry { sections: second })
}

/// Straight stitches along `path`, flagged as travel under the column (the first point left out).
fn under_run(run: &mut Run, path: &[Point]) {
    if path.len() < 2 {
        return;
    }
    for q in running_stitch(path, UNDER_RUN, 0.1).into_iter().skip(1) {
        push(run, q, flags::TRAVEL);
    }
}

/// NOVAstitch («b parte 4»): the holes of a festone's base line (the rail its stitches
/// come back to), from the column's start to its end: where the straight stitches go.
fn e_base(geo: &SatinGeometry, p: &SatinParams, extra_pull: f64, density: f64) -> Vec<Point> {
    let sr = p.second_rail.unwrap_or_default();
    // as top_layer
    let off = Offsets {
        mm: [(p.pull_comp + extra_pull) * 0.5, (sr.pull_comp.unwrap_or(p.pull_comp) + extra_pull) * 0.5],
        prop: [p.pull_comp_pct / 100.0 * 0.5, sr.pull_comp_pct.unwrap_or(p.pull_comp_pct) / 100.0 * 0.5],
    };
    let spacing = (p.spacing * density).max(0.1);
    let random = Random::of(p);
    let split = Splitter::new(p);
    let pairs = shape_pairs(plot_pairs(geo, spacing, off, Some(&random)), p);
    inset_short_stitches(&pairs, p, &split).into_iter().map(|x| x.0).collect()
}

/// Straight stitches in some holes, flagged as travel (the ones where the run already is left out).
fn through(run: &mut Run, holes: impl IntoIterator<Item = Point>) {
    for q in holes {
        push(run, q, flags::TRAVEL);
    }
}

/// Where a column with S and E is sewn from: S in the middle, and X (true: the column's start).
struct Ends {
    s: Point,
    end: Option<Point>,
    /// The column from X to Y, its centre, and S's place on it.
    geo: SatinGeometry,
    c: Vec<(Point, Along)>,
    si: usize,
    /// E in the middle of the column (its place on it); None when E is at an end or not set.
    e_on: Option<(usize, Along)>,
}

/// S in the middle of a column, and the end X the column is sewn from; `None` when S is not
/// set or at an end. `x_rule(sa, ea, e_at_end, total)` says whether X is the column's start.
fn ends_of(geo: SatinGeometry, start: Option<Point>, end: Option<Point>, x_rule: &dyn Fn(Along, Option<Along>, bool, f64) -> bool) -> Option<(Ends, bool)> {
    let s_pt = start?;
    let c = centre(&geo);
    let total = c.last()?.1.s;
    if total < 2.0 * AT_END {
        return None;
    }
    let (_, sa) = place(&geo, &c, s_pt, false)?;
    if sa.s < AT_END || sa.s > total - AT_END {
        return None;
    }
    let ea = end.and_then(|e| place(&geo, &c, e, true).map(|x| x.1));
    let e_at_end = ea.is_some_and(|a| a.s < AT_END || a.s > total - AT_END);
    let x_is_start = x_rule(sa, ea, e_at_end, total);
    let geo = if x_is_start { geo } else { reversed(&geo) };
    let c = centre(&geo);
    // (the same passages, on the column as it is sewn)
    let (si, _) = place(&geo, &c, s_pt, !x_is_start)?;
    let e_on = ea.and(end).filter(|_| !e_at_end).and_then(|e| place(&geo, &c, e, x_is_start));
    Some((Ends { s: s_pt, end, geo, c, si, e_on }, x_is_start))
}

/// The satin's rule for X: the nearest end without E, else the end on the side away from E.
fn satin_x(sa: Along, ea: Option<Along>, e_at_end: bool, total: f64) -> bool {
    match ea {
        None => sa.s <= total - sa.s,
        Some(a) if e_at_end => a.s > total / 2.0,
        Some(a) => a.s >= sa.s,
    }
}

/// The cover from X: X → Y, or X → E, straight stitches under the rest to Y (a festone:
/// in the holes of its base line), then Y → E; the last stitch at E.
fn cover_to_end(run: &mut Run, en: &Ends, p: &SatinParams, extra_pull: f64, density: f64) -> Option<()> {
    let festone = p.method == SatinMethod::EStitch;
    match en.e_on {
        None => {
            for q in top_layer(&en.geo, p, extra_pull, density) {
                push(run, q, 0);
            }
        }
        Some((ei, ea)) => {
            let (one, two) = cut(&en.geo, ea);
            let mut last = en.c[ei].0;
            if !one.sections.is_empty() {
                for q in top_layer(&one, p, extra_pull, density) {
                    push(run, q, 0);
                    last = q;
                }
            }
            if !two.sections.is_empty() {
                let back = reversed(&two);
                if festone {
                    let holes = e_base(&back, p, extra_pull, density);
                    through(run, holes.into_iter().rev());
                } else {
                    let (li, _) = near_place(&en.c, last, ei);
                    let to_y: Vec<Point> = std::iter::once(last).chain(en.c[li..].iter().map(|q| q.0)).collect();
                    under_run(run, &to_y);
                }
                for q in top_layer(&back, p, extra_pull, density) {
                    push(run, q, 0);
                }
            }
        }
    }
    if let Some(e) = en.end {
        // board B216: not a festone, whose last stitch is no row
        if run.last().is_some_and(|q| q.0.dist(e) > 0.05) && (festone || !ends_on_needle(run, e, p)) {
            push(run, e, 0);
        }
    }
    Some(())
}

/// S, then straight stitches from S to X: under the column along its centre, or (a festone)
/// in the holes of its base line up to S.
fn travel_to_x(run: &mut Run, en: &Ends, p: &SatinParams, extra_pull: f64, density: f64) {
    push(run, en.s, flags::TRAVEL);
    if p.method == SatinMethod::EStitch {
        let cut_geo = en.e_on.map(|(_, ea)| cut(&en.geo, ea).0);
        let first = cut_geo.as_ref().unwrap_or(&en.geo);
        let sa = en.c[en.si].1.s;
        // each hole from the one before on: on its own passage of the column
        let mut k = 0;
        let holes: Vec<Point> = e_base(first, p, extra_pull, density)
            .into_iter()
            .filter(|h| {
                let (i, a) = near_place(&en.c, *h, k);
                k = i;
                a.s <= sa + 1e-6
            })
            .collect();
        through(run, holes.into_iter().rev());
        return;
    }
    let to_x: Vec<Point> = std::iter::once(en.s).chain(en.c[..=en.si].iter().rev().map(|x| x.0)).collect();
    under_run(run, &to_x);
}

/// A satin column with the user's start and end (see above); `None` when S is not set, or
/// is at an end (then the column is chosen and sewn as before), or the column is not a
/// plain one (several columns, foam: as before). NOVAstitch («b parte 4»): a festone's
/// straight stitches go in the holes of its base line; a bisatin is sewn like the satin.
pub fn satin_with_ends(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile, start: Option<Point>, end: Option<Point>) -> Option<Vec<Run>> {
    start?;
    if (p.multi && paths.len() > 1) || p.foam.is_some() {
        return None;
    }
    let geo = satin_geometry(paths, p)?;
    if p.bisatin {
        // the second column comes back to X: X is E's end when E is at an end, else the one nearest S
        let rule = |sa: Along, ea: Option<Along>, e_at_end: bool, total: f64| match ea {
            Some(a) if e_at_end => a.s <= total / 2.0,
            _ => sa.s <= total - sa.s,
        };
        let (en, _) = ends_of(geo, start, end, &rule)?;
        return Some(vec![bisatin_with_ends(&en, p, fabric)?]);
    }
    let (en, _) = ends_of(geo, start, end, &satin_x)?;
    sew_with_ends(&en, p, fabric)
}

/// NOVAstitch (module 0, contract «uscita a metà colonna», 15/12): the user's S on a head (within `AT_END` of it) and E
/// in the middle of the column: sewn as `satin_with_ends` from that head (X), the cover up to E,
/// straight stitches under the rest to Y, then Y → E; the last stitch at E. `None` for anything
/// else (S or E not set, S in the middle, E at an end, several columns, foam, a bisatin): as before.
pub fn satin_from_head_to_e(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile, start: Option<Point>, end: Option<Point>) -> Option<Vec<Run>> {
    let (s, e) = (start?, end?);
    if (p.multi && paths.len() > 1) || p.foam.is_some() || p.bisatin {
        return None;
    }
    let geo = satin_geometry(paths, p)?;
    let c = centre(&geo);
    let total = c.last()?.1.s;
    if total < 2.0 * AT_END {
        return None;
    }
    let ((_, sa), (_, ea)) = (place(&geo, &c, s, false)?, place(&geo, &c, e, true)?);
    let at_end = |a: Along| a.s < AT_END || a.s > total - AT_END;
    if !at_end(sa) || at_end(ea) {
        return None;
    }
    // X: the head S is on
    let from_start = sa.s < AT_END;
    let geo = if from_start { geo } else { reversed(&geo) };
    let c = centre(&geo);
    let (si, _) = place(&geo, &c, s, !from_start)?;
    // (E on its last passage as the column is sewn: the shortest way under the rest)
    let e_on = place(&geo, &c, e, true);
    sew_with_ends(&Ends { s, end: Some(e), geo, c, si, e_on }, p, fabric)
}

/// NOVAstitch (module 0, contract rev 2319): the user's S and E both on one head of the column (within `AT_END` of it):
/// S, the underlay, straight stitches under the column to the other head, the satin back, the end at E (on its last
/// row), as a column the links bring back to where they came in (`satin_linked`, `column_ending`). Before, E was left
/// out (`column_on_rails` takes E only on the far head) and the satin ended on the other head. `None` for anything else
/// (S or E not set or in the middle, several columns, foam, a bisatin, a festone): as before.
pub fn satin_same_head(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile, start: Option<Point>, end: Option<Point>) -> Option<Vec<Run>> {
    let (s, e) = (start?, end?);
    if (p.multi && paths.len() > 1) || p.foam.is_some() || p.bisatin || p.method == SatinMethod::EStitch {
        return None;
    }
    let geo = satin_geometry(paths, p)?;
    let c = centre(&geo);
    let total = c.last()?.1.s;
    if total < 2.0 * AT_END {
        return None;
    }
    let ((_, sa), (_, ea)) = (place(&geo, &c, s, false)?, place(&geo, &c, e, true)?);
    let same_head = (sa.s < AT_END && ea.s < AT_END) || (sa.s > total - AT_END && ea.s > total - AT_END);
    if !same_head {
        return None;
    }
    let mut runs = satin_linked(paths, p, fabric, Some(s), Some(e), None)?;
    if let Some(run) = runs.last_mut().filter(|r| r.len() > 1) {
        // board B216: the point `end_on_last_row` added, back along the last row, off again
        let n = run.len();
        let added = n > 2 && run[n - 3..].iter().all(|q| q.1 == 0) && crate::geom::seg_dist(run[n - 1].0, run[n - 3].0, run[n - 2].0) < 1e-6;
        let q = if added { run.pop() } else { None };
        if !ends_on_needle(run, e, p) {
            run.extend(q);
            // board B99: the user's E is the last stitch, also when the rows are split (`end_on_last_row` looks at the
            // last stitch alone, a piece of the row: up to 8 mm short of E)
            let gap = run.last().map_or(0.0, |q| q.0.dist(e));
            if q.is_some() && gap <= E_ON_NEEDLE {
                run.pop();
                push_split(run, e, p);
            } else if p.max_stitch_length > 0.0 && gap > SAME_HOLE {
                push_split(run, e, p);
            }
        }
    }
    Some(runs)
}

/// S, straight stitches to X, the underlay (back to X), the cover to E (`satin_with_ends`).
fn sew_with_ends(en: &Ends, p: &SatinParams, fabric: &crate::model::FabricProfile) -> Option<Vec<Run>> {
    let geo = &en.geo;

    let (extra_pull, density) = (fabric.pull_comp, fabric.density_scale);
    let w = if p.underlay_auto {
        let pairs = plot_points_on_rails(geo, 1.0, 0.0, 0.0);
        pairs.iter().map(|(a, b)| a.dist(*b)).sum::<f64>() / pairs.len().max(1) as f64
    } else {
        0.0
    };
    let which = super::underlay::satin_underlay(w, p, fabric);
    let passes = super::underlay::satin_contour_passes(w, p, fabric);

    let mut run: Run = Vec::new();
    // 1. S, then straight stitches to X
    travel_to_x(&mut run, en, p, extra_pull, density);
    // 2. the underlay, all together; back to X under the column if it ended elsewhere
    let x = en.c[0].0;
    let before = run.len();
    underlay(geo, p, which, passes, &mut run, density);
    if run.len() > before {
        if let Some(&(at, _)) = run.last() {
            if at.dist(x) > 0.5 {
                let (ai, _) = place(geo, &en.c, at, false)?;
                let back: Vec<Point> = std::iter::once(at).chain(en.c[..=ai].iter().rev().map(|q| q.0)).collect();
                under_run(&mut run, &back);
            }
        }
    }
    // 3. the satin: X → Y, or X → E, straight stitches under the rest to Y, then Y → E; 4. the last stitch at E
    cover_to_end(&mut run, en, p, extra_pull, density)?;
    Some(vec![run])
}

/// NOVAstitch («b parte 4»): a bisatin with S in the middle. S, straight stitches under the
/// column to X, the first column X → Y, then the second back: Y → X, or with E in the
/// middle Y → E, straight stitches under the rest of it to X, then X → E.
fn bisatin_with_ends(en: &Ends, p: &SatinParams, fabric: &crate::model::FabricProfile) -> Option<Run> {
    let mut run: Run = Vec::new();
    push(&mut run, en.s, flags::TRAVEL);
    let to_x: Vec<Point> = std::iter::once(en.s).chain(en.c[..=en.si].iter().rev().map(|x| x.0)).collect();
    under_run(&mut run, &to_x);
    let (first, second) = halves(&en.geo);
    for (q, f) in column(&first, p, fabric) {
        push(&mut run, q, f);
    }
    // a column joined to where the run is: straight across, as the bisatin does
    let join = |run: &mut Run, col: Run| {
        if let (Some(&(at, _)), Some(&(to, _))) = (run.last(), col.first()) {
            for q in running_stitch(&[at, to], UNDER_RUN, 0.1).into_iter().skip(1) {
                push(run, q, flags::TRAVEL);
            }
        }
        for (q, f) in col {
            push(run, q, f);
        }
    };
    match en.e_on {
        None => join(&mut run, column(&reversed(&second), p, fabric)),
        Some((_, ea)) => {
            let (a, b) = cut(&second, ea);
            if !b.sections.is_empty() {
                join(&mut run, column(&reversed(&b), p, fabric));
            }
            if !a.sections.is_empty() {
                // under the rest of the second column, still to be sewn, back to X
                let ca = centre(&a);
                if let Some(&(at, _)) = run.last() {
                    let (ai, _) = near_place(&ca, at, ca.len() - 1);
                    let back: Vec<Point> = std::iter::once(at).chain(ca[..=ai].iter().rev().map(|q| q.0)).collect();
                    under_run(&mut run, &back);
                }
                join(&mut run, column(&a, p, fabric));
            }
        }
    }
    if let Some(e) = en.end {
        // board B216, as a satin
        if run.last().is_some_and(|q| q.0.dist(e) > 0.05) && !ends_on_needle(&mut run, e, p) {
            push(&mut run, e, 0);
        }
    }
    Some(run)
}

/// NOVAstitch (module 0, contract rev 2331, 2261; B20 group 3): a bisatin with the user's S on a head, or E
/// alone on a head. The bisatin comes back to the head it begins from (X): X is E's head when E is on one,
/// else S's. From S under the centre to X (the whole column when S is on the other head: hidden under both
/// halves), then as `bisatin_with_ends`: the first half X → Y, the second back to X, or with E in the middle
/// Y → E, under the rest of it back to X, then X → E. The half sewn first is the one on S's rail at its head
/// (rev 2261), without that the one away from E's rail, so the last row is E's. The first stitch at S,
/// the last at E (along the last row, `end_on_last_row`). `None`: not a bisatin, S in the middle
/// (`satin_with_ends`), E alone in the middle, neither set, several columns or foam.
/// NOVAstitch (module 0, contract rev 2327, 2331 point 2; B20 group 4): a satin (not a bisatin) with the
/// user's E alone in the middle: the middle of the head nearest the thread (`near`, the engine's hint; else
/// the column's start), where the column begins. `None`: E on a head, a bisatin, several columns or foam.
pub fn head_for_e_alone(paths: &[SubPath], p: &SatinParams, e: Point, near: Option<Point>) -> Option<Point> {
    if p.bisatin || (p.multi && paths.len() > 1) || p.foam.is_some() {
        return None;
    }
    let geo = satin_geometry(paths, p)?;
    let c = centre(&geo);
    let total = c.last()?.1.s;
    let (_, ea) = place(&geo, &c, e, true)?;
    if total < 2.0 * AT_END || ea.s < AT_END || ea.s > total - AT_END {
        return None;
    }
    let (a, b) = (c.first()?.0, c.last()?.0);
    Some(match near {
        Some(h) if h.dist(b) < h.dist(a) => b,
        _ => a,
    })
}

pub fn bisatin_from_head(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile, start: Option<Point>, end: Option<Point>, near: Option<Point>) -> Option<Vec<Run>> {
    if !p.bisatin || (p.multi && paths.len() > 1) || p.foam.is_some() || p.method == SatinMethod::EStitch {
        return None;
    }
    let geo = satin_geometry(paths, p)?;
    let c = centre(&geo);
    let total = c.last()?.1.s;
    if total < 2.0 * AT_END {
        return None;
    }
    // (a bisatin comes back to where it begins: S and E on one spot are on one head)
    let along = |q: Point| place(&geo, &c, q, false).map(|x| x.1.s);
    let on_head = |a: f64| a < AT_END || a > total - AT_END;
    let (sa, ea) = (start.and_then(along), end.and_then(along));
    let x_is_start = match (sa, ea) {
        (Some(a), _) if !on_head(a) => return None,
        (_, Some(e)) if on_head(e) => e < total / 2.0,
        (Some(a), _) => a < total / 2.0,
        // NOVAstitch (module 0, contract rev 2327, 2331 point 2; B20 group 4): E alone in the middle: X is the
        // head nearest the thread (the engine's hint), else the column's start
        (None, Some(_)) => near.map_or(true, |h| h.dist(c.first().map_or(h, |q| q.0)) <= h.dist(c.last().map_or(h, |q| q.0))),
        _ => return None,
    };
    let mut geo = if x_is_start { geo } else { reversed(&geo) };
    // the half sewn first: on S's rail at X, else away from E's rail at X (rev 2261)
    if let Some(((r0, r1), mid)) = geo.sections.first().and_then(|(s0, s1)| Some(((*s0.first()?, *s1.first()?), s0.first()?.lerp(*s1.first()?, 0.5)))) {
        let near_x = |q: Point| q.dist(mid) <= r0.dist(r1).max(0.5);
        let on_rail1 = |q: Point| near_x(q) && q.dist(r1) < q.dist(r0) && q.dist(r1) < q.dist(mid);
        let on_rail0 = |q: Point| near_x(q) && q.dist(r0) < q.dist(r1) && q.dist(r0) < q.dist(mid);
        let swap = match (start, end) {
            (Some(s), _) if on_rail1(s) || on_rail0(s) => on_rail1(s),
            (_, Some(e)) => on_rail0(e),
            _ => false,
        };
        if swap {
            geo = SatinGeometry { sections: geo.sections.iter().map(|(s0, s1)| (s1.clone(), s0.clone())).collect() };
        }
    }
    let c = centre(&geo);
    let s = start.unwrap_or(c.first()?.0);
    let (si, _) = place(&geo, &c, s, !x_is_start)?;
    let e_on = end.and_then(|e| place(&geo, &c, e, !x_is_start)).filter(|(_, a)| !on_head(a.s));
    let en = Ends { s, end: None, geo, c, si, e_on };
    let mut run = bisatin_with_ends(&en, p, fabric)?;
    if start.is_none() && run.first().is_some_and(|q| q.1 & flags::TRAVEL != 0) {
        run.remove(0);
    }
    // board B216, as a satin
    if let Some(e) = end.filter(|&e| !ends_on_needle(&mut run, e, p)) {
        end_on_last_row(&mut run, e, p);
        match run.last_mut() {
            Some(q) if q.0.dist(e) <= SAME_HOLE => q.0 = e,
            _ => push(&mut run, e, 0),
        }
    }
    Some(vec![run])
}

/// NOVAstitch («b parte 4»): 3D layers with S in the middle, like the satin: S, straight
/// stitches under the column to X, the layers from X; the last layer (the whole column,
/// in the object's thread) with E as the satin's cover. `None`: S not set or at an end.
pub fn layered_with_ends(paths: &[SubPath], p: &crate::model::Layered3dParams, fabric: &crate::model::FabricProfile, start: Option<Point>, end: Option<Point>) -> Option<Vec<Run>> {
    let geo = satin_geometry(paths, &p.satin)?;
    let (en, x_is_start) = ends_of(geo, start, end, &satin_x)?;
    // the layers from X: the first one begins at the column's start
    let reverse = if x_is_start { p.satin.reverse } else { !p.satin.reverse };
    let lp = crate::model::Layered3dParams { satin: SatinParams { reverse, ..p.satin.clone() }, ..p.clone() };
    // NOVAstitch (module 0, contract rev 2166–2167): the final layer is found by its index, no
    // more by the colour change before it (none now: the whole piece in one thread)
    let (mut runs, k) = super::layered3d::layers(paths, &lp, fabric);
    if runs.is_empty() {
        return None;
    }
    // where the final layer begins (before the way from S is put in front of the first run)
    let wrap_at = runs.get(k).and_then(|r| r.first()).map(|q| q.0);
    let mut lead: Run = Vec::new();
    push(&mut lead, en.s, flags::TRAVEL);
    let to_x: Vec<Point> = std::iter::once(en.s).chain(en.c[..=en.si].iter().rev().map(|x| x.0)).collect();
    under_run(&mut lead, &to_x);
    // no inner layer (all too narrow): the way from S goes before the final layer as sewn with E
    let lead_alone = (k == 0).then(|| lead.clone());
    for (q, f) in runs[0].drain(..) {
        push(&mut lead, q, f);
    }
    runs[0] = lead;
    // the last layer: from where it begins, with E
    if en.end.is_some() {
        let at = wrap_at?;
        let (extra_pull, density) = (fabric.pull_comp, fabric.density_scale);
        let plain = SatinParams { underlay_auto: false, center_walk: false, contour_underlay: false, zigzag_underlay: false, foam: None, ..p.satin.clone() };
        let wgeo = satin_geometry(paths, &plain)?;
        let wc = centre(&wgeo);
        let from_start = wc.first()?.0.dist(at) <= wc.last()?.0.dist(at);
        let mut wgeo = if from_start { wgeo } else { reversed(&wgeo) };
        let mut c = centre(&wgeo);
        let total = c.last()?.1.s;
        let (_, ea) = place(&wgeo, &c, en.end?, true)?;
        let mut run: Run = Vec::new();
        if ea.s < AT_END {
            // E where the last layer begins: under it to the other end first, and from there
            let all: Vec<Point> = std::iter::once(at).chain(c.iter().map(|q| q.0)).collect();
            under_run(&mut run, &all);
            wgeo = reversed(&wgeo);
            c = centre(&wgeo);
        }
        let e_on = if ea.s < AT_END || ea.s > total - AT_END { None } else { en.end.and_then(|e| place(&wgeo, &c, e, true)) };
        let wrap = Ends { s: at, end: en.end, geo: wgeo, c, si: 0, e_on };
        cover_to_end(&mut run, &wrap, &plain, extra_pull, density)?;
        runs.truncate(k);
        match lead_alone {
            Some(mut lead) => {
                for (q, f) in run {
                    push(&mut lead, q, f);
                }
                runs.push(lead);
            }
            None => runs.push(run),
        }
    }
    Some(runs)
}

/// NOVAstitch (module 0, contract rev 2166–2167): a piece entered from `s`, a point on its column
/// (the caller's S on a head): `s` first, then straight stitches under the column, along its
/// centre, to where the runs begin. Nothing when `s` is not on the column or is that point.
pub fn enter_from(paths: &[SubPath], p: &SatinParams, s: Point, runs: &mut [Run]) {
    let Some(run) = runs.iter_mut().find(|r| !r.is_empty()) else { return };
    let f = run[0].0;
    if f.dist(s) <= 0.05 || onto_column(paths, p, s).is_none_or(|on| on.dist(s) > 1e-9) {
        return;
    }
    let Some(geo) = satin_geometry(paths, p) else { return };
    let c = centre(&geo);
    let (Some((si, _)), Some((fi, _))) = (place(&geo, &c, s, false), place(&geo, &c, f, false)) else { return };
    let mut way = vec![s];
    if si <= fi {
        way.extend(c[si..=fi].iter().map(|q| q.0));
    } else {
        way.extend(c[fi..=si].iter().rev().map(|q| q.0));
    }
    way.push(f);
    let mut lead: Run = Vec::new();
    push(&mut lead, s, flags::TRAVEL);
    under_run(&mut lead, &way);
    // the runs' first point keeps its own flags
    if lead.len() > 1 && lead.last().is_some_and(|q| q.0.dist(f) < 1e-9) {
        lead.pop();
    }
    for (q, fl) in run.drain(..) {
        push(&mut lead, q, fl);
    }
    *run = lead;
}

// ---------------------------------------------------------------------------
// NOVAstitch (module 0, contract rev 1887 «Il satin parte dove arriva il
// collegamento»): a satin reached by a join (a link of module k's lettering,
// a group of module m, a join the user chose) starts where the link arrives
// and ends where the next one leaves, instead of near a rail: no straight
// stitches over the column just sewn. Only for those satins: the planner
// passes the points, every other satin is sewn as before.

/// How far outside its rails a point still counts as on the column (its edge, mm).
const ON_EDGE: f64 = 0.3;

/// The point of a column nearest `q`: `q` itself when it lies inside the column (or on
/// its edge), else its nearest point on the column's centre.
pub fn onto_column(paths: &[SubPath], p: &SatinParams, q: Point) -> Option<Point> {
    let geo = satin_geometry(paths, p)?;
    let c = centre(&geo);
    let (i, _) = nearest(&c, q)?;
    // the column's outline: the first rail, then the second back
    let mut ring: Vec<Point> = geo.sections.iter().flat_map(|(s0, _)| s0.iter().copied()).collect();
    ring.extend(geo.sections.iter().rev().flat_map(|(_, s1)| s1.iter().rev().copied()));
    let on_edge = ring.iter().zip(ring.iter().cycle().skip(1)).any(|(&a, &b)| {
        let ab = b - a;
        let t = if ab.dot(ab) > 1e-12 { ((q - a).dot(ab) / ab.dot(ab)).clamp(0.0, 1.0) } else { 0.0 };
        (a + ab * t).dist(q) <= ON_EDGE
    });
    Some(if on_edge || crate::geom::point_in_ring(q, &ring) { q } else { c[i].0 })
}

/// The two ends of a column: the centres of its first and last stitch places.
pub fn column_ends(paths: &[SubPath], p: &SatinParams) -> Option<(Point, Point)> {
    let geo = satin_geometry(paths, p)?;
    let c = centre(&geo);
    Some((c.first()?.0, c.last()?.0))
}

/// A satin column joined to what comes before it (`entry`: where the link arrives)
/// and/or after it (`exit`: where the next one leaves). With the entry in the
/// middle of the column, the column is sewn as with the user's S and E there.
/// Otherwise from the end nearest the entry: the entry first, then the column
/// (underlay and cover) so that its cover ends at the end nearest the exit,
/// the exit last. `None`: sewn as before (several columns, foam, a bisatin or
/// a festone that would have to come back). `from`, without an entry: the column is
/// sewn from the end nearest it (its orientation as before), and comes back to the exit
/// if it is there.
pub fn satin_linked(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile, entry: Option<Point>, exit: Option<Point>, from: Option<Point>) -> Option<Vec<Run>> {
    if entry.is_none() && exit.is_none() {
        return None;
    }
    if (p.multi && paths.len() > 1) || p.foam.is_some() {
        return None;
    }
    if entry.is_some() {
        if let Some(mut runs) = satin_with_ends(paths, p, fabric, entry, exit) {
            if let (Some(e), Some(run)) = (exit, runs.last_mut()) {
                end_on_last_row(run, e, p);
            }
            return Some(runs);
        }
    }
    let geo = satin_geometry(paths, p)?;
    let c = centre(&geo);
    let (a, b) = (c.first()?.0, c.last()?.0);
    // an exit in the middle of the column (and the entry at an end): as before
    let total = c.last()?.1.s;
    if let Some(e) = exit {
        let (_, ea) = place(&geo, &c, e, true)?;
        if ea.s >= AT_END && ea.s <= total - AT_END {
            return None;
        }
    }
    // X, the end the column is sewn from: the one nearest the entry; without
    // an entry the one away from the exit
    let from_a = match (entry.or(from), exit) {
        (Some(s), _) => s.dist(a) <= s.dist(b),
        (None, Some(e)) => e.dist(b) <= e.dist(a),
        _ => true,
    };
    let geo = if from_a { geo } else { reversed(&geo) };
    // the cover ends at X (it comes back) or at Y
    let (x, y) = if from_a { (a, b) } else { (b, a) };
    let back_to_x = exit.is_some_and(|e| e.dist(x) < e.dist(y));
    let mut run: Run = Vec::new();
    if let Some(s) = entry {
        push(&mut run, s, flags::TRAVEL);
    }
    // NOVAstitch (module 0, contract rev 2261, item 2): the exit on a rail at its head: the cover
    // ends on the exit's rail (`column_on_rails`). Part 2 (b), agreement r–0 rev 2275: the entry
    // too, when the cover is the first thing sewn (no underlay before it); then the exit by the
    // point B (in #459, turned for the entry by a point near the middle, the column ended on the
    // other rail and what follows began farther: b, 02-grand-hotel)
    let col = (!back_to_x)
        .then(|| column_on_rails(paths, p, !from_a, entry, true, exit, |q| satin_geometry(paths, q).map(|g| column(&if from_a { g } else { reversed(&g) }, q, fabric))))
        .flatten()
        .unwrap_or_else(|| column(&geo, p, fabric));
    let ends_at_x = col.last().is_some_and(|q| q.0.dist(x) < q.0.dist(y));
    if ends_at_x == back_to_x || exit.is_none() {
        for (q, f) in col {
            push(&mut run, q, f);
        }
    } else {
        if p.bisatin || p.method == SatinMethod::EStitch {
            return None;
        }
        column_ending(&mut run, &geo, p, fabric, back_to_x)?;
    }
    // NOVAstitch (module 0, contract rev 2261, item 2): an exit on the rail's very end the cover
    // already ends on is not a pushed E (`end_on_last_row` would take that stitch off)
    if let Some(e) = exit.filter(|&e| !ends_at(&run, e)) {
        end_on_last_row(&mut run, e, p);
    }
    Some(vec![run])
}

/// NOVAstitch (module 0, contract rev 1908–1911): one visit of a satin sewn in several, the
/// stretch of the column from `from` to `to` (points, taken onto the column's centre). The
/// cover is the whole column's, plotted as when it is sewn in one go, cut at the rows: the visit
/// sews the rows whose middle lies between `from` and `to`, from the last point of the row
/// before them, so that the visits of one column, end to end, sew every stitch of it once (no
/// hole, no stitch twice at a joint), either way. `own_underlay`: first the column's underlay
/// under the stretch only, out from `from` and back to it (none on a column under the width
/// threshold, contract rev 1910). From end to end along the column: the column as before.
/// NOVAstitch (module 0, contract rev 2070/2071): `Column`, the underlay of the whole column,
/// once, by the visit sewn first, from `from` (on the centre) back to it (`column_underlay`), then
/// the rows; `None`, the rows only. The visit ends on its last row (rule (c), 04/12, in
/// `generate_linked`). `Own` (designs saved before) as it was.
/// `None`: a column this cannot cut (several columns, foam, bisatin), sewn whole.
pub fn satin_span(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile, from: Point, to: Point, under: crate::model::SpanUnderlay, sparse: bool) -> Option<Run> {
    satin_span_reaching(paths, p, fabric, from, to, under, sparse, Reach::default())
}

/// NOVAstitch (module 0, contract rev 2646, board B196): what a visit has besides its two points: the pairs it sews
/// beyond them, and which places of the column they are. The default, neither, is the visit as before.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct Reach {
    /// `Span::from_pairs`, `Span::to_pairs`.
    pub from_pairs: u32,
    pub to_pairs: u32,
    /// `Span::from_at`, `Span::to_at`: both or neither.
    pub at: Option<(f64, f64)>,
    /// `Span::covered`.
    pub covered: Option<(f64, f64)>,
}

impl Reach {
    pub fn of(sp: &crate::model::Span) -> Reach {
        Reach { from_pairs: sp.from_pairs, to_pairs: sp.to_pairs, at: sp.from_at.zip(sp.to_at), covered: sp.covered }
    }
}

/// How far from the written place (a part of the column's length) and from the point (mm) the column may pass, for the
/// place to choose between its passages (the standard's 0.05; 0.5 mm as for a letter sewn at any size).
const AT_WITHIN: f64 = 0.05;
const AT_NEAR: f64 = 0.5;

/// NOVAstitch (module 0, contract rev 2646): the place of the column by the point `q` that lies near `at`, its position
/// from 0 (the first pair of points of the rails) to 1. `None`: the column does not pass by `q` there.
fn along_near(c: &[(Point, Along)], q: Point, at: f64) -> Option<Along> {
    let total = c.last()?.1.s;
    let lo = c.partition_point(|x| x.1.s < (at - AT_WITHIN) * total);
    let hi = c.partition_point(|x| x.1.s <= (at + AT_WITHIN) * total);
    let part = c.get(lo..hi)?;
    let found = along_at(part, q)?;
    (point_along(c, found).dist(q) <= AT_NEAR).then_some(found)
}

/// Is the column sewn from the end of its first rail, as drawn, to its start (turned by hand, or by the rail it
/// follows)? Then a position written along the rails counts from the other end.
fn runs_backwards(paths: &[SubPath], p: &SatinParams, c: &[(Point, Along)]) -> bool {
    use crate::model::RailReverse as R;
    // the direction of the first rail as it is drawn
    let reverse_rails = match p.reverse_rails {
        R::Both => R::None,
        R::First => R::Second,
        r => r,
    };
    let drawn = SatinParams { reverse: false, swap_rails: false, reverse_rails, ..p.clone() };
    let Some(d) = satin_geometry(paths, &drawn).map(|g| centre(&g)) else { return false };
    let quarter = |c: &[(Point, Along)], k: f64| {
        let total = c.last().map_or(0.0, |x| x.1.s);
        c.iter().find(|x| x.1.s >= total * k).map(|x| x.0)
    };
    match (quarter(c, 0.25), quarter(&d, 0.25), quarter(&d, 0.75)) {
        (Some(q), Some(a), Some(b)) => q.dist(b) < q.dist(a),
        _ => false,
    }
}

/// The two places of a visit on the column, when it says them and the column passes by its points there.
fn written_ends(c: &[(Point, Along)], turned: bool, from: Point, to: Point, at: Option<(f64, f64)>) -> Option<(Along, Along)> {
    let (f, t) = at?;
    let on = |k: f64| if turned { 1.0 - k } else { k };
    Some((along_near(c, from, on(f))?, along_near(c, to, on(t))?))
}

/// NOVAstitch (module 0, contract rev 2646, board B196): the part of a column its visits cover, from 0 to 1 along its
/// rails as drawn, when an end is left short (over another column, or under it, with its pairs). `None`: they reach both
/// ends, or an end is not covered and has no pairs (a design as before): the underlay is the whole column's.
pub fn covered_part(paths: &[SubPath], p: &SatinParams, visits: &[crate::model::Span]) -> Option<(f64, f64)> {
    let geo = satin_geometry(paths, p)?;
    let c = centre(&geo);
    let total = c.last()?.1.s;
    let turned = runs_backwards(paths, p, &c);
    // the first and the last place covered, each with the pairs written there
    let (mut lo, mut hi) = ((f64::MAX, 0), (f64::MIN, 0));
    for sp in visits {
        let (from, to) = (Point::from_arr(sp.from), Point::from_arr(sp.to));
        let (a, b) = match written_ends(&c, turned, from, to, sp.from_at.zip(sp.to_at)) {
            Some(ends) => ends,
            None => (along_at(&c, from)?, along_at(&c, to)?),
        };
        for (s, pairs) in [(a.s, sp.from_pairs), (b.s, sp.to_pairs)] {
            lo = if s < lo.0 { (s, pairs) } else { lo };
            hi = if s > hi.0 { (s, pairs) } else { hi };
        }
    }
    let lo = if lo.1 > 0 { lo.0 / total } else { 0.0 };
    let hi = if hi.1 > 0 { hi.0 / total } else { 1.0 };
    if !(lo < hi) || (lo <= 1e-3 && hi >= 1.0 - 1e-3) {
        return None;
    }
    Some(if turned { (1.0 - hi, 1.0 - lo) } else { (lo, hi) })
}

/// The part of a column between two distances from its start, and the place `at` on it.
fn part_between(geo: &SatinGeometry, c: &[(Point, Along)], lo: f64, hi: f64, at: Along) -> Option<(SatinGeometry, Along)> {
    let total = c.last()?.1.s;
    let on = |c: &[(Point, Along)], s: f64| -> Option<Along> {
        let i = c.partition_point(|x| x.1.s < s);
        if i == 0 || i == c.len() {
            return Some(if i == 0 { c.first()?.1 } else { c.last()?.1 });
        }
        let (a, b) = (c[i - 1].1, c[i].1);
        let k = (s - a.s) / (b.s - a.s).max(1e-12);
        // across two sections: the start of the second
        Some(Along { section: b.section, t: if a.section == b.section { a.t + (b.t - a.t) * k } else { b.t * k }, s })
    };
    let head = if hi >= total - 1e-6 { SatinGeometry { sections: geo.sections.clone() } } else { cut(geo, on(c, hi)?).0 };
    let part = if lo <= 1e-6 { head } else { cut(&head, on(&centre(&head), lo)?).1 };
    let along = on(&centre(&part), (at.s - lo).max(0.0))?;
    Some((part, along))
}

/// NOVAstitch (module 0, contract rev 2646, board B196): `satin_span` with the pairs a visit sews beyond its points and
/// the places they are on the column (`Reach`). The pairs are rows of the whole column, sewn again on top of the visit
/// before (a joint) or into what the column's end meets; never beyond the ends of the column.
#[allow(clippy::too_many_arguments)]
pub fn satin_span_reaching(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile, from: Point, to: Point, under: crate::model::SpanUnderlay, sparse: bool, reach: Reach) -> Option<Run> {
    use crate::model::SpanUnderlay;
    if sparse {
        return Some(sparse_span(paths, p, fabric, from, to));
    }
    let own_underlay = under == SpanUnderlay::Own;
    if (p.multi && paths.len() > 1) || p.foam.is_some() || p.bisatin {
        return None;
    }
    let geo = satin_geometry(paths, p)?;
    let c = centre(&geo);
    let total = c.last()?.1.s;
    // rev 2646: the two places, when the visit says them and the column passes by its points there
    let turned = (reach.at.is_some() || reach.covered.is_some()) && runs_backwards(paths, p, &c);
    let placed_ends = written_ends(&c, turned, from, to, reach.at);
    let (fa, mut ta) = match placed_ends {
        Some(ends) => ends,
        None => (along_at(&c, from)?, along_at(&c, to)?),
    };
    const END: f64 = 0.01;
    // a ring (the O of a letter) in one visit, from a point back to it: the whole ring from there
    let ring = c[0].0.dist(c[c.len() - 1].0) < 0.1;
    // on a ring the seam is both its start and its end: a visit to the seam itself goes on to
    // the end (from it, it starts at the start: `along_at` gives that)
    if placed_ends.is_none() && ring && ta.s <= 1e-6 && fa.s > END {
        ta = c[c.len() - 1].1;
    }
    let forward = fa.s <= ta.s;
    let (lo, hi) = if forward { (fa, ta) } else { (ta, fa) };
    if ring && hi.s - lo.s < END {
        return Some(ring_from(&geo, &c, p, fabric, fa, under));
    }
    let (at_start, at_end) = (lo.s <= END, hi.s >= total - END);
    if at_start && at_end && own_underlay {
        return Some(column(&if forward { geo } else { reversed(&geo) }, p, fabric));
    }
    let (extra_pull, density) = (fabric.pull_comp, fabric.density_scale);
    let mut run: Run = Vec::new();
    // rev 2070/2071: "column", the whole column's underlay from `from`, on the centre, back to it
    if under == SpanUnderlay::Column {
        let fc = point_along(&c, fa);
        // rev 2646: not under an end left short, where nothing would cover it
        let part = reach.covered.and_then(|(a, b)| {
            let (a, b) = if turned { (1.0 - b, 1.0 - a) } else { (a, b) };
            part_between(&geo, &c, a * total, b * total, fa).map(|(g, at)| (g, at, a * total, b * total))
        });
        let (u, lo_end, hi_end) = match &part {
            Some((g, at, a, b)) => (column_underlay(g, p, fabric, *at, forward), *a, *b),
            None => (column_underlay(&geo, p, fabric, fa, forward), 0.0, total),
        };
        // NOVAstitch (rev 2130/2131): from a head, the underlay starts on the rail there and ends where
        // it ends, with no stitch to the centre of the head and back
        let from_head = fa.s <= lo_end + END || fa.s >= hi_end - END;
        if !u.is_empty() {
            if !from_head {
                push(&mut run, fc, flags::UNDERLAY);
            }
            for (q, f) in u {
                push(&mut run, q, f);
            }
            if !from_head {
                push(&mut run, fc, flags::UNDERLAY);
            }
        }
    }
    if own_underlay {
        let pairs = plot_points_on_rails(&geo, 1.0, 0.0, 0.0);
        let w = pairs.iter().map(|(a, b)| a.dist(*b)).sum::<f64>() / pairs.len().max(1) as f64;
        // the 1.2 mm threshold for the automatic underlay only: one chosen by hand stays (08/12)
        if !p.underlay_auto || w >= super::underlay::satin_no_underlay_below(fabric) {
            // the stretch: the column cut at hi, then at lo
            let head = if at_end { SatinGeometry { sections: geo.sections.clone() } } else { cut(&geo, hi).0 };
            let part = if at_start {
                head
            } else {
                let ch = centre(&head);
                let (_, l) = nearest(&ch, c.iter().find(|x| x.1.s >= lo.s).map_or(from, |x| x.0))?;
                cut(&head, l).1
            };
            if !part.sections.is_empty() {
                let part = if forward { part } else { reversed(&part) };
                let which = super::underlay::satin_underlay(w, p, fabric);
                let passes = super::underlay::satin_contour_passes(w, p, fabric);
                // out and back: a centre walk an even number of times
                let mut q = p.clone();
                q.center_walk_repeats = q.center_walk_repeats.max(1).div_ceil(2) * 2;
                underlay(&part, &q, which, passes, &mut run, density);
            }
        }
    }
    let (pts, rows) = top_rows(&geo, p, extra_pull, density);
    let placed = placed_along(&c, &rows);
    let inside = |s: f64| (at_start || s >= lo.s) && (at_end || s < hi.s);
    let mut first = placed.iter().position(|&s| inside(s));
    let mut last = placed.iter().rposition(|&s| inside(s));
    // rev 2646: the pairs beyond its points, towards the column's start (`before`) and its end (`after`)
    let (before, after) = if forward { (reach.from_pairs, reach.to_pairs) } else { (reach.to_pairs, reach.from_pairs) };
    if (before > 0 || after > 0) && !rows.is_empty() {
        // a visit shorter than a row has none of its own: the pairs are laid from where it is
        let f = first.unwrap_or_else(|| placed.partition_point(|&s| s < lo.s));
        let end = last.map_or(f, |l| l + 1).saturating_add(after as usize).min(rows.len());
        let f = f.saturating_sub(before as usize);
        (first, last) = if end > f { (Some(f), Some(end - 1)) } else { (None, None) };
    }
    if let (Some(f), Some(l)) = (first, last) {
        let begin = if f == 0 { 0 } else { rows[f - 1].0.saturating_sub(1) };
        let end = rows[l].0;
        if end > begin {
            let mut cover = pts[begin..end].to_vec();
            if !forward {
                cover.reverse();
            }
            for q in cover {
                push(&mut run, q, 0);
            }
        }
    }
    Some(run)
}

/// NOVAstitch (module 0, contract rev 2261, item 2 part 2 (b), agreement r–0 rev 2275): a visit
/// (`satin_span`) the thread comes into at `entry` (where the link arrives, from the plan): when its
/// cover is the first thing sewn (no underlay before it, rev 2130) and `entry` is on a rail of its
/// first row (within a quarter of the row from one of its ends, `ON_RAIL_ROW`), the visit is sewn
/// with its rails swapped if that begins it on `entry`'s rail. The same rows, the other way across.
/// Not when the swap ends it farther from `exit` (where the link leaves): the rail a visit begins
/// on also sets the one it ends on, and its last row is the seam with the next visit of its column
/// (b, #462, 02-grand-hotel, GRAND · O: turned, it ended on the far rail, short of the seam row,
/// and a stretch of thread showed, +0,15 mm).
/// `None`: as `satin_span` (an underlay first, `entry` in the middle or away, the end farther from
/// `exit`, E-stitch, a sparse passage, a column it cannot cut).
#[allow(clippy::too_many_arguments)]
pub fn satin_span_entered(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile, from: Point, to: Point, under: crate::model::SpanUnderlay, entry: Point, exit: Option<Point>, reach: Reach) -> Option<Run> {
    if p.method == SatinMethod::EStitch {
        return None;
    }
    let one = satin_span_reaching(paths, p, fabric, from, to, under, false, reach)?;
    let turned = SatinParams { swap_rails: !p.swap_rails, ..p.clone() };
    let two = satin_span_reaching(paths, &turned, fabric, from, to, under, false, reach)?;
    let (&(f1, g1), &(f2, g2)) = (one.first()?, two.first()?);
    if g1 != 0 || g2 != 0 || entry.dist(f1).min(entry.dist(f2)) >= ENTRY_TURN * f1.dist(f2) {
        return None;
    }
    if entry.dist(f1) <= entry.dist(f2) {
        return Some(one);
    }
    // the end: not farther from the exit than unturned
    let last = |r: &Run| r.iter().rev().find(|q| q.1 == 0).map(|q| q.0);
    if let (Some(e), Some(l1), Some(l2)) = (exit, last(&one), last(&two)) {
        if e.dist(l2) > e.dist(l1) {
            return None;
        }
    }
    Some(two)
}

/// NOVAstitch (module 0, contract rev 2261 item 2, agreement r–0 rev 2275): a visit turns only when the
/// thread arrives this near one of its two first points, as a share of the distance between them (the
/// column's width there).
pub const ENTRY_TURN: f64 = 0.25;

/// NOVAstitch (module 0, contract rev 2326 point c, with r): where a visit begins and ends, as it is and
/// turned (its rails swapped), and whether `satin_span_entered` may turn it. One definition for the
/// engine and r's judge (wasm `visitStarts`): the judge turns it when `can_turn` and the thread arrives
/// within `ENTRY_TURN` of the distance between `as_is` and `turned`, nearer `turned`, and the turned
/// end is not farther from where the thread goes next than `last_as_is`.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct VisitEnds {
    /// The first point as the visit is sewn without an entry.
    pub as_is: Point,
    /// The first point turned (the same as `as_is` when it cannot turn).
    pub turned: Point,
    /// Not E-stitch, and both first points are stitches of the cover (no underlay first).
    pub can_turn: bool,
    /// The last stitch of the cover, as it is and turned.
    pub last_as_is: Option<Point>,
    pub last_turned: Option<Point>,
}

/// NOVAstitch (module 0, contract rev 2326 point c): the ends of a visit from `from` to `to` (see
/// `VisitEnds`); `None` where `satin_span` sews nothing.
pub fn visit_ends(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile, from: Point, to: Point, under: crate::model::SpanUnderlay, reach: Reach) -> Option<VisitEnds> {
    let last = |r: &Run| r.iter().rev().find(|q| q.1 == 0).map(|q| q.0);
    let one = satin_span_reaching(paths, p, fabric, from, to, under, false, reach)?;
    let &(f1, g1) = one.first()?;
    let two = (p.method != SatinMethod::EStitch).then(|| satin_span_reaching(paths, &SatinParams { swap_rails: !p.swap_rails, ..p.clone() }, fabric, from, to, under, false, reach)).flatten();
    let first_two = two.as_ref().and_then(|r| r.first().copied());
    Some(VisitEnds {
        as_is: f1,
        turned: first_two.map_or(f1, |f| f.0),
        can_turn: first_two.is_some_and(|(_, g2)| g1 == 0 && g2 == 0),
        last_as_is: last(&one),
        last_turned: two.as_ref().and_then(last).or(last(&one)),
    })
}

/// NOVAstitch (module 0, contract rev 2085/2093): the distance between the points of one rail of
/// a sparse passage (`Span::sparse`), mm.
pub const SPARSE_SPACING: f64 = 0.9;
/// Narrower than this (mm), a sparse passage is straight stitch on the column's centre.
const SPARSE_MIN_WIDTH: f64 = 1.0;
/// The straight stitch of a sparse passage on a narrow column, mm.
const SPARSE_RUN: f64 = 2.5;
/// NOVAstitch (module 0, contract rev 2325): the fewest rows of a sparse passage (never only the way
/// over the column sewn).
const SPARSE_MIN_ROWS: usize = 1;
/// NOVAstitch (module 0, contract rev 2325): how dense a sparse passage may get to have its rows, mm
/// (the distance between the points of one rail).
const SPARSE_SPACING_MIN: f64 = 0.6;
/// The step from `SPARSE_SPACING` down to `SPARSE_SPACING_MIN`, mm.
const SPARSE_SPACING_STEP: f64 = 0.05;

/// NOVAstitch (module 0, contract rev 2085/2093, the human decision-maker): a passage over a column already
/// sewn, from `from` to `to`, as a sparse zigzag across it: the column's own rows (its rails and
/// guides: the direction of its stitches) every `SPARSE_SPACING` on each rail, whatever its
/// spacing and the fabric; no pull compensation, no underlay, a plain zigzag (also on E-stitch or
/// random columns), long stitches split as the column's. Every stitch a travel. A column narrower
/// than `SPARSE_MIN_WIDTH`, or one the visits cannot sew: straight stitch on the way.
fn sparse_span(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile, from: Point, to: Point) -> Run {
    let mut q = p.clone();
    q.method = SatinMethod::Satin;
    q.spacing = SPARSE_SPACING;
    q.pull_comp = 0.0;
    q.pull_comp_pct = 0.0;
    if let Some(sr) = q.second_rail.as_mut() {
        sr.pull_comp = None;
        sr.pull_comp_pct = None;
    }
    q.random_wider = 0.0;
    q.random_narrower = 0.0;
    q.random_spacing = 0.0;
    q.foam = None;
    q.bisatin = false;
    let flat = crate::model::FabricProfile { pull_comp: 0.0, density_scale: 1.0, ..*fabric };
    let geo = satin_geometry(paths, &q);
    let narrow = geo.as_ref().is_none_or(|geo| {
        let pairs = plot_points_on_rails(geo, 1.0, 0.0, 0.0);
        pairs.iter().map(|(a, b)| a.dist(*b)).sum::<f64>() / (pairs.len().max(1) as f64) < SPARSE_MIN_WIDTH
    });
    // contract rev 2120: never the row on a head; in from the rail the thread comes from
    let inside = geo.as_ref().map(|g| SparseInside::of(g, from));
    let zig = if narrow {
        None
    } else {
        let zig = |q: &SatinParams| satin_span(paths, q, &flat, from, to, crate::model::SpanUnderlay::None, false).map(|run| inside.as_ref().map_or(run.clone(), |i| i.keep(run)));
        zig(&q).map(|run| match inside.as_ref().and_then(|i| i.rail) {
            // the first point on the other rail: the same rows, their stitches the other way
            Some(near) if run.first().is_some_and(|f| inside.as_ref().is_some_and(|i| i.side(f.0) != near)) => {
                let mut swapped = q.clone();
                swapped.swap_rails = !swapped.swap_rails;
                match zig(&swapped) {
                    Some(other) if other.first().is_some_and(|f| inside.as_ref().is_some_and(|i| i.side(f.0) == near)) => other,
                    _ => run,
                }
            }
            _ => run,
        })
    };
    let mut run = match zig {
        Some(run) if !run.is_empty() => run,
        // no row between `from` and `to` (a passage across the column): its nearest row, rail to rail
        _ => (!narrow).then(|| sparse_one_row(paths, &q, from, to)).flatten().unwrap_or_else(|| sparse_on_centre(paths, &q, from, to)),
    };
    // NOVAstitch (module 0, contract rev 2323/2325): never only the way over the column sewn: at least
    // SPARSE_MIN_ROWS rows, also on a narrow column (rev 2093 corrected for this). First the zigzag a
    // little denser, down to SPARSE_SPACING_MIN; if that is not enough, one row in the middle.
    if let Some(inside) = inside.as_ref() {
        if sparse_rows(&run, inside) < SPARSE_MIN_ROWS {
            if !narrow {
                let mut spacing = SPARSE_SPACING;
                while spacing > SPARSE_SPACING_MIN + 1e-9 {
                    spacing = (spacing - SPARSE_SPACING_STEP).max(SPARSE_SPACING_MIN);
                    let denser = SatinParams { spacing, ..q.clone() };
                    let more = satin_span(paths, &denser, &flat, from, to, crate::model::SpanUnderlay::None, false).map(|r| inside.keep(r));
                    if let Some(more) = more.filter(|r| sparse_rows(r, inside) >= SPARSE_MIN_ROWS) {
                        run = more;
                        break;
                    }
                }
            }
            if sparse_rows(&run, inside) < SPARSE_MIN_ROWS {
                if let Some(row) = sparse_one_row(paths, &q, from, to) {
                    let (a, b) = (row[0].0, row[row.len() - 1].0);
                    let mut with_row = sparse_on_centre(paths, &q, from, a);
                    with_row.extend(row);
                    with_row.extend(sparse_on_centre(paths, &q, b, to));
                    run = with_row;
                }
            }
        }
    }
    for s in run.iter_mut() {
        s.1 = (s.1 & !flags::UNDERLAY) | flags::TRAVEL;
    }
    run
}

/// NOVAstitch (module 0, contract rev 2120): how far from the heads a sparse passage stays, mm (half
/// a step: never the row on a head, the side of the column where its rails end).
const SPARSE_HEAD: f64 = SPARSE_SPACING / 2.0;

/// NOVAstitch (module 0, contract rev 2120): where a sparse passage may sew on a column: its centre
/// (for how far a point is along it), its two rails, and the rail `from` lies on (`None`: on the
/// centre, or so near it that neither rail is the thread's side).
struct SparseInside {
    c: Vec<(Point, Along)>,
    total: f64,
    rails: (Vec<Point>, Vec<Point>),
    rail: Option<bool>,
}

impl SparseInside {
    fn of(geo: &SatinGeometry, from: Point) -> SparseInside {
        let c = centre(geo);
        let total = c.last().map_or(0.0, |x| x.1.s);
        let r0: Vec<Point> = geo.sections.iter().flat_map(|s| s.0.iter().copied()).collect();
        let r1: Vec<Point> = geo.sections.iter().flat_map(|s| s.1.iter().copied()).collect();
        let mut me = SparseInside { c, total, rails: (r0, r1), rail: None };
        let (d0, d1) = (me.to_rail(from, false), me.to_rail(from, true));
        me.rail = ((d0 - d1).abs() > 0.1).then_some(d1 < d0);
        me
    }

    /// The distance from a point to a rail (`false`: the first, `true`: the second).
    fn to_rail(&self, p: Point, second: bool) -> f64 {
        let r = if second { &self.rails.1 } else { &self.rails.0 };
        r.windows(2).map(|w| sparse_seg_dist(p, w[0], w[1])).fold(f64::INFINITY, f64::min)
    }

    /// The rail a point is nearest.
    fn side(&self, p: Point) -> bool {
        self.to_rail(p, true) < self.to_rail(p, false)
    }

    /// The run without its points nearer a head than `SPARSE_HEAD` (along the centre).
    fn keep(&self, run: Run) -> Run {
        run.into_iter().filter(|q| along_at(&self.c, q.0).is_none_or(|a| a.s >= SPARSE_HEAD - 1e-6 && a.s <= self.total - SPARSE_HEAD + 1e-6)).collect()
    }
}

/// NOVAstitch (module 0, contract rev 2325): the rows of a sparse passage, rail to rail: how many
/// times its stitches go from one rail to the other (points about as near both rails do not count).
fn sparse_rows(run: &Run, inside: &SparseInside) -> usize {
    let mut last: Option<bool> = None;
    let mut rows = 0;
    for q in run {
        let (d0, d1) = (inside.to_rail(q.0, false), inside.to_rail(q.0, true));
        if (d0 - d1).abs() <= 0.1 {
            continue;
        }
        let side = d1 < d0;
        if last.is_some_and(|l| l != side) {
            rows += 1;
        }
        last = Some(side);
    }
    rows
}

/// The distance from a point to the segment a–b.
fn sparse_seg_dist(p: Point, a: Point, b: Point) -> f64 {
    let ab = b - a;
    let l2 = ab.dot(ab);
    let t = if l2 < 1e-18 { 0.0 } else { ((p - a).dot(ab) / l2).clamp(0.0, 1.0) };
    (a + ab * t).dist(p)
}

/// A sparse passage with no row between `from` and `to` (across the column): the column's row
/// (at `SPARSE_SPACING`, without compensation) nearest the middle of the two, rail to rail, from
/// the rail `from` lies on (contract rev 2120); `from` on the centre, from the first rail to the
/// second going forward (`from` before `to` along the column), the other way back; split as the
/// column's long stitches. Never a row nearer a head than `SPARSE_HEAD` (contract rev 2120).
fn sparse_one_row(paths: &[SubPath], p: &SatinParams, from: Point, to: Point) -> Option<Run> {
    let geo = satin_geometry(paths, p)?;
    let c = centre(&geo);
    let total = c.last()?.1.s;
    let (fa, ta) = (along_at(&c, from)?, along_at(&c, to)?);
    let mid = point_along(&c, Along { s: (fa.s + ta.s) / 2.0, ..fa });
    let pairs = plot_pairs(&geo, SPARSE_SPACING, Offsets::even(0.0, 0.0), None);
    let away = |x: &(Point, Point)| along_at(&c, x.0.lerp(x.1, 0.5)).is_some_and(|a| a.s >= SPARSE_HEAD - 1e-6 && a.s <= total - SPARSE_HEAD + 1e-6);
    let &(a, b) = pairs.iter().filter(|x| away(x)).min_by(|x, y| x.0.lerp(x.1, 0.5).dist(mid).partial_cmp(&y.0.lerp(y.1, 0.5).dist(mid)).unwrap())?;
    let inside = SparseInside::of(&geo, from);
    let (a, b) = match inside.rail {
        Some(second) if inside.side(a) == second => (a, b),
        Some(_) => (b, a),
        None if fa.s <= ta.s => (a, b),
        None => (b, a),
    };
    let n = if p.max_stitch_length > 0.0 { (a.dist(b) / p.max_stitch_length).ceil().max(1.0) as usize } else { 1 };
    Some((0..=n).map(|i| (a.lerp(b, i as f64 / n as f64), 0u8)).collect())
}

/// A sparse passage on a narrow column: straight stitch along its centre from `from` to `to`
/// (a straight line if it has none), never nearer a head than `SPARSE_HEAD` (contract rev 2120).
fn sparse_on_centre(paths: &[SubPath], p: &SatinParams, from: Point, to: Point) -> Run {
    let way: Vec<Point> = satin_geometry(paths, p)
        .and_then(|geo| {
            let c = centre(&geo);
            let total = c.last()?.1.s;
            let (mut fa, mut ta) = (along_at(&c, from)?, along_at(&c, to)?);
            if total > 2.0 * SPARSE_HEAD {
                fa.s = fa.s.clamp(SPARSE_HEAD, total - SPARSE_HEAD);
                ta.s = ta.s.clamp(SPARSE_HEAD, total - SPARSE_HEAD);
            }
            let (lo, hi) = (fa.s.min(ta.s), fa.s.max(ta.s));
            let mut w = vec![point_along(&c, fa)];
            let inner: Vec<Point> = c.iter().filter(|x| x.1.s > lo && x.1.s < hi).map(|x| x.0).collect();
            if fa.s <= ta.s {
                w.extend(inner);
            } else {
                w.extend(inner.into_iter().rev());
            }
            w.push(point_along(&c, ta));
            Some(w)
        })
        .unwrap_or_else(|| vec![from, to]);
    running_stitch(&way, SPARSE_RUN, 0.2).into_iter().map(|q| (q, 0u8)).collect()
}

/// NOVAstitch (module 0, contract rev 2070): the point of the centre at a place along it.
fn point_along(c: &[(Point, Along)], at: Along) -> Point {
    match c.iter().position(|x| x.1.s >= at.s) {
        Some(0) | None => c[if at.s <= 0.0 { 0 } else { c.len() - 1 }].0,
        Some(i) => {
            let ((a, aa), (b, ab)) = (c[i - 1], c[i]);
            let k = if ab.s - aa.s > 1e-12 { (at.s - aa.s) / (ab.s - aa.s) } else { 0.0 };
            a.lerp(b, k)
        }
    }
}

/// NOVAstitch (module 0, contract rev 2070): the underlay of the whole column (its rule,
/// automatic or chosen by hand; none on a column under the width threshold), sewn once by the
/// first visit of a column sewn in several, from `at` back to it: first the part of the column
/// away from the visit's way, out and back, then the part it goes on, out and back.
fn column_underlay(geo: &SatinGeometry, p: &SatinParams, fabric: &crate::model::FabricProfile, at: Along, forward: bool) -> Run {
    let mut run: Run = Vec::new();
    let pairs = plot_points_on_rails(geo, 1.0, 0.0, 0.0);
    let w = pairs.iter().map(|(a, b)| a.dist(*b)).sum::<f64>() / pairs.len().max(1) as f64;
    // the 1.2 mm threshold for the automatic underlay only: one chosen by hand stays (08/12)
    if p.underlay_auto && w < super::underlay::satin_no_underlay_below(fabric) {
        return run;
    }
    let (head, tail) = cut(geo, at);
    let (away, ahead) = if forward { (reversed(&head), tail) } else { (tail, reversed(&head)) };
    let which = super::underlay::satin_underlay(w, p, fabric);
    let passes = super::underlay::satin_contour_passes(w, p, fabric);
    // out and back: a centre walk an even number of times
    let mut q = p.clone();
    q.center_walk_repeats = q.center_walk_repeats.max(1).div_ceil(2) * 2;
    // NOVAstitch (rev 2130/2131, measured by r): a part shorter than one row of cover (the head behind a
    // `from` on it) has no row of its own: no underlay there and back across it
    let row = (p.spacing * fabric.density_scale).max(0.1);
    let long_enough = |g: &SatinGeometry| centre(g).last().is_some_and(|x| x.1.s >= row);
    for part in [away, ahead] {
        if !part.sections.is_empty() && long_enough(&part) {
            underlay(&part, &q, which, passes, &mut run, fabric.density_scale);
        }
    }
    run
}

/// The place along the column nearest a point, on the centre between its samples (not only at
/// them): a visit's ends 0.002 mm either side of a ring's seam are its end and its start.
fn along_at(c: &[(Point, Along)], p: Point) -> Option<Along> {
    if c.len() < 2 {
        return c.first().map(|x| x.1);
    }
    let mut best: Option<(f64, Along)> = None;
    for w in c.windows(2) {
        let ((a, aa), (b, ab)) = (w[0], w[1]);
        let ab_v = b - a;
        let l2 = ab_v.dot(ab_v);
        let k = if l2 > 1e-18 { ((p - a).dot(ab_v) / l2).clamp(0.0, 1.0) } else { 0.0 };
        let d = (a + ab_v * k).dist(p);
        if best.is_none_or(|(bd, _)| d < bd - 1e-12) {
            let s = aa.s + (ab.s - aa.s) * k;
            let at = if aa.section == ab.section {
                Along { section: aa.section, t: aa.t + (ab.t - aa.t) * k, s }
            } else if k < 0.5 {
                Along { s, ..aa }
            } else {
                Along { s, ..ab }
            };
            best = Some((d, at));
        }
    }
    best.map(|x| x.1)
}

/// NOVAstitch (module 0, contract rev 1908–1911, asked by r): the engine's centre of a satin
/// column and where its cover rows lie along it, for the tour to put its visits' `from` and
/// `to` between two rows.
#[derive(Debug, Clone, serde::Serialize)]
pub struct SatinCentre {
    /// The centre, from the column's start to its end (mm).
    pub points: Vec<[f64; 2]>,
    /// The distance of each point from the start along the centre (mm).
    pub s: Vec<f64>,
    pub total: f64,
    /// A ring (the O of a letter): it ends where it starts, the seam.
    pub ring: bool,
    /// The place of each cover row along the centre (s of its middle), in sewing order.
    pub rows: Vec<f64>,
}

pub fn satin_centre(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile) -> Option<SatinCentre> {
    if (p.multi && paths.len() > 1) || p.foam.is_some() || p.bisatin {
        return None;
    }
    let geo = satin_geometry(paths, p)?;
    let c = centre(&geo);
    let total = c.last()?.1.s;
    let (_, rows) = top_rows(&geo, p, fabric.pull_comp, fabric.density_scale);
    Some(SatinCentre {
        points: c.iter().map(|x| [x.0.x, x.0.y]).collect(),
        s: c.iter().map(|x| x.1.s).collect(),
        total,
        ring: c[0].0.dist(c[c.len() - 1].0) < 0.1,
        rows: placed_along(&c, &rows),
    })
}

/// `satin_centre` of an object of a design, on its fabric and with its thread (as it is sewn).
pub fn satin_centre_of(doc: &crate::model::Document, id: &str) -> Option<SatinCentre> {
    let obj = doc.objects.iter().find(|o| o.id == id)?;
    let crate::model::StitchParams::Satin(p) = &obj.stitch else { return None };
    let thread = doc.thread(&obj.thread);
    let mut profile = doc.fabric.profile();
    // NOVAstitch (module m, B174): the thread's list entry's factor when it has one
    profile.density_scale *= crate::model::density_scale_of(thread, thread.and_then(|t| t.weight).unwrap_or(doc.options.thread_weight));
    profile.knockdown = doc.options.knockdown;
    satin_centre(&obj.paths, p, &profile)
}

/// Where each row lies along the column (its middle on the centre), in order: each row is
/// looked for from the place of the one before, up to 3 mm on, so that a ring's last row (at
/// its seam, where it began) lies at its end, and a column passing near itself keeps its order.
fn placed_along(c: &[(Point, Along)], rows: &[(usize, Point)]) -> Vec<f64> {
    let mut from = 0;
    rows.iter()
        .map(|r| {
            let s0 = c[from].1.s;
            let near = c[from..].iter().enumerate().take_while(|(_, x)| x.1.s <= s0 + 3.0);
            let i = near.min_by(|a, b| a.1 .0.dist(r.1).partial_cmp(&b.1 .0.dist(r.1)).unwrap()).map_or(0, |x| x.0);
            from += i;
            c[from].1.s
        })
        .collect()
}

/// NOVAstitch (module 0, contract rev 1908–1911): a ring sewn in one visit from `at` back to
/// it. Its own underlay goes out and back on either side of `at`; the cover sews the rows of
/// the whole ring from the first after `at` round to it, with one stitch more where the ring
/// closes (from its last row to its first); where that last row is the first one again, it is
/// sewn once, not twice. At the ring's own start: the column as before.
fn ring_from(geo: &SatinGeometry, c: &[(Point, Along)], p: &SatinParams, fabric: &crate::model::FabricProfile, at: Along, under: crate::model::SpanUnderlay) -> Run {
    use crate::model::SpanUnderlay;
    let own_underlay = under == SpanUnderlay::Own;
    const END: f64 = 0.01;
    let total = c.last().map_or(0.0, |x| x.1.s);
    let at_ends = at.s <= END || at.s >= total - END;
    if at_ends && own_underlay {
        return column(&SatinGeometry { sections: geo.sections.clone() }, p, fabric);
    }
    let (extra_pull, density) = (fabric.pull_comp, fabric.density_scale);
    let mut run: Run = Vec::new();
    // rev 2070/2071: "column", the whole ring's underlay from `at`, on the centre, out and back on either side
    if under == SpanUnderlay::Column {
        let ac = point_along(c, at);
        let u = column_underlay(geo, p, fabric, at, true);
        if !u.is_empty() {
            push(&mut run, ac, flags::UNDERLAY);
            for (q, f) in u {
                push(&mut run, q, f);
            }
            push(&mut run, ac, flags::UNDERLAY);
        }
    }
    if own_underlay {
        let pairs = plot_points_on_rails(geo, 1.0, 0.0, 0.0);
        let w = pairs.iter().map(|(a, b)| a.dist(*b)).sum::<f64>() / pairs.len().max(1) as f64;
        // the 1.2 mm threshold for the automatic underlay only: one chosen by hand stays (08/12)
        if !p.underlay_auto || w >= super::underlay::satin_no_underlay_below(fabric) {
            let (head, tail) = cut(geo, at);
            let which = super::underlay::satin_underlay(w, p, fabric);
            let passes = super::underlay::satin_contour_passes(w, p, fabric);
            let mut q = p.clone();
            q.center_walk_repeats = q.center_walk_repeats.max(1).div_ceil(2) * 2;
            for part in [tail, reversed(&head)] {
                if !part.sections.is_empty() {
                    underlay(&part, &q, which, passes, &mut run, density);
                }
            }
        }
    }
    let (pts, rows) = top_rows(geo, p, extra_pull, density);
    let placed = placed_along(c, &rows);
    let k = if at_ends { 0 } else { placed.iter().position(|&s| s >= at.s).unwrap_or(0) };
    let begin = if k == 0 { 0 } else { rows[k - 1].0.saturating_sub(1) };
    // where the ring's last row is its first one again (the seam), round once: not three times
    let n = pts.len();
    let seam = n >= 4 && pts[n - 1].dist(pts[1]) < 0.05 && pts[n - 2].dist(pts[0]) < 0.05;
    let wrap = if k == 0 { 0..0 } else { usize::from(seam)..begin + 1 };
    let cover = pts[begin..].iter().chain(pts[wrap].iter());
    for &q in cover {
        push(&mut run, q, 0);
    }
    run
}

/// NOVAstitch (module 0, 07/12, regola (c) del 04/12): a joined satin ends on its last
/// row of cover, at the point of it nearest the exit: the last stitch goes back along
/// that row, not across the column; the next link is a step away (up to ~0.2 mm, where
/// the last row falls short of the head). A festone or a bisatin, whose last stitch is
/// no row: at the exit itself. Board B247: the whole row, from edge to edge, also where it is split
/// (a wide column, a variety): the last stitch alone is a piece of it.
pub(crate) fn end_on_last_row(run: &mut Run, e: Point, p: &SatinParams) {
    // the exit a column with E pushed as its last stitch: off again
    if run.len() > 2 && run.last().is_some_and(|q| q.0.dist(e) < 1e-9) {
        run.pop();
    }
    let n = run.len();
    let row = p.method == SatinMethod::Satin && !p.bisatin && n >= 2 && run[n - 1].1 == 0 && run[n - 2].1 == 0;
    if !row {
        if run.last().is_some_and(|q| q.0.dist(e) > 0.05) {
            push(run, e, 0);
        }
        return;
    }
    let (a, b) = (last_row_start(run), run[n - 1].0);
    let ab = b - a;
    let t = if ab.dot(ab) > 1e-12 { ((e - a).dot(ab) / ab.dot(ab)).clamp(0.0, 1.0) } else { 1.0 };
    let q = a + ab * t;
    if q.dist(b) > 0.05 {
        push_split(run, q, p);
    }
}

/// NOVAstitch (module 0, board B247): where the last row of a cover begins: back from its last point over the stitches
/// that go straight on, as the pieces of a split row do; the row before comes the other way.
fn last_row_start(run: &Run) -> Point {
    let n = run.len();
    let b = run[n - 1].0;
    let mut k = n - 2;
    while k > 0 && run[k - 1].1 == 0 {
        let q = run[k - 1].0;
        let on = (run[k].0 - q).dot(b - run[k].0) > 0.0 && run[k..n - 1].iter().all(|m| crate::geom::seg_dist(m.0, q, b) < 0.02);
        if !on {
            break;
        }
        k -= 1;
    }
    run[k].0
}

/// NOVAstitch (module 0, contract rev 2331 point 1): the user's S and E on a head of a plain satin
/// (not a bisatin, foam, festone or multi-column) are exact: S becomes the first stitch, straight to
/// where the sewing begins (under the column, which covers it), and the column ends at E along its last
/// row (`end_on_last_row`), E the last stitch. Only S or E within `AT_END` of a head's line (rail to
/// rail) is moved to; farther away it stays a hint for the way, as before.
/// NOVAstitch (module 0, k.7): the user's S or E nearer a stitch than this is in its hole, mm (as E in
/// `line_with_ends`): a stitch so short sews nothing.
const SAME_HOLE: f64 = 0.05;

/// NOVAstitch (module 0, board B216, contract rev 2812, human decision-maker): the user's E this near a needle of the
/// last row, mm: the column ends on that needle, not with a stitch too short to sew. Farther away E is exact.
const E_ON_NEEDLE: f64 = 0.3;

/// NOVAstitch (module 0, board B216): the last row ends on a needle within `E_ON_NEEDLE` of the user's E (the nearer of
/// its last two): the column ends there. False: none so near, E is to be sewn.
fn ends_on_needle(run: &mut Run, e: Point, p: &SatinParams) -> bool {
    let n = run.len();
    if n < 2 || run[n - 1].1 != 0 || run[n - 2].1 != 0 {
        return false;
    }
    let (a, b) = (run[n - 2].0, run[n - 1].0);
    if b.dist(e) <= E_ON_NEEDLE && b.dist(e) <= a.dist(e) {
        return true;
    }
    if a.dist(e) <= E_ON_NEEDLE {
        push_split(run, a, p);
        return true;
    }
    false
}

/// NOVAstitch (module 0, board B216): a satin's end at the user's E on a head: on the last row's needle near it
/// (`ends_on_needle`), else at E along the last row (`end_on_last_row`).
fn end_at_e(run: &mut Run, e: Point, p: &SatinParams) {
    // E pushed already as the last stitch: off again, as `end_on_last_row` does
    if run.len() > 2 && run.last().is_some_and(|q| q.0.dist(e) < 1e-9) && run[run.len() - 2].0.dist(e) <= E_ON_NEEDLE {
        run.pop();
    }
    if ends_on_needle(run, e, p) {
        return;
    }
    let n = run.len();
    end_on_last_row(run, e, p);
    // the point of the last row nearest E, added just now, a short stitch from it: E in its place
    let near = if n < run.len() { E_ON_NEEDLE } else { SAME_HOLE };
    match run.last_mut() {
        Some(q) if q.0.dist(e) <= near => q.0 = e,
        _ => push_split(run, e, p),
    }
}

/// NOVAstitch (module 0, contract rev 2331 point 1): S is the run's first stitch, then straight to where the sewing
/// begins, along the head, under the column. S nearer the first stitch than SAME_HOLE is in its hole (k.7).
fn begin_at(run: &mut Run, s: Point) {
    match run.first_mut() {
        Some(q) if q.0.dist(s) <= SAME_HOLE => q.0 = s,
        Some(_) => run.insert(0, (s, flags::TRAVEL)),
        None => {}
    }
}

/// NOVAstitch (module 0, board B98): the last stitch to E, over the last row: in equal parts no longer than the
/// satin's longest stitch, as the rows (it was one stitch as long as the column is wide).
fn push_split(run: &mut Run, e: Point, p: &SatinParams) {
    if let Some(a) = run.last().map(|q| q.0).filter(|_| p.max_stitch_length > 0.0) {
        let n = (a.dist(e) / p.max_stitch_length - 1e-9).ceil().max(1.0) as usize;
        for k in 1..n {
            push(run, a.lerp(e, k as f64 / n as f64), 0);
        }
    }
    push(run, e, 0);
}

/// NOVAstitch (module 0, board B99): the stitch that closes a satin at the user's E goes over the cover, up to its width:
/// split as the rows are (`push_split`). For the ways with S or E in the middle, on a slanted head and for a bisatin,
/// which end with one stitch to E.
pub(crate) fn split_closing(mut runs: Vec<Run>, p: &SatinParams, end: Option<Point>) -> Vec<Run> {
    if let (Some(e), Some(run)) = (end, runs.iter_mut().rev().find(|r| !r.is_empty())) {
        let n = run.len();
        if p.max_stitch_length > 0.0 && n > 1 && run[n - 1].1 == 0 && run[n - 1].0.dist(e) <= SAME_HOLE && run[n - 2].0.dist(run[n - 1].0) > p.max_stitch_length + 1e-9 {
            run.pop();
            push_split(run, e, p);
        }
    }
    runs
}

pub(crate) fn exact_at_heads(runs: &mut [Run], paths: &[SubPath], p: &SatinParams, start: Option<Point>, end: Option<Point>) {
    if p.method != SatinMethod::Satin || p.bisatin || p.foam.is_some() || (p.multi && paths.len() > 1) {
        return;
    }
    let Some(geo) = satin_geometry(paths, p) else { return };
    let heads = (|| {
        let (f0, f1) = geo.sections.first()?;
        let (l0, l1) = geo.sections.last()?;
        Some([(*f0.first()?, *f1.first()?), (*l0.last()?, *l1.last()?)])
    })();
    let Some(heads) = heads else { return };
    let on_head = |q: Point| heads.iter().any(|&(a, b)| crate::geom::seg_dist(q, a, b) <= AT_END);
    if let Some(s) = start.filter(|&s| on_head(s)) {
        if let Some(run) = runs.iter_mut().find(|r| !r.is_empty()) {
            begin_at(run, s);
        }
    }
    if let Some(e) = end.filter(|&e| on_head(e)) {
        if let Some(run) = runs.iter_mut().rev().find(|r| !r.is_empty()) {
            end_at_e(run, e, p);
        }
    }
}

/// NOVAstitch (module 0, board B96): the head the user's S or E is on, by its distance from the heads' lines
/// (rail to rail), not from their middles: on a column shorter than it is wide a corner of one head may be
/// nearer the middle of the other. `Some(true)`: the last head. `None`: on neither (farther than `AT_END`),
/// or as far from both.
pub(crate) fn head_at(geo: &SatinGeometry, q: Point) -> Option<bool> {
    let (f, l) = (geo.sections.first()?, geo.sections.last()?);
    let da = crate::geom::seg_dist(q, *f.0.first()?, *f.1.first()?);
    let db = crate::geom::seg_dist(q, *l.0.last()?, *l.1.last()?);
    (da.min(db) <= AT_END && (da - db).abs() > 1e-6).then_some(db < da)
}

/// NOVAstitch (module 0, contract rev 2261, item 2): is `q` at a head of the column (its start,
/// or its end with `at_end`) and nearer one rail's end than the middle of that head? A point in
/// the middle, away from that head or on a closed column (its two heads in one place): no.
fn on_rail_at_head(geo: &SatinGeometry, q: Point, at_end: bool) -> bool {
    let head = |end: bool| -> Option<(Point, Point)> {
        let (s0, s1) = if end { geo.sections.last()? } else { geo.sections.first()? };
        Some(if end { (*s0.last()?, *s1.last()?) } else { (*s0.first()?, *s1.first()?) })
    };
    let (Some((a0, a1)), Some((b0, b1))) = (head(at_end), head(!at_end)) else { return false };
    let (mid, other) = (a0.lerp(a1, 0.5), b0.lerp(b1, 0.5));
    let width = a0.dist(a1);
    let other_head = head_at(geo, q).map_or(q.dist(mid) >= q.dist(other), |last| last != at_end);
    if mid.dist(other) < 1e-6 || q.dist(mid) > width.max(0.5) || other_head {
        return false;
    }
    q.dist(a0).min(q.dist(a1)) < q.dist(mid)
}

/// The first and the last cover stitch of a column's run (flag 0).
fn cover_ends(run: &Run) -> Option<(Point, Point)> {
    Some((run.iter().find(|q| q.1 == 0)?.0, run.iter().rev().find(|q| q.1 == 0)?.0))
}

/// NOVAstitch (module 0, contract rev 2261, item 2: `swap_rails` automatic and the point B): a
/// whole column whose start `s` (S, or where the thread comes in) or end `e` (E, or where it goes
/// on) is on a rail at its head: nearer a rail's end than the middle of the head, and within a
/// quarter of the cover's row there from its end. The column is sewn both ways (`swap_rails` as it is and turned)
/// and the one kept begins its cover nearest `s` or, without `s` on a rail, ends it nearest `e`;
/// with `e` on a rail the cover ends on its last row where that is nearest (`end_on_last_row`,
/// the point B: back across the row when `s` asked for the other rail). `build` sews the column
/// with the parameters given, from the head `s` is at: the column's start, or its end with
/// `from_end`. `None`: neither on a rail (the column as
/// before, the same stitches), E-stitch, bisatin, several columns or foam, or a cover sewn from
/// the far head back (an odd centre walk).
fn column_on_rails(paths: &[SubPath], p: &SatinParams, from_end: bool, s: Option<Point>, s_cover_first: bool, e: Option<Point>, build: impl Fn(&SatinParams) -> Option<Run>) -> Option<Run> {
    if p.method == SatinMethod::EStitch || p.bisatin || p.foam.is_some() || (p.multi && paths.len() > 1) {
        return None;
    }
    let geo = satin_geometry(paths, p)?;
    let s = s.filter(|&s| on_rail_at_head(&geo, s, from_end));
    let e = e.filter(|&e| on_rail_at_head(&geo, e, !from_end));
    if s.is_none() && e.is_none() {
        return None;
    }
    let turned = SatinParams { swap_rails: !p.swap_rails, ..p.clone() };
    let (one, two) = (build(p)?, build(&turned)?);
    let ((f1, l1), (f2, l2)) = (cover_ends(&one)?, cover_ends(&two)?);
    // on the rail by the cover itself: within a quarter of its first (last) row from one of its
    // ends; the rails without the pull compensation are narrower than the cover, and on a narrow
    // column a point near its middle was taken for one on a rail (b, 02-grand-hotel, #459)
    let on_row = |q: Point, a: Point, b: Point| q.dist(a).min(q.dist(b)) < 0.25 * a.dist(b);
    // part 2 (b): where the thread comes in counts only when the cover is the first thing sewn
    // (an underlay first, the thread is where the underlay ends: rev 2130)
    let cover_first = !s_cover_first || (one.first().is_some_and(|q| q.1 == 0) && two.first().is_some_and(|q| q.1 == 0));
    let s = s.filter(|&s| cover_first && on_row(s, f1, f2));
    let e = e.filter(|&e| on_row(e, l1, l2));
    if s.is_none() && e.is_none() {
        return None;
    }
    // the cover sewn from the far head back: S and E are not where it begins and ends
    let (start, end) = {
        let c = centre(&geo);
        if from_end { (c.last()?.0, c.first()?.0) } else { (c.first()?.0, c.last()?.0) }
    };
    if f1.dist(start) > f1.dist(end) {
        return None;
    }
    let keep_one = match (s, e) {
        (Some(s), _) => f1.dist(s) <= f2.dist(s),
        (None, Some(e)) => l1.dist(e) <= l2.dist(e),
        _ => true,
    };
    let mut run = if keep_one { one } else { two };
    if let Some(e) = e.filter(|&e| !ends_at(&run, e)) {
        end_on_last_row(&mut run, e, p);
    }
    Some(run)
}

/// The run's last stitch is `e` (the cover ends there already).
fn ends_at(run: &Run, e: Point) -> bool {
    run.last().is_some_and(|q| q.0.dist(e) < 1e-9)
}

/// NOVAstitch (module 0, contract rev 2261, item 2): a whole column with the user's S or E on a
/// rail at its head (`column_on_rails`), in the plain way (S/E at a head, not in the middle).
/// `None`: as before.
pub fn satin_on_rails(paths: &[SubPath], p: &SatinParams, fabric: &crate::model::FabricProfile, s: Option<Point>, e: Option<Point>) -> Option<Vec<Run>> {
    let mut run = column_on_rails(paths, p, false, s, false, e, |q| satin_geometry(paths, q).map(|g| column(&g, q, fabric)))?;
    // board B97–B99: S on the first head is the first stitch, before the underlay too (as `exact_at_heads`)
    if let Some(s) = s.filter(|&s| satin_geometry(paths, p).is_some_and(|g| head_at(&g, s) == Some(false))) {
        begin_at(&mut run, s);
    }
    // board B96: E on the last head is the last stitch, on a rail or not (as `exact_at_heads`)
    if let Some(e) = e.filter(|&e| satin_geometry(paths, p).is_some_and(|g| head_at(&g, e) == Some(true))) {
        end_at_e(&mut run, e, p);
    }
    Some(vec![run])
}

/// NOVAstitch (module 0, contract rev 2326, #471): how far inside the column, from the head, the way
/// goes up to the rail where the satin back starts (decided: 0.3–0.4 mm).
const CLIMB_INSET: f64 = 0.35;
/// NOVAstitch (module 0, contract rev 2326, #471): under this distance from the centre to the rail the way
/// goes up as before (along the centre to the head, then to the rail).
const CLIMB_MIN_HALF: f64 = 0.5;

/// One column from X whose cover ends at X (`at_x`) or at Y: the underlay, straight
/// stitches under the column to where the cover starts, then the cover.
fn column_ending(run: &mut Run, geo: &SatinGeometry, p: &SatinParams, fabric: &crate::model::FabricProfile, at_x: bool) -> Option<()> {
    let (extra_pull, density) = (fabric.pull_comp, fabric.density_scale);
    let w = if p.underlay_auto {
        let pairs = plot_points_on_rails(geo, 1.0, 0.0, 0.0);
        pairs.iter().map(|(a, b)| a.dist(*b)).sum::<f64>() / pairs.len().max(1) as f64
    } else {
        0.0
    };
    let which = super::underlay::satin_underlay(w, p, fabric);
    let passes = super::underlay::satin_contour_passes(w, p, fabric);
    underlay(geo, p, which, passes, run, density);
    let mut top = top_layer(geo, p, extra_pull, density);
    if at_x {
        top.reverse();
    }
    let c = centre(geo);
    if let (Some(&(at, _)), Some(&to)) = (run.last(), top.first()) {
        if at.dist(to) > 0.5 {
            let (ti, _) = near_place(&c, to, if at_x { c.len() - 1 } else { 0 });
            // (the underlay ends by a head: on a ring, by the one the cover begins from)
            let (ai, _) = place(geo, &c, at, at_x)?;
            // NOVAstitch (module 0, contract rev 2319 and 2326, #471): on a column wider than CLIMB_MIN_HALF the
            // way leaves the centre CLIMB_INSET before the head and goes up to the rail almost parallel to the
            // head, inside the column, under the first rows of the satin back (before: to the head's middle,
            // then along its line). On a narrower column it goes on as before.
            let up = c[ti].0.dist(to);
            let st = c[ti].1.s;
            let fwd = ai <= ti;
            let turn = if fwd { st - CLIMB_INSET } else { st + CLIMB_INSET };
            let passes_turn = if fwd { c[ai].1.s < turn } else { c[ai].1.s > turn };
            let along: Vec<Point> = if up < CLIMB_MIN_HALF || !passes_turn {
                if fwd { c[ai..=ti].iter().map(|q| q.0).collect() } else { c[ti..=ai].iter().rev().map(|q| q.0).collect() }
            } else {
                let before_turn = |x: &(Point, Along)| if fwd { x.1.s < turn } else { x.1.s > turn };
                let mut v: Vec<Point> = if fwd { c[ai..=ti].iter().filter(|x| before_turn(x)).map(|q| q.0).collect() } else { c[ti..=ai].iter().rev().filter(|x| before_turn(x)).map(|q| q.0).collect() };
                let on_centre = point_along(&c, Along { s: turn, ..c[ti].1 });
                // the same step as from the head's middle to the cover's first stitch, CLIMB_INSET inside
                v.push(on_centre);
                v.push(on_centre + (to - c[ti].0));
                v
            };
            let path: Vec<Point> = std::iter::once(at).chain(along).chain(std::iter::once(to)).collect();
            under_run(run, &path);
        }
    }
    for q in top {
        push(run, q, 0);
    }
    Some(())
}

#[cfg(test)]
mod ends_tests {
    use super::*;
    use crate::geom::pt;
    use crate::model::Fabric;

    /// NOVAstitch (module 0, contract rev 2323/2325): a sparse passage always has at least one row, rail to
    /// rail, also when short (1.42 mm) and also on a column narrower than 1 mm.
    #[test]
    fn a_sparse_passage_always_has_a_row() {
        let f = Fabric::Cotton.profile();
        let p = SatinParams::default();
        let col = |w: f64| vec![SubPath::polyline(&[pt(10.0, 40.0), pt(20.0, 40.0)], false), SubPath::polyline(&[pt(10.0, 40.0 + w), pt(20.0, 40.0 + w)], false)];
        for (w, a, b) in [(0.4, 15.0, 16.42), (0.4, 11.0, 19.0), (0.8, 18.58, 20.0), (4.0, 15.0, 16.42), (4.0, 15.2, 15.8)] {
            let paths = col(w);
            let mid = 40.0 + w / 2.0;
            let run = satin_span(&paths, &p, &f, pt(a, mid), pt(b, mid), crate::model::SpanUnderlay::None, true).unwrap();
            let geo = satin_geometry(&paths, &p).unwrap();
            let inside = SparseInside::of(&geo, pt(a, mid));
            assert!(sparse_rows(&run, &inside) >= SPARSE_MIN_ROWS, "w {w}, {a}→{b}: {run:?}");
            assert!(run.iter().all(|q| q.1 & flags::TRAVEL != 0), "every stitch a travel");
            assert!(run.iter().all(|q| q.0.y >= 40.0 - 1e-6 && q.0.y <= 40.0 + w + 1e-6), "inside the column: {run:?}");
        }
    }

    fn column() -> Vec<SubPath> {
        vec![SubPath::polyline(&[pt(10.0, 40.0), pt(60.0, 40.0)], false), SubPath::polyline(&[pt(10.0, 46.0), pt(60.0, 46.0)], false)]
    }
    fn params() -> SatinParams {
        SatinParams { underlay_auto: false, center_walk: false, contour_underlay: true, zigzag_underlay: true, ..SatinParams::default() }
    }

    #[test]
    fn a_start_at_an_end_or_none_keeps_the_column_as_before() {
        let f = Fabric::Cotton.profile();
        assert!(satin_with_ends(&column(), &params(), &f, None, None).is_none());
        assert!(satin_with_ends(&column(), &params(), &f, Some(pt(10.2, 43.0)), Some(pt(40.0, 43.0))).is_none(), "S at an end: as before");
    }

    #[test]
    fn start_and_end_in_the_middle_begin_at_s_end_at_e_and_cover_the_column() {
        let f = Fabric::Cotton.profile();
        let (s, e) = (pt(25.0, 43.0), pt(45.0, 43.0));
        let run = &satin_with_ends(&column(), &params(), &f, Some(s), Some(e)).unwrap()[0];
        assert!(run[0].0.dist(s) < 1e-6 && run.last().unwrap().0.dist(e) < 1e-6, "first at S, last at E");
        // straight stitches: inside the column; underlay once, after them and before the cover
        let first_top = run.iter().position(|q| q.1 == 0).unwrap();
        let unders: Vec<usize> = (0..run.len()).filter(|&i| run[i].1 & flags::UNDERLAY != 0).collect();
        assert!(!unders.is_empty() && unders.windows(2).all(|w| w[1] == w[0] + 1) && *unders.last().unwrap() < first_top);
        assert!(run.iter().filter(|q| q.1 & flags::TRAVEL != 0).all(|q| q.0.x >= 9.9 && q.0.x <= 60.1 && q.0.y >= 39.9 && q.0.y <= 46.1));
        // the cover reaches both ends
        let xs: Vec<f64> = run.iter().filter(|q| q.1 == 0).map(|q| q.0.x).collect();
        assert!(xs.iter().cloned().fold(f64::INFINITY, f64::min) < 11.0 && xs.iter().cloned().fold(0.0, f64::max) > 59.0);
    }
}

/// NOVAstitch (module 0, contract rev 2261): the head rows of a column are whole (basicissimo: the closing row was
/// 1.1 mm short on both rails, 0.15 × 7.3).
#[cfg(test)]
mod head_row_tests {
    use super::*;
    use crate::geom::pt;

    fn rails(len: f64, w: f64) -> Vec<SubPath> {
        vec![SubPath::polyline(&[pt(0.0, 0.0), pt(len, 0.0)], false), SubPath::polyline(&[pt(0.0, w), pt(len, w)], false)]
    }
    fn params() -> SatinParams {
        SatinParams { center_walk: false, contour_underlay: false, zigzag_underlay: false, underlay_auto: false, pull_comp: 0.0, spacing: 0.4, short_stitch_inset: 0.15, max_stitch_length: 0.0, ..Default::default() }
    }
    fn top(paths: &[SubPath], p: &SatinParams) -> Vec<Point> {
        satin(paths, p, 0.0, 1.0).into_iter().flatten().filter(|x| x.1 & flags::UNDERLAY == 0).map(|x| x.0).collect()
    }

    #[test]
    fn the_closing_row_is_not_shortened() {
        let (w, p) = (7.3, params());
        // a length whose closing row falls close to the row before, on an odd row (the one Ink/Stitch shortens)
        let len = (0..200)
            .map(|k| 49.5 + k as f64 * 0.005)
            .find(|&len| {
                let geo = satin_geometry(&rails(len, w), &p).unwrap();
                let pairs = plot_pairs(&geo, p.spacing, Offsets::even(0.0, 0.0), None);
                let n = pairs.len();
                n % 2 == 0 && pairs[n - 1].0.dist(pairs[n - 2].0) < p.short_stitch_distance
            })
            .expect("a length with a close closing row on an odd row");
        let v = top(&rails(len, w), &p);
        let (a, b) = (v[v.len() - 2], v[v.len() - 1]);
        assert!((a.x - len).abs() < 1e-6 && (b.x - len).abs() < 1e-6, "the last row at the head ({len}): {a:?} {b:?}");
        assert!((a.y - b.y).abs() > w - 1e-6, "the last row whole across the column: {a:?} → {b:?}");
        // the first row too
        assert!((v[0].y - v[1].y).abs() > w - 1e-6, "the first row whole: {:?} → {:?}", v[0], v[1]);
        // inside the column the short rows are still shortened: ink_parity_tests (the tight arc) is unchanged
    }
}

/// NOVAstitch (module 0, contract rev 2261, item 2): S or E on a rail at a head chooses the rail
/// the cover begins and ends on (`swap_rails` automatic) and the point B; in the middle or absent,
/// nothing changes.
#[cfg(test)]
mod rail_tests {
    use super::*;
    use crate::geom::pt;

    const W: f64 = 7.3;
    const LEN: f64 = 50.0;
    fn rails() -> Vec<SubPath> {
        vec![SubPath::polyline(&[pt(0.0, 0.0), pt(LEN, 0.0)], false), SubPath::polyline(&[pt(0.0, W), pt(LEN, W)], false)]
    }
    fn params() -> SatinParams {
        SatinParams { center_walk: false, contour_underlay: false, zigzag_underlay: false, underlay_auto: false, pull_comp: 0.0, spacing: 0.4, max_stitch_length: 0.0, ..Default::default() }
    }
    fn fabric() -> crate::model::FabricProfile {
        crate::model::FabricProfile { pull_comp: 0.0, density_scale: 1.0, ..crate::model::Fabric::Cotton.profile() }
    }
    fn on_rails(s: Option<Point>, e: Option<Point>) -> Option<Run> {
        satin_on_rails(&rails(), &params(), &fabric(), s, e).map(|mut v| v.remove(0))
    }
    fn cover(run: &Run) -> Vec<Point> {
        run.iter().filter(|q| q.1 == 0).map(|q| q.0).collect()
    }
    fn near(a: Point, b: Point) -> bool {
        a.dist(b) < 0.3
    }

    #[test]
    fn in_the_middle_or_absent_nothing_changes() {
        assert!(on_rails(None, None).is_none());
        assert!(on_rails(Some(pt(0.0, W / 2.0)), Some(pt(LEN, W / 2.0))).is_none(), "S and E in the middle of the heads");
        assert!(on_rails(Some(pt(0.0, W * 0.4)), None).is_none(), "S nearer the middle than a rail");
        assert!(on_rails(Some(pt(LEN, 0.0)), None).is_none(), "S at the other head: not this rule");
        let e = SatinParams { method: SatinMethod::EStitch, ..params() };
        assert!(satin_on_rails(&rails(), &e, &fabric(), Some(pt(0.0, W)), None).is_none(), "E-stitch as before");
    }

    #[test]
    fn s_on_a_rail_begins_the_cover_there() {
        // as before the cover begins on the first rail and ends on the second
        let plain = cover(&satin_on(&rails(), &params(), &fabric())[0]);
        assert!(near(plain[0], pt(0.0, 0.0)) && near(*plain.last().unwrap(), pt(LEN, W)), "{:?} … {:?}", plain[0], plain.last());
        let v = cover(&on_rails(Some(pt(0.0, W)), None).unwrap());
        assert!(near(v[0], pt(0.0, W)), "S on the second rail: the cover begins there, {:?}", v[0]);
        assert_eq!(v.len(), plain.len(), "the same rows, turned");
    }

    #[test]
    fn e_on_a_rail_ends_the_cover_there_without_crossing_back() {
        let v = cover(&on_rails(None, Some(pt(LEN, 0.0))).unwrap());
        let n = v.len();
        assert!(near(v[n - 1], pt(LEN, 0.0)), "E on the first rail: the cover ends there, {:?}", v[n - 1]);
        assert!(v[n - 3].x < v[n - 1].x - 0.1, "the last row is a row, not a way back across: {:?} {:?} {:?}", v[n - 3], v[n - 2], v[n - 1]);
    }

    #[test]
    fn s_and_e_asking_for_the_same_rail_the_point_b() {
        let plain = cover(&satin_on(&rails(), &params(), &fabric())[0]);
        let v = cover(&on_rails(Some(pt(0.0, 0.0)), Some(pt(LEN, 0.0))).unwrap());
        let n = v.len();
        assert!(near(v[0], pt(0.0, 0.0)), "S wins the rail: {:?}", v[0]);
        assert!(near(v[n - 1], pt(LEN, 0.0)) && near(v[n - 2], pt(LEN, W)), "then back across the last row to E: {:?} {:?}", v[n - 2], v[n - 1]);
        assert_eq!(n, plain.len() + 1, "one stitch more, the point B");
    }

    #[test]
    fn s_and_e_on_opposite_rails_no_stitch_more() {
        let plain = cover(&satin_on(&rails(), &params(), &fabric())[0]);
        let v = cover(&on_rails(Some(pt(0.0, W)), Some(pt(LEN, 0.0))).unwrap());
        assert!(near(v[0], pt(0.0, W)) && near(*v.last().unwrap(), pt(LEN, 0.0)), "{:?} … {:?}", v[0], v.last());
        assert_eq!(v.len(), plain.len());
    }

    // part 2 (b): a visit begins on the rail the thread comes from
    #[test]
    fn a_visit_begins_on_the_entrys_rail() {
        use crate::model::SpanUnderlay;
        let (from, to) = (pt(10.0, W / 2.0), pt(30.0, W / 2.0));
        let plain = satin_span(&rails(), &params(), &fabric(), from, to, SpanUnderlay::None, false).unwrap();
        let f = plain[0].0;
        assert_eq!(plain[0].1, 0, "no underlay: the cover first");
        // the entry on the other end of that row: the visit begins there, the same rows
        let other = pt(f.x, W - f.y);
        let v = satin_span_entered(&rails(), &params(), &fabric(), from, to, SpanUnderlay::None, other, None, Reach::default()).unwrap();
        assert!(near(v[0].0, other), "{:?} for {other:?}", v[0].0);
        assert_eq!(cover(&v).len(), cover(&plain).len());
        // on its own rail, in the middle or away: as before
        assert!(satin_span_entered(&rails(), &params(), &fabric(), from, to, SpanUnderlay::None, f, None, Reach::default()).is_none_or(|v| v == plain));
        assert!(satin_span_entered(&rails(), &params(), &fabric(), from, to, SpanUnderlay::None, pt(f.x, W / 2.0), None, Reach::default()).is_none());
        // the column's underlay first (rev 2130): the thread is where it ends, the entry does not count
        let under = SatinParams { center_walk: true, ..params() };
        assert!(satin_span_entered(&rails(), &under, &fabric(), from, to, SpanUnderlay::Column, other, None, Reach::default()).is_none());
    }

    #[test]
    fn a_visit_turned_for_its_entry_does_not_end_farther_from_its_exit() {
        use crate::model::SpanUnderlay;
        let (from, to) = (pt(10.0, W / 2.0), pt(30.0, W / 2.0));
        let plain = satin_span(&rails(), &params(), &fabric(), from, to, SpanUnderlay::None, false).unwrap();
        let f = plain[0].0;
        let other = pt(f.x, W - f.y);
        let turned = satin_span_entered(&rails(), &params(), &fabric(), from, to, SpanUnderlay::None, other, None, Reach::default()).unwrap();
        let (l1, l2) = (*cover(&plain).last().unwrap(), *cover(&turned).last().unwrap());
        assert!(l1.dist(l2) > 0.5, "the two ends on the two rails: {l1:?} {l2:?}");
        // the exit by the unturned end (the seam with the next visit): as before
        assert!(satin_span_entered(&rails(), &params(), &fabric(), from, to, SpanUnderlay::None, other, Some(l1), Reach::default()).is_none());
        // the exit by the turned end: turned
        let v = satin_span_entered(&rails(), &params(), &fabric(), from, to, SpanUnderlay::None, other, Some(l2), Reach::default()).unwrap();
        assert!(near(v[0].0, other), "{:?}", v[0].0);
    }

    #[test]
    fn a_joined_column_begins_on_the_entrys_rail_without_underlay() {
        // the entry on the second rail at the start (0.1 mm in: `push` would merge it with the first
        // stitch), no exit: the cover begins there
        let run = satin_linked(&rails(), &params(), &fabric(), Some(pt(0.0, W - 0.1)), None, None).unwrap().remove(0);
        assert!(near(cover(&run)[0], pt(0.0, W)), "{:?}", cover(&run)[0]);
        // and the exit on the same rail as the entry: the point B
        let run = satin_linked(&rails(), &params(), &fabric(), Some(pt(0.0, W - 0.1)), Some(pt(LEN, W)), None).unwrap().remove(0);
        let v = cover(&run);
        let n = v.len();
        assert!(near(v[0], pt(0.0, W)) && near(v[n - 1], pt(LEN, W)) && near(v[n - 2], pt(LEN, 0.0)), "{:?} … {:?} {:?}", v[0], v[n - 2], v[n - 1]);
        // with an underlay first the entry does not count: as before
        let under = SatinParams { center_walk: true, ..params() };
        let run = satin_linked(&rails(), &under, &fabric(), Some(pt(0.0, W - 0.1)), None, None).unwrap().remove(0);
        let plain = satin_linked(&rails(), &under, &fabric(), Some(pt(0.0, W / 2.0)), None, None).unwrap().remove(0);
        assert_eq!(cover(&run), cover(&plain));
    }

    #[test]
    fn a_joined_column_ends_on_the_exits_rail() {
        let run = satin_linked(&rails(), &params(), &fabric(), Some(pt(0.0, W / 2.0)), Some(pt(LEN, 0.0)), None).unwrap().remove(0);
        let v = cover(&run);
        let n = v.len();
        assert!(near(v[n - 1], pt(LEN, 0.0)), "{:?}", v[n - 1]);
        assert!(v[n - 3].x < v[n - 1].x - 0.1, "no way back across the last row: {:?} {:?} {:?}", v[n - 3], v[n - 2], v[n - 1]);
        // the exit in the middle of the head: as before
        let mid = satin_linked(&rails(), &params(), &fabric(), Some(pt(0.0, W / 2.0)), Some(pt(LEN, W / 2.0)), None).unwrap().remove(0);
        let m = cover(&mid);
        assert!(near(m[0], pt(0.0, 0.0)), "{:?}", m[0]);
    }
}
