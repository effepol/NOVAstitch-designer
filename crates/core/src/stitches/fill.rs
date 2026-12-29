//! Fill stitches.
//!
//! * **Tatami** — follows Ink/Stitch's fill (`lib/stitches/fill.py`,
//!   `tatami_fill.py`, GPL-3.0-or-later): the region is intersected with a
//!   grating of parallel rows, rows are stitched with staggered needle
//!   positions (`adjust_stagger`), and the rows are sewn along Ink/Stitch's
//!   stitch path (`auto_fill.py`, see [`super::travel::find_stitch_path`]):
//!   travel goes *under* rows sewn later or along the outline, so a
//!   connected shape needs no jump. A shape of several islands is sewn
//!   island by island, underlay then top (`FillStitch.to_stitch_groups`).
//! * **Contour** / **Spiral** — Ink/Stitch's contour fill (`contour_fill.py`):
//!   a tree of inset rings sewn inner to outer, or as a single or double spiral.
//! * **Radial** (new) — sunburst rays from a centre with bit-reversed ray
//!   start radii so density stays constant from the centre to the edge.
//! * **Hilbert** (new) — space-filling-curve texture clipped to the shape.
//! * **Stipple** (new) — Poisson-disk points joined by a nearest-neighbour +
//!   2-opt tour (TSP art), constrained to the inside of the shape.

use std::f64::consts::TAU;

use crate::geom::*;
use crate::model::{FillMethod, FillParams, GradientParams, SubPath};
use crate::plan::flags;

use super::gradient::LayerMask;
use super::running::running_stitch;
use super::Run;

// NOVAstitch (module n): the varieties, shared with the satin.
#[path = "variety.rs"]
pub(crate) mod variety;

/// Closed, flattened rings of an object (open sub-paths are closed implicitly).
pub fn fill_rings(paths: &[SubPath]) -> Vec<Ring> {
    let mut out = Vec::new();
    for sp in paths {
        let mut pts = sp.flatten(0.05);
        dedup(&mut pts, 1e-6);
        if pts.len() > 2 && pts[0].dist(*pts.last().unwrap()) < 1e-6 {
            pts.pop();
        }
        if pts.len() >= 3 && signed_area(&pts).abs() > 1e-4 {
            out.push(pts);
        }
    }
    out
}

fn offset_resolution(rings: &[Ring]) -> f64 {
    let b = rings_bounds(rings);
    (b.width().max(b.height()) / 1200.0).clamp(0.03, 0.25)
}

fn push(run: &mut Run, p: Point, f: u8) {
    if let Some(&(last, _)) = run.last() {
        if last.dist(p) < 1e-6 {
            return;
        }
    }
    run.push((p, f));
}

/// Route from `a` to `b` without leaving the region: straight if possible,
/// otherwise along the nearest boundary ring. Returns None if impossible.
pub fn travel_path(rings: &[Ring], a: Point, b: Point) -> Option<Vec<Point>> {
    if a.dist(b) < 1e-6 {
        return Some(vec![a, b]);
    }
    if segment_inside(rings, a, b) {
        return Some(vec![a, b]);
    }
    let (ra, da) = nearest_ring(rings, a)?;
    let (rb, db) = nearest_ring(rings, b)?;
    if ra == rb && da < 0.5 && db < 0.5 {
        return Some(ring_path(&rings[ra], a, b));
    }
    // try: walk to ring of b straight, then along it
    if db < 0.5 {
        let ring = &rings[rb];
        // nearest vertex of ring b that a can see
        let mut best: Option<(f64, Point)> = None;
        for p in ring.iter() {
            let d = a.dist(*p);
            if best.map_or(true, |(bd, _)| d < bd) && segment_inside(rings, a, a.lerp(*p, 0.98)) {
                best = Some((d, *p));
            }
        }
        if let Some((_, p)) = best {
            let mut path = vec![a];
            path.extend(ring_path(ring, p, b));
            return Some(path);
        }
    }
    None
}

// ---------------------------------------------------------------------------
// Tatami
// ---------------------------------------------------------------------------

#[derive(Clone)]
struct Section {
    /// (y, x0, x1, row_number) in rotated space
    rows: Vec<(f64, f64, f64, i64)>,
}

struct Grating {
    sections: Vec<Section>,
}

/// Rows of the fill. With an end spacing the row spacing changes from
/// `spacing` to `end_spacing` across the shape: linearly in spacing
/// (Ink/Stitch), or linearly in density when `density_gradient` is set.
/// A density ramp in the rotated frame: its start and end row positions.
#[derive(Clone, Copy)]
pub struct RampFrame<'a> {
    pub ramp: &'a crate::model::DensityRamp,
    /// Spacing scale (fabric density).
    pub k: f64,
    y0: f64,
    y1: f64,
}

impl<'a> RampFrame<'a> {
    pub(crate) fn new(ramp: &'a crate::model::DensityRamp, k: f64, a: f64) -> RampFrame<'a> {
        let y0 = crate::geom::pt(ramp.from[0], ramp.from[1]).rotate(a).y;
        let y1 = crate::geom::pt(ramp.to[0], ramp.to[1]).rotate(a).y;
        RampFrame { ramp, k, y0, y1 }
    }
    pub(crate) fn spacing(&self, y: f64) -> f64 {
        let span = self.y1 - self.y0;
        let t = if span.abs() < 1e-6 { 0.0 } else { (y - self.y0) / span };
        self.ramp.spacing_at(t, self.k)
    }
}

#[cfg(test)]
fn build_grating(rr: &[Ring], spacing: f64, end_spacing: f64, density_gradient: bool, pull: f64) -> Grating {
    build_grating_ramp(rr, spacing, end_spacing, density_gradient, pull, None)
}

fn build_grating_ramp(rr: &[Ring], spacing: f64, end_spacing: f64, density_gradient: bool, pull: f64, ramp: Option<RampFrame>) -> Grating {
    let b = rings_bounds(rr);
    let spacing = spacing.max(0.05);
    let mut sections: Vec<Section> = Vec::new();
    // previous row spans with their section index
    let mut prev: Vec<(f64, f64, usize)> = Vec::new();
    let mut y = (b.min_y / spacing).floor() * spacing + spacing * 0.5;
    let h = b.height().max(1e-9);
    let mut guard = 0usize;
    // NOVAstitch (module 0, board B96): the rows are counted. They lie halfway between two multiples of the row distance:
    // rounded, a floating point error chose the number, and the stagger repeated or skipped a step now and then (and
    // always across 0); with a density ramp the number was the distance from 0
    let mut row_num = (b.min_y / spacing).floor() as i64;
    while y < b.max_y && guard < 200_000 {
        guard += 1;
        row_num += 1;
        let pct = PULL_PCT.with(|c| c.get());
        // NOVAstitch (module 0, board B184, rev 2690): which rows follow one another is told by the drawn rows. Lengthened
        // by the pull compensation, the two sides of a notch met and split the fill into parts, with a trim at each
        let drawn = scanline(rr, y);
        let long: Vec<(f64, f64)> = drawn.iter().map(|&(a, c)| (a - pull - pct * (c - a), c + pull + pct * (c - a))).collect();
        let spans = if pull + pct > 0.0 { &drawn } else { &long };
        let mut cur: Vec<(f64, f64, usize)> = Vec::with_capacity(spans.len());
        for (&(x0, x1), &(l0, l1)) in spans.iter().zip(&long) {
            let overl: Vec<usize> = prev.iter().enumerate().filter(|(_, p)| p.0 < x1 && x0 < p.1).map(|(i, _)| i).collect();
            let mut target = None;
            if overl.len() == 1 {
                let p = prev[overl[0]];
                let back = spans.iter().filter(|(a, c)| p.0 < *c && *a < p.1).count();
                if back == 1 {
                    target = Some(p.2);
                }
            }
            let idx = match target {
                Some(i) => i,
                None => {
                    sections.push(Section { rows: vec![] });
                    sections.len() - 1
                }
            };
            sections[idx].rows.push((y, l0, l1, row_num));
            cur.push((x0, x1, idx));
        }
        prev = cur;
        let t = ((y - b.min_y) / h).clamp(0.0, 1.0);
        y += if let Some(r) = ramp {
            r.spacing(y)
        } else if end_spacing <= 0.0 {
            spacing
        } else if density_gradient {
            let (d0, d1) = (1.0 / spacing, 1.0 / end_spacing.max(0.05));
            1.0 / (d0 + (d1 - d0) * t)
        } else {
            spacing + (end_spacing - spacing) * t
        };
    }
    Grating { sections }
}

/// NOVAstitch (module 0, board B184, rev 2690): the drawn ends of a row that the pull compensation has lengthened
/// (`build_grating_ramp`). Travel is looked for between these: they lie on the outline the travel network is made on,
/// while the lengthened ends lie outside it, where no way began, and the thread was cut. A row not lengthened: its ends.
fn drawn_row(x0: f64, x1: f64, pull: f64) -> (f64, f64) {
    let pct = PULL_PCT.with(|c| c.get());
    if pull <= 0.0 && pct <= 0.0 {
        return (x0, x1);
    }
    let len = ((x1 - x0 - 2.0 * pull) / (1.0 + 2.0 * pct)).max(0.0);
    let ext = pull + pct * len;
    if ext > 0.0 { (x0 + ext, x1 - ext) } else { (x0, x1) }
}

/// A carved pattern in the rotated frame (pattern, size, centre).
#[derive(Clone, Copy)]
pub(crate) struct Carve {
    pub pattern: crate::model::CarvePattern,
    pub size: f64,
    pub centre: Point,
}

thread_local! {
    /// NOVAstitch («b parte 3»): the start and end the user set, for the cross stitch (set around one fill).
    static USER_ENDS: std::cell::Cell<Option<(Point, Option<Point>)>> = const { std::cell::Cell::new(None) };
    /// The carving of the tatami being sewn (set around one fill).
    static CARVE: std::cell::Cell<Option<Carve>> = const { std::cell::Cell::new(None) };
    /// The tatami being sewn starts in the middle (set around one fill).
    static CENTER_OUT: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
    /// The tatami being sewn goes one way, from top to bottom (set around one fill).
    static ONE_WAY: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
    /// The tatami being sewn leaves out the last stitch of every row.
    static SKIP_LAST: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
    /// Pull compensation of the tatami being sewn as a share of each row's length.
    static PULL_PCT: std::cell::Cell<f64> = const { std::cell::Cell::new(0.0) };
    /// The tatami being sewn travels along the outline only (no underpath).
    static NO_UNDERPATH: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
    /// Extra rows sewn into the gap at the end of each section before
    /// travelling on (Ink/Stitch `gap_fill_rows`, an even number).
    static GAP_ROWS: std::cell::Cell<u32> = const { std::cell::Cell::new(0) };
    /// NOVAstitch (rule 1922, rev 1952): the end of the part being sewn is the object's E (not the
    /// step to the next island): a one-way tatami is sewn by sections, as Ink/Stitch's path, so E is
    /// reached under rows not yet sewn.
    static OBJECT_END: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
    /// NOVAstitch (module n): the variety of the tatami being sewn (its top rows only).
    static VARIETY: std::cell::RefCell<Option<variety::Variety>> = const { std::cell::RefCell::new(None) };
}

/// Alternate rows: the colour of every row (by row number). Each row takes
/// its mean colour mix (sampled along all its pieces); an error diffusion
/// down the rows then gives every row one colour, so through a transition
/// the colours alternate rows, the runs of one colour getting shorter towards
/// the other — Ink/Stitch's linear gradient fill (`_get_color_lines`), for any
/// gradient. `a`: the row frame's rotation.
fn row_colours(g: &GradientParams, grating: &Grating, a: f64) -> std::collections::HashMap<i64, u8> {
    let n = g.stops.len().max(1);
    let mut mix: std::collections::BTreeMap<i64, Vec<f64>> = Default::default();
    for sec in &grating.sections {
        for &(y, x0, x1, rn) in &sec.rows {
            let k = ((x1 - x0) / 1.0).ceil().max(1.0) as usize;
            let acc = mix.entry(rn).or_insert_with(|| vec![0.0; n]);
            for i in 0..k {
                let x = x0 + (x1 - x0) * ((i as f64 + 0.5) / k as f64);
                for (j, w) in super::gradient::weights_at(g, pt(x, y).rotate(-a)).iter().take(n).enumerate() {
                    acc[j] += w;
                }
            }
        }
    }
    let mut err = vec![0.0; n];
    let mut out = std::collections::HashMap::new();
    for (rn, acc) in mix {
        let sum: f64 = acc.iter().sum::<f64>().max(1e-12);
        let v: Vec<f64> = (0..n).map(|j| acc[j] / sum + err[j]).collect();
        let best = (0..n).max_by(|x, y| v[*x].partial_cmp(&v[*y]).unwrap()).unwrap_or(0);
        for j in 0..n {
            err[j] = v[j] - if j == best { 1.0 } else { 0.0 };
        }
        out.insert(rn, best as u8);
    }
    out
}

/// [`stitch_row`] for other fills (tartan): grid-aligned needle points along a row.
#[allow(clippy::too_many_arguments)]
pub(crate) fn stitch_row_pub(out: &mut Run, y: f64, x0: f64, x1: f64, row_num: i64, max_len: f64, staggers: u32, ltr: bool, f: u8) {
    stitch_row(out, y, x0, x1, row_num, max_len, staggers, ltr, f)
}

/// Fill stitch length as used: Ink/Stitch's floor of 0.1 mm
/// (`max(max_stitch_length_mm, 0.1 mm)`); a NaN or infinite length, which
/// would never reach a row's end, falls back to the default 3 mm.
pub(crate) fn fill_stitch_len(max_len: f64) -> f64 {
    if max_len.is_finite() { max_len.max(0.1) } else { 3.0 }
}

/// Stitch positions along one row (Ink/Stitch `stitch_row` with `adjust_stagger`).
fn stitch_row(out: &mut Run, y: f64, x0: f64, x1: f64, row_num: i64, max_len: f64, staggers: u32, ltr: bool, f: u8) {
    let max_len = fill_stitch_len(max_len);
    if let Some(c) = CARVE.with(|c| c.get()) {
        // carved: the needle points on the pattern's lines
        let (beg, end) = if ltr { (x0, x1) } else { (x1, x0) };
        push(out, pt(beg, y), f);
        let phase = (row_num as f64 / staggers.max(1) as f64).rem_euclid(1.0) * max_len;
        let mut xs = super::decor::carve_row(c.pattern, c.size, c.centre, y, x0, x1, max_len, phase);
        if !ltr {
            xs.reverse();
        }
        for x in xs {
            push(out, pt(x, y), f);
        }
        push(out, pt(end, y), f);
        return;
    }
    let (beg, end) = if ltr { (x0, x1) } else { (x1, x0) };
    push(out, pt(beg, y), f);
    // NOVAstitch (module n): the variety's lengths and shifts instead of Filum's
    if let Some(mut xs) = VARIETY.with(|v| v.borrow().as_ref().map(|v| v.points(row_num, x0, x1, 0.25_f64.min(v.longest() * 0.3)))) {
        if !ltr {
            xs.reverse();
        }
        for x in xs {
            push(out, pt(x, y), f);
        }
        if !SKIP_LAST.with(|c| c.get()) {
            push(out, pt(end, y), f);
        }
        return;
    }
    if let Some((jitter, seed)) = super::running::line_random() {
        // random phase and lengths (Ink/Stitch split_segment_random_phase):
        // no grid, so no stagger pattern and no moiré
        let dist = (end - beg).abs();
        let dir = if ltr { 1.0 } else { -1.0 };
        let min_gap = 0.25_f64.min(max_len * 0.3);
        let stream = (row_num as u64).wrapping_mul(0x9E37_79B9) ^ ((x0 * 64.0).round() as i64 as u64);
        let mut rng = crate::prng::Stream::new(seed, stream);
        let mut d = min_gap + (max_len - min_gap) * rng.next();
        while d < dist - 0.05 {
            push(out, pt(beg + dir * d, y), f);
            d += max_len * (1.0 + jitter * (rng.next() - 0.5) * 2.0).max(0.1);
        }
        if !SKIP_LAST.with(|c| c.get()) {
            push(out, pt(end, y), f);
        }
        return;
    }
    let staggers = staggers.max(1) as f64;
    let phase = (row_num as f64 / staggers).rem_euclid(1.0) * max_len;
    // grid positions x = phase + k*max_len
    let min_gap = 0.25_f64.min(max_len * 0.3);
    if ltr {
        let mut x = ((beg - phase) / max_len).floor() * max_len + phase;
        while x <= beg + min_gap {
            x += max_len;
        }
        while x < end - min_gap {
            push(out, pt(x, y), f);
            x += max_len;
        }
    } else {
        let mut x = ((beg - phase) / max_len).ceil() * max_len + phase;
        while x >= beg - min_gap {
            x -= max_len;
        }
        while x > end + min_gap {
            push(out, pt(x, y), f);
            x -= max_len;
        }
    }
    if !SKIP_LAST.with(|c| c.get()) {
        push(out, pt(end, y), f);
    }
}

fn section_entries(s: &Section) -> [(Point, bool, bool); 4] {
    // (entry point, start_at_top, first row left-to-right)
    let f = s.rows.first().unwrap();
    let l = s.rows.last().unwrap();
    [
        (pt(f.1, f.0), true, true),
        (pt(f.2, f.0), true, false),
        (pt(l.1, l.0), false, true),
        (pt(l.2, l.0), false, false),
    ]
}

/// Where a section is left when it is entered through entry `k` of `section_entries`.
fn section_exit(s: &Section, k: usize) -> Point {
    let (_, top, ltr0) = section_entries(s)[k];
    let row = if top { s.rows.last().unwrap() } else { s.rows.first().unwrap() };
    // rows alternate direction; the last row runs like the first when the count is odd
    let last_ltr = if s.rows.len() % 2 == 1 { ltr0 } else { !ltr0 };
    pt(if last_ltr { row.2 } else { row.1 }, row.0)
}

#[allow(clippy::too_many_arguments)]
pub fn tatami(
    rings: &[Ring],
    angle_deg: f64,
    spacing: f64,
    end_spacing: f64,
    density_gradient: bool,
    max_len: f64,
    staggers: u32,
    pull: f64,
    travel_len: f64,
    start: Option<Point>,
    end: Option<Point>,
    gradient: Option<&GradientParams>,
    f: u8,
) -> Vec<Run> {
    tatami_ramp(rings, angle_deg, spacing, end_spacing, density_gradient, max_len, staggers, pull, travel_len, start, end, gradient, None, f)
}

/// Tatami with an optional density ramp along a vector.
#[allow(clippy::too_many_arguments)]
pub fn tatami_ramp(
    rings: &[Ring],
    angle_deg: f64,
    spacing: f64,
    end_spacing: f64,
    density_gradient: bool,
    max_len: f64,
    staggers: u32,
    pull: f64,
    travel_len: f64,
    start: Option<Point>,
    end: Option<Point>,
    gradient: Option<&GradientParams>,
    ramp: Option<(&crate::model::DensityRamp, f64)>,
    f: u8,
) -> Vec<Run> {
    crate::prof!("tatami (rows + travel)");
    if rings.is_empty() {
        return vec![];
    }
    let a = angle_deg.to_radians();
    let rr = rotate_rings(rings, a);
    let frame = ramp.map(|(r, k)| RampFrame::new(r, k, a));
    let mut grating = build_grating_ramp(&rr, spacing, end_spacing, density_gradient, pull, frame);
    // sewn from the middle: every section split at the middle row into two
    // halves, each sewn from the middle outwards; the fill starts there
    let mut middle: Option<Point> = None;
    if CENTER_OUT.with(|c| c.get()) {
        let ys: Vec<f64> = grating.sections.iter().flat_map(|s| s.rows.iter().map(|r| r.0)).collect();
        if let (Some(lo), Some(hi)) = (ys.iter().copied().reduce(f64::min), ys.iter().copied().reduce(f64::max)) {
            let ymid = (lo + hi) / 2.0;
            let mut secs = Vec::new();
            for sec in std::mem::take(&mut grating.sections) {
                let (up, down): (Vec<_>, Vec<_>) = sec.rows.into_iter().partition(|r| r.0 < ymid);
                if !up.is_empty() {
                    secs.push(Section { rows: up.into_iter().rev().collect() });
                }
                if !down.is_empty() {
                    secs.push(Section { rows: down });
                }
            }
            // the start: the widest row at the middle
            middle = secs
                .iter()
                .filter_map(|s| s.rows.first())
                .filter(|r| (r.0 - ymid).abs() <= spacing * 1.5)
                .max_by(|a, b| (a.2 - a.1).partial_cmp(&(b.2 - b.1)).unwrap())
                .map(|r| pt(drawn_row(r.1, r.2, pull).0, r.0));
            grating.sections = secs;
        }
    }
    // gradient layer: only the cells of the row grid given to this colour,
    // or (alternate rows) only its rows
    let rows_mix = gradient.filter(|g| g.mix == crate::model::GradientMix::Rows);
    let mask = gradient.filter(|g| g.mix != crate::model::GradientMix::Rows).map(|g| LayerMask::new(g, &rr, a, spacing));
    let own_rows = rows_mix.map(|g| row_colours(g, &grating, a));
    let owns_row = |rn: i64| own_rows.as_ref().is_none_or(|m| m.get(&rn).copied() == Some(rows_mix.map_or(0, |g| g.layer.min(255) as u8)));
    let max_len = fill_stitch_len(max_len);
    let no_underpath = rows_mix.is_some() || NO_UNDERPATH.with(|c| c.get());
    // one way: every section from its top row down, the sections from the
    // top of the design down (`down`: rows in the order of the row frame)
    // NOVAstitch (rule 1922, rev 1952): with the object's E, Ink/Stitch's path (the road from S to E is
    // laid along the outline first, under rows not yet sewn); without one, as Filum
    let to_object_end = end.is_some() && OBJECT_END.with(|c| c.get());
    let one_way = ONE_WAY.with(|c| c.get()) && mask.is_none() && rows_mix.is_none() && middle.is_none() && !to_object_end;
    if mask.is_none() && rows_mix.is_none() && middle.is_none() && !one_way {
        // Ink/Stitch's stitch path through all rows
        // pull compensation: rows end on the outline grown by it (Ink/Stitch
        // grows the shape itself, `adjust_shape_for_pull_compensation`)
        let grown = if pull > 1e-6 { offset_rings(&rr, pull, 0.0) } else { Vec::new() };
        let shape = if grown.is_empty() { &rr } else { &grown };
        let mut runs = tatami_path(shape, &grating, spacing, max_len, staggers, pull, travel_len, start.map(|p| p.rotate(a)), end.map(|p| p.rotate(a)), frame, no_underpath, f);
        for r in runs.iter_mut() {
            for (p, _) in r.iter_mut() {
                *p = p.rotate(-a);
            }
        }
        return runs;
    }
    // NOVAstitch (module 0, board B184, rev 2690): the order of the parts and the travel between them are chosen on the
    // drawn rows, so they are the same with every pull compensation, which lengthens the rows and no more
    let drawn: Vec<Section> = grating.sections.iter().map(|s| Section { rows: s.rows.iter().map(|&(y, x0, x1, rn)| { let (d0, d1) = drawn_row(x0, x1, pull); (y, d0, d1, rn) }).collect() }).collect();
    let mut remaining: Vec<usize> = (0..grating.sections.len()).filter(|i| !grating.sections[*i].rows.is_empty()).collect();
    // the frame's rows run down the screen (vertical rows: left to right);
    // an end point nearer the top turns it round, so it ends there
    let mut down = if a.cos().abs() > 1e-6 { a.cos() > 0.0 } else { a.sin() > 0.0 };
    if let (true, Some(e)) = (one_way, end.map(|p| p.rotate(a))) {
        let ys = remaining.iter().flat_map(|&i| grating.sections[i].rows.iter().map(|r| r.0));
        let (lo, hi) = ys.fold((f64::INFINITY, f64::NEG_INFINITY), |(l, h), y| (l.min(y), h.max(y)));
        let (first, last) = if down { (lo, hi) } else { (hi, lo) };
        if (e.y - first).abs() < (e.y - last).abs() {
            down = !down;
        }
    }
    // one way: a section is sewn once the sections right above it are (the
    // rows go on down from them); of those ready, the nearest
    let above: Vec<Vec<usize>> = if one_way {
        let n = grating.sections.len();
        let first = |i: usize| -> Option<(f64, f64, f64, i64)> { let r = &drawn[i].rows; if down { r.first().copied() } else { r.last().copied() } };
        let last = |i: usize| -> Option<(f64, f64, f64, i64)> { let r = &drawn[i].rows; if down { r.last().copied() } else { r.first().copied() } };
        (0..n)
            .map(|y| match first(y) {
                Some(fy) => (0..n)
                    .filter(|&x| x != y)
                    .filter(|&x| last(x).is_some_and(|lx| lx.3 + if down { 1 } else { -1 } == fy.3 && lx.1 < fy.2 && fy.1 < lx.2))
                    .collect(),
                None => Vec::new(),
            })
            .collect()
    } else {
        Vec::new()
    };
    // how much hangs below a section (its height and that of every section
    // that follows from it, mm): small dead ends are sewn while they are
    // near, the long way on is kept for last, so the needle does not have to
    // come back up over sewn rows for a branch it left behind
    let hangs: Vec<f64> = if one_way {
        let n = grating.sections.len();
        let mut below: Vec<Vec<usize>> = vec![Vec::new(); n];
        for (y, xs) in above.iter().enumerate() {
            for &x in xs {
                below[x].push(y);
            }
        }
        (0..n)
            .map(|i| {
                let mut seen = vec![false; n];
                let mut stack = vec![i];
                let mut rows = 0usize;
                while let Some(j) = stack.pop() {
                    if std::mem::replace(&mut seen[j], true) {
                        continue;
                    }
                    rows += grating.sections[j].rows.len();
                    stack.extend(below[j].iter().copied());
                }
                rows as f64 * spacing
            })
            .collect()
    } else {
        Vec::new()
    };
    let mut sewn_sec = vec![false; grating.sections.len()];
    let mut runs: Vec<Run> = Vec::new();
    let mut run: Run = Vec::new();
    let mut pos = middle.or(start.map(|p| p.rotate(a)));
    // travel between sections: Ink/Stitch's travel graph (rows horizontal
    // in this frame); sewn rows close the edges across them. Built when a
    // travel first needs it (a fill of one section never does), with the
    // rows sewn until then
    let mut graph: Option<super::travel::TravelGraph> = None;
    let mut sewn_before: Vec<(Point, Point)> = Vec::new();
    let travel_graph = |graph: &mut Option<super::travel::TravelGraph>, sewn_before: &mut Vec<(Point, Point)>| {
        if graph.is_none() {
            let mut g = super::travel::TravelGraph::new(&rr, 0.0);
            // alternate rows: every colour travels along the outline only (Ink/Stitch's
            // linear gradient fill sews its colours with underpath off); so does a
            // fill with underpath switched off
            if no_underpath {
                g.forbid(&|_| false);
            }
            // a density ramp's open end: travel keeps to the edge there
            if let Some(rf) = frame {
                g.open(&|q: Point| rf.spacing(q.y) / spacing.max(0.05));
            }
            for (a, b) in sewn_before.drain(..) {
                g.sewn(&[a, b], false);
            }
            *graph = Some(g);
        }
    };
    // with an end point, the section that can finish closest to it is sewn last
    let end_r = end.map(|p| p.rotate(a));
    let last_section = end_r.and_then(|e| {
        remaining.iter().copied().min_by(|x, y| {
            let dx = (0..4).map(|k| section_exit(&drawn[*x], k).dist(e)).fold(f64::INFINITY, f64::min);
            let dy = (0..4).map(|k| section_exit(&drawn[*y], k).dist(e)).fold(f64::INFINITY, f64::min);
            dx.partial_cmp(&dy).unwrap()
        })
    });
    while !remaining.is_empty() {
        let mut best = (0usize, 0usize, f64::INFINITY);
        if one_way {
            // a ready section, entered at its first row, at the end nearer to
            // where the needle is (the last one also by how near it finishes
            // to the end point); with nothing to go by the top left one
            let ready: Vec<usize> = (0..remaining.len()).filter(|&ri| above[remaining[ri]].iter().all(|&x| sewn_sec[x])).collect();
            let ready = if ready.is_empty() { (0..remaining.len()).collect() } else { ready };
            let ks: [usize; 2] = if down { [0, 1] } else { [2, 3] };
            let cands: Vec<(usize, usize, Point)> = ready.iter().flat_map(|&ri| ks.iter().map(move |&k| (ri, k))).map(|(ri, k)| (ri, k, section_entries(&drawn[remaining[ri]])[k].0)).collect();
            // how far the needle travels to each entry: along the travel
            // routes (an entry no route reaches costs a jump)
            let travel: Vec<f64> = match pos.filter(|_| !run.is_empty()) {
                Some(p) => {
                    travel_graph(&mut graph, &mut sewn_before);
                    let targets: Vec<Point> = cands.iter().map(|c| c.2).collect();
                    graph.as_ref().unwrap().routes(p, &targets).into_iter().zip(&targets).map(|(r, t)| r.map_or(1e4 + p.dist(*t), |path| path.windows(2).map(|w| w[0].dist(w[1])).sum())).collect()
                }
                None => cands.iter().map(|c| pos.map_or(0.0, |p| p.dist(c.2))).collect(),
            };
            for (ci, &(ri, k, entry)) in cands.iter().enumerate() {
                let sec = &drawn[remaining[ri]];
                let d = match (remaining.len() == 1).then_some(end_r).flatten() {
                    Some(e) => travel[ci] + 0.5 * section_exit(sec, k).dist(e),
                    // top first (along the rows' normal), then left
                    None if pos.is_none() => (if down { entry.y } else { -entry.y }) * 1e3 + entry.x + hangs[remaining[ri]],
                    None => travel[ci] + hangs[remaining[ri]],
                };
                if d < best.2 - 1e-9 {
                    best = (ri, k, d);
                }
            }
        } else if remaining.len() == 1 && last_section == Some(remaining[0]) {
            // final section: enter so that the exit lands next to the end point
            let e = end_r.unwrap();
            let sec = &drawn[remaining[0]];
            for k in 0..4 {
                // the start point wins ties; the end is then reached by travelling inside the shape
                let d = 0.5 * section_exit(sec, k).dist(e) + pos.map_or(0.0, |p| p.dist(section_entries(sec)[k].0));
                if d < best.2 - 1e-9 {
                    best = (0, k, d);
                }
            }
        } else {
            // choose nearest section entry
            for (ri, &si) in remaining.iter().enumerate() {
                if Some(si) == last_section {
                    continue;
                }
                for (k, e) in section_entries(&drawn[si]).iter().enumerate() {
                    let d = pos.map_or(0.0, |p| p.dist(e.0));
                    if d < best.2 - 1e-9 {
                        best = (ri, k, d);
                    }
                }
                if pos.is_none() {
                    break;
                }
            }
        }
        let si = remaining.remove(best.0);
        sewn_sec[si] = true;
        let sec = &grating.sections[si];
        let (entry, top, ltr0) = section_entries(sec)[best.1];
        // connect (into the first run there is nothing to travel from)
        if let Some(p) = pos.filter(|_| !run.is_empty()) {
            travel_graph(&mut graph, &mut sewn_before);
            let graph = graph.as_ref().unwrap();
            let inner = section_entries(&drawn[si])[best.1].0;
            let way = graph.route(p, inner).or_else(|| travel_path(&rr, p, inner).filter(|path| path.windows(2).all(|w| !graph.crosses_sewn(w[0], w[1]))));
            // from the lengthened row's end to the drawn one, and out again to the next row's end
            let way = way.map(|mut path| {
                if let Some(&(q, _)) = run.last().filter(|q| q.0 != p) {
                    path.insert(0, q);
                }
                if entry != inner {
                    path.push(entry);
                }
                path
            });
            match way {
                // every corner of the route kept (it goes round sewn rows)
                Some(path) if !run.is_empty() => {
                    for q in resample_max(&path, travel_len.max(0.5)).into_iter().skip(1) {
                        push(&mut run, q, f | flags::TRAVEL);
                    }
                }
                _ => {
                    if !run.is_empty() {
                        runs.push(std::mem::take(&mut run));
                    }
                }
            }
        }
        let rows: Vec<_> = if top { sec.rows.clone() } else { sec.rows.iter().rev().cloned().collect() };
        let mut ltr = ltr0;
        let row_gap = (spacing * 3.0).max(0.8);
        for (y, x0, x1, rn) in rows {
            if !owns_row(rn) {
                continue;
            }
            let pieces: Vec<(f64, f64)> = match &mask {
                Some(m) => m.pieces(y, x0, x1),
                None => vec![(x0, x1)],
            };
            if pieces.is_empty() {
                continue;
            }
            let (x0, x1) = (pieces[0].0, pieces[pieces.len() - 1].1);
            let start = pt(if ltr { x0 } else { x1 }, y);
            if mask.is_some() {
                // gradient layers skip rows: travel along the previous row line and
                // step across, or start a new run when that would cross the outside
                if let Some(&(prev, _)) = run.last() {
                    if prev.dist(start) > spacing * 3.0 {
                        let corner = pt(start.x, prev.y);
                        let m = mask.as_ref().unwrap();
                        let hidden = m.hidden_along_row(prev.y, prev.x, corner.x) && m.hidden_across_rows(corner.x, prev.y, start.y);
                        if hidden && (start.y - prev.y).abs() < 2.0 && segment_inside(&rr, prev, corner) && segment_inside(&rr, corner, start) {
                            for q in running_stitch(&[prev, corner], travel_len, 0.1).into_iter().skip(1) {
                                push(&mut run, q, f | flags::TRAVEL);
                            }
                        } else {
                            runs.push(std::mem::take(&mut run));
                        }
                    }
                }
            }
            // where boundary runs almost parallel to the rows, consecutive row
            // ends can be far apart: follow the outline instead of a long stitch
            if let Some(&(prev, _)) = run.last() {
                if prev.dist(start) > row_gap {
                    let mut followed = false;
                    if let Some((ri, d0)) = nearest_ring(&rr, prev) {
                        let d1 = nearest_ring(&rr, start).map(|x| x.1).unwrap_or(f64::INFINITY);
                        if d0 < 0.5 + pull && d1 < 0.5 + pull {
                            let path = ring_path(&rr[ri], prev, start);
                            for q in running_stitch(&path, travel_len.min(max_len), 0.1).into_iter().skip(1) {
                                push(&mut run, q, f | flags::TRAVEL);
                            }
                            followed = true;
                        }
                    }
                    // NOVAstitch (module 0, board B184, rev 2690): rows lengthened by a share end far from the outline:
                    // the step to the next row runs beside the two rows, in travel stitches
                    if !followed && rows_mix.is_none() && mask.is_none() && PULL_PCT.with(|c| c.get()) > 0.0 {
                        for q in running_stitch(&[prev, start], travel_len.min(max_len), 0.1).into_iter().skip(1) {
                            push(&mut run, q, f | flags::TRAVEL);
                        }
                    }
                    // alternate rows: never straight across the other colours' rows
                    if !followed && rows_mix.is_some() {
                        travel_graph(&mut graph, &mut sewn_before);
                        match graph.as_ref().unwrap().route(prev, start) {
                            Some(path) => {
                                for q in resample_max(&path, travel_len.max(0.5)).into_iter().skip(1) {
                                    push(&mut run, q, f | flags::TRAVEL);
                                }
                            }
                            None => runs.push(std::mem::take(&mut run)),
                        }
                    }
                }
            }
            if pieces.len() == 1 {
                stitch_row(&mut run, y, x0, x1, rn, max_len, staggers, ltr, f);
            } else {
                // several pieces in one row: travel along the row line between them
                let ordered: Vec<(f64, f64)> = if ltr { pieces.clone() } else { pieces.iter().rev().cloned().collect() };
                for (k, &(p0, p1)) in ordered.iter().enumerate() {
                    if k > 0 {
                        let from = run.last().map(|x| x.0).unwrap_or(pt(p0, y));
                        let to = pt(if ltr { p0 } else { p1 }, y);
                        // travel only where later colours will cover it; otherwise a new run
                        if mask.as_ref().is_some_and(|m| m.hidden_along_row(y, from.x, to.x)) {
                            // hidden under a later colour: long stitches are enough
                            for q in running_stitch(&[from, to], max_len.max(travel_len), 0.1).into_iter().skip(1) {
                                push(&mut run, q, f | flags::TRAVEL);
                            }
                        } else if !run.is_empty() {
                            runs.push(std::mem::take(&mut run));
                        }
                    }
                    stitch_row(&mut run, y, p0, p1, rn, max_len, staggers, ltr, f);
                }
            }
            ltr = !ltr;
        }
        // gap filling (Ink/Stitch fill_gaps): before travelling on to another
        // section, repeat the last row a few times beyond it, into the gap
        // that fabric distortion opens between sections, and come back
        let gap_rows = GAP_ROWS.with(|c| c.get());
        if gap_rows > 0 && !remaining.is_empty() && sec.rows.len() > 3 && mask.is_none() && rows_mix.is_none() {
            let order: Vec<_> = if top { sec.rows.clone() } else { sec.rows.iter().rev().cloned().collect() };
            let (last, prev) = (order[order.len() - 1], order[order.len() - 2]);
            let step = last.0 - prev.0;
            if let Some(&(original_end, _)) = run.last() {
                // the last row ran the other way than the one before it
                let mut dir = !ltr;
                let mut rn = last.3;
                for k in 1..=gap_rows {
                    dir = !dir;
                    rn += if step >= 0.0 { 1 } else { -1 };
                    stitch_row(&mut run, last.0 + step * k as f64, last.1, last.2, rn, max_len, staggers, dir, f);
                }
                if let Some(&(back, _)) = run.last() {
                    for q in running_stitch(&[back, original_end], max_len, 0.1).into_iter().skip(1) {
                        push(&mut run, q, f);
                    }
                }
            }
        }
        for ((y, x0, x1, rn), &(_, d0, d1, _)) in sec.rows.iter().zip(&drawn[si].rows) {
            if !owns_row(*rn) {
                continue;
            }
            let pieces = match &mask {
                Some(m) => m.pieces(*y, *x0, *x1),
                None => vec![(*x0, *x1)],
            };
            for (p0, p1) in pieces {
                let (p0, p1) = (p0.max(d0), p1.min(d1));
                if p1 < p0 {
                    continue;
                }
                match graph.as_mut() {
                    Some(g) => g.sewn(&[pt(p0, *y), pt(p1, *y)], false),
                    None => sewn_before.push((pt(p0, *y), pt(p1, *y))),
                }
            }
        }
        // on the drawn outline, for the way on from here
        pos = run.last().map(|x| {
            let (row, on) = sec.rows.iter().zip(&drawn[si].rows).min_by(|r, s| (r.0.0 - x.0.y).abs().total_cmp(&(s.0.0 - x.0.y).abs())).unwrap();
            if x.0.x < on.1 && row.1 < on.1 { pt(on.1, x.0.y) } else if x.0.x > on.2 && row.2 > on.2 { pt(on.2, x.0.y) } else { x.0 }
        });
    }
    // one way: from the bottom row on to the end point, inside the shape
    if let (true, Some(p), Some(e)) = (one_way, pos.filter(|_| !run.is_empty()), end_r) {
        if p.dist(e) > 0.5 {
            travel_graph(&mut graph, &mut sewn_before);
            if let Some(mut path) = graph.as_ref().unwrap().route(p, e) {
                if let Some(&(q, _)) = run.last().filter(|q| q.0 != p) {
                    path.insert(0, q);
                }
                for q in resample_max(&path, travel_len.max(0.5)).into_iter().skip(1) {
                    push(&mut run, q, f | flags::TRAVEL);
                }
            }
        }
    }
    if !run.is_empty() {
        runs.push(run);
    }
    for r in runs.iter_mut() {
        for (p, _) in r.iter_mut() {
            *p = p.rotate(-a);
        }
    }
    runs
}

/// Running stitch tolerance of fills (Ink/Stitch `running_stitch_tolerance_mm`, default 0.2).
pub(crate) const FILL_TOLERANCE: f64 = 0.2;

/// Sew a travel step of a [`super::travel::StitchPath`] onto `run` (Ink/Stitch
/// `travel`): along its route in running stitches, without its first point
/// (the end of what was sewn before) unless `keep_first`. Between neighbouring
/// row ends it is part of the rows (`f`), else travel. Where no route is left
/// the run ends (a jump). Returns false then.
#[allow(clippy::too_many_arguments)]
pub(crate) fn sew_travel(runs: &mut Vec<Run>, run: &mut Run, travel: &super::travel::PathTravel, step: &super::travel::PathStep, len: f64, keep_first: bool, f: u8) -> bool {
    let super::travel::PathStep::Travel { from, to, from_node, to_node, adjacent } = *step else { return true };
    match travel.route(from, from_node, to, to_node) {
        Some((path, inside)) => {
            let flag = if adjacent { f } else { f | flags::TRAVEL };
            // Ink/Stitch `even_running_stitch` (the lattice turns by 45° or
            // more: its corners are kept); along the outline closer to it
            // than Ink/Stitch's tolerance, so no stitch cuts across a hole
            // (from one row to the next close by: one stitch, as Ink/Stitch's
            // tolerance makes it)
            let pts = if adjacent && !inside && from.dist(to) <= 1.0 { vec![from, to] } else { running_stitch(&path, len, if inside { FILL_TOLERANCE } else { 0.05 }) };
            if run.is_empty() {
                push(run, from, flag);
            }
            for q in pts.into_iter().skip(if keep_first && !adjacent { 0 } else { 1 }) {
                push(run, q, flag);
            }
            true
        }
        None => {
            if !run.is_empty() {
                runs.push(std::mem::take(run));
            }
            false
        }
    }
}

/// Tatami rows sewn along Ink/Stitch's stitch path (`auto_fill`): travel goes
/// where rows are sewn later, the outline keeps every pocket reachable, and
/// the fill ends where it started (or at `end`). `rr`: the rings with the
/// rows horizontal.
#[allow(clippy::too_many_arguments)]
fn tatami_path(rr: &[Ring], grating: &Grating, spacing: f64, max_len: f64, staggers: u32, pull: f64, travel_len: f64, start: Option<Point>, end: Option<Point>, frame: Option<RampFrame>, no_underpath: bool, f: u8) -> Vec<Run> {
    use super::travel::{find_stitch_path, PathStep, PathTravel};
    let rows: Vec<(f64, f64, f64, i64)> = grating.sections.iter().flat_map(|s| s.rows.iter().copied()).filter(|r| r.2 - r.1 > 1e-9).collect();
    if rows.is_empty() {
        return vec![];
    }
    // NOVAstitch (module 0, board B184, rev 2690): rows lengthened by a share of their length end off `rr` (grown by the
    // mm only): the path is made with the ends that lie on it, and the thread runs along the row from one to the other
    let share = PULL_PCT.with(|c| c.get()) > 0.0;
    let on_shape = |r: &(f64, f64, f64, i64)| -> (f64, f64) {
        if !share {
            return (r.1, r.2);
        }
        let (d0, d1) = drawn_row(r.1, r.2, pull);
        (d0 - pull, d1 + pull)
    };
    let ends: Vec<(Point, Point)> = rows.iter().map(|r| { let (x0, x1) = on_shape(r); (pt(x0, r.0), pt(x1, r.0)) }).collect();
    let path = find_stitch_path(rr, &ends, start, end, GAP_ROWS.with(|c| c.get()), end.is_some() && OBJECT_END.with(|c| c.get()));
    let mut travel = PathTravel::new(rr, 0.0, &path);
    if no_underpath {
        travel.graph.forbid(&|_| false);
    }
    // a density ramp's open end: travel keeps to the edge there
    if let Some(rf) = frame {
        travel.graph.open(&|q: Point| rf.spacing(q.y) / spacing.max(0.05));
    }
    let skip_last = SKIP_LAST.with(|c| c.get());
    let mut runs: Vec<Run> = Vec::new();
    let mut run: Run = Vec::new();
    // NOVAstitch (module 0, board B96): the last row sewn and its number: a gap's extra rows go on counting from it
    let mut last_row: Option<(f64, i64)> = None;
    for (n, step) in path.steps.iter().enumerate() {
        match *step {
            PathStep::Segment { seg: Some(i), from, to } => {
                let (y, x0, x1, rn) = rows[i];
                last_row = Some((y, rn));
                if share {
                    let (d0, d1) = on_shape(&rows[i]);
                    let out = |x: f64| if x <= d0 { x0 } else if x >= d1 { x1 } else { x };
                    let (a, b) = (out(from.x), out(to.x));
                    // to the lengthened end, in travel stitches
                    if let Some(&(prev, _)) = run.last() {
                        for q in running_stitch(&[prev, pt(a, y)], travel_len.min(max_len), 0.1).into_iter().skip(1) {
                            push(&mut run, q, f | if prev.dist(pt(a, y)) > 1.0 { flags::TRAVEL } else { 0 });
                        }
                    }
                    stitch_row(&mut run, y, a.min(b), a.max(b), rn, max_len, staggers, a <= b, f);
                    travel.graph.sewn(&[pt(from.x.min(to.x), y), pt(from.x.max(to.x), y)], false);
                    continue;
                }
                // NOVAstitch (rule 1922, rev 1952): a row split beside the object's E is sewn in its pieces
                let (a, b) = (from.x.min(to.x).max(x0), from.x.max(to.x).min(x1));
                stitch_row(&mut run, y, a, b, rn, max_len, staggers, from.x <= to.x, f);
                travel.graph.sewn(&[pt(a, y), pt(b, y)], false);
            }
            // gap filling: an extra row, or the step to it
            PathStep::Segment { seg: None, from, to } => {
                if (from.y - to.y).abs() < 1e-9 && (from.x - to.x).abs() > 1e-9 {
                    // (as many rows on as it is away, one at least: the path may sew every other row)
                    let on = |d: f64| (d / spacing.max(0.05)).abs().round().max(1.0) as i64 * if d > 0.0 { 1 } else { -1 };
                    let rn = last_row.map_or(0, |(y, rn)| rn + on(from.y - y));
                    last_row = Some((from.y, rn));
                    stitch_row(&mut run, from.y, from.x.min(to.x), from.x.max(to.x), rn, max_len, staggers, from.x < to.x, f);
                } else {
                    push(&mut run, from, f);
                    push(&mut run, to, f);
                }
            }
            // (to the next row's lengthened end straight from this one's, the row does it: also beside E, where the two are not
            // neighbours in the path, and the thread went in to the drawn outline and out again)
            PathStep::Travel { from, to, .. } if share && !run.is_empty() && from.dist(to) <= 1.0 && matches!(path.steps.get(n + 1), Some(PathStep::Segment { seg: Some(_), .. })) => {}
            PathStep::Travel { from, .. } => {
                if let Some(&(prev, _)) = run.last().filter(|q| share && q.0.dist(from) > 1e-6) {
                    for q in running_stitch(&[prev, from], travel_len.min(max_len), 0.1).into_iter().skip(1) {
                        push(&mut run, q, f | flags::TRAVEL);
                    }
                }
                sew_travel(&mut runs, &mut run, &travel, step, travel_len, skip_last, f);
            }
        }
    }
    if !run.is_empty() {
        runs.push(run);
    }
    runs.retain(|r| !r.is_empty());
    runs
}

// ---------------------------------------------------------------------------
// Contour fill: Ink/Stitch's `contour_fill.py` (GPL-3.0-or-later). The shape's
// outline is offset inwards again and again (holes outwards) into a tree of
// isocontours, the parent containing the child; it is sewn inner to outer (a
// path from ring to ring that dives into every child and comes back out,
// ending on the outline next to its start), as a single spiral (interpolating
// from ring to ring) or as a double spiral (in on every other ring, back out
// on the rest).

/// Polygons of even-odd rings: each outer ring with its holes (a ring's
/// depth is how many other rings contain it: even an outer, odd a hole of
/// the smallest ring around it).
pub(crate) fn polygons_of(rings: &[Ring]) -> Vec<(Ring, Vec<Ring>)> {
    let n = rings.len();
    let probe = |r: &Ring| -> Point {
        // the middle of the longest edge: off the other rings' vertices
        let k = (0..r.len()).max_by(|&a, &b| r[a].dist(r[(a + 1) % r.len()]).partial_cmp(&r[b].dist(r[(b + 1) % r.len()])).unwrap()).unwrap_or(0);
        r[k].lerp(r[(k + 1) % r.len()], 0.5)
    };
    let area: Vec<f64> = rings.iter().map(|r| signed_area(r).abs()).collect();
    let inside: Vec<Vec<usize>> = (0..n)
        .map(|i| {
            let p = probe(&rings[i]);
            (0..n).filter(|&j| j != i && area[j] > area[i] && point_in_rings(p, std::slice::from_ref(&rings[j]))).collect()
        })
        .collect();
    let mut out: Vec<(Ring, Vec<Ring>)> = Vec::new();
    let mut slot: Vec<Option<usize>> = vec![None; n];
    for i in 0..n {
        if inside[i].len() % 2 == 0 {
            slot[i] = Some(out.len());
            out.push((rings[i].clone(), Vec::new()));
        }
    }
    for i in 0..n {
        if inside[i].len() % 2 == 1 {
            let parent = inside[i].iter().copied().filter(|&j| inside[j].len() + 1 == inside[i].len()).min_by(|&a, &b| area[a].partial_cmp(&area[b]).unwrap());
            if let Some(k) = parent.and_then(|j| slot[j]) {
                out[k].1.push(rings[i].clone());
            }
        }
    }
    out
}

/// The islands of a shape (each outer ring followed by its holes).
pub(crate) fn islands(rings: &[Ring]) -> Vec<Vec<Ring>> {
    let polys = polygons_of(rings);
    if polys.len() <= 1 || polys.iter().map(|p| 1 + p.1.len()).sum::<usize>() != rings.len() {
        return vec![rings.to_vec()];
    }
    polys.into_iter().map(|(o, hs)| std::iter::once(o).chain(hs).collect()).collect()
}

/// An isocontour: a closed ring (last point = first).
struct Iso {
    ring: Vec<Point>,
    parent: Option<usize>,
    children: Vec<usize>,
}

fn closed(r: &[Point]) -> Vec<Point> {
    let mut v = r.to_vec();
    if let Some(&f) = r.first() {
        v.push(f);
    }
    v
}

/// Ink/Stitch `offset_polygon`: the tree of isocontours (node 0 the outline).
fn offset_tree(outer: &Ring, holes: &[Ring], offset: f64, clockwise: bool) -> Vec<Iso> {
    use crate::clip;
    let mut t: Vec<Iso> = vec![Iso { ring: closed(outer), parent: None, children: vec![] }];
    let mut root_holes = Vec::new();
    for h in holes {
        t.push(Iso { ring: closed(h), parent: None, children: vec![] });
        root_holes.push(t.len() - 1);
    }
    let open = |r: &[Point]| r[..r.len() - 1].to_vec();
    let mut active: Vec<(usize, Vec<usize>)> = vec![(0, root_holes)];
    let mut guard = 0;
    while let Some((poly, holes)) = active.pop() {
        guard += 1;
        if guard > 100_000 {
            break;
        }
        let outer = clip::offset(&clip::region(&[open(&t[poly].ring)]), -offset);
        let mut inner: clip::Region = Vec::new();
        for &h in &holes {
            inner = clip::union(&inner, &clip::offset(&clip::region(&[open(&t[h].ring)]), offset));
        }
        let next = clip::difference(&outer, &inner);
        // simplified like Ink/Stitch's offset rings (0.01 mm): no micro-corners
        let next: Vec<Ring> = clip::rings(&next).iter().map(|r| simplify_ring(r, 0.01)).filter(|r| r.len() >= 3).collect();
        for (ext, hs) in polygons_of(&next) {
            let area = signed_area(&ext).abs() - hs.iter().map(|h| signed_area(h).abs()).sum::<f64>();
            if area < 0.1 || ext.len() < 3 {
                continue;
            }
            t.push(Iso { ring: closed(&ext), parent: Some(poly), children: vec![] });
            let node = t.len() - 1;
            t[poly].children.push(node);
            let mut new_holes = Vec::new();
            for h in hs {
                t.push(Iso { ring: closed(&h), parent: None, children: vec![] });
                let hn = t.len() - 1;
                for &ph in &holes {
                    if t[ph].parent.is_none() && point_in_rings(t[ph].ring[0], std::slice::from_ref(&h)) {
                        t[ph].parent = Some(hn);
                        t[hn].children.push(ph);
                    }
                }
                new_holes.push(hn);
            }
            active.push((node, new_holes));
        }
        // holes merged with the outer polygon: children of this ring
        for &ph in &holes {
            if t[ph].parent.is_none() {
                t[ph].parent = Some(poly);
                t[poly].children.push(ph);
            }
        }
    }
    // every ring the same way round (a positive signed area, y down, is
    // clockwise on screen; Ink/Stitch `_orient_tree`)
    for iso in t.iter_mut() {
        let mut r = open(&iso.ring);
        if (signed_area(&r) > 0.0) != clockwise {
            r.reverse();
        }
        iso.ring = closed(&r);
    }
    t
}

/// Ink/Stitch `cut`: a line in two at a distance along it.
fn cut_line(line: &[Point], d: f64) -> (Option<Vec<Point>>, Option<Vec<Point>>) {
    let cum = cumulative_lengths(line);
    let total = *cum.last().unwrap_or(&0.0);
    if d <= 0.0 {
        return (None, Some(line.to_vec()));
    }
    if d >= total {
        return (Some(line.to_vec()), None);
    }
    (Some(substring(line, &cum, 0.0, d)), Some(substring(line, &cum, d, total)))
}

/// Ink/Stitch `roll_linear_ring`: the closed ring starting at its point nearest `p`.
fn roll_ring(ring: &[Point], p: Point) -> Vec<Point> {
    let cum = cumulative_lengths(ring);
    let (s, _) = project(ring, &cum, p);
    match cut_line(ring, s) {
        (Some(a), Some(b)) => b.into_iter().chain(a.into_iter().skip(1)).collect(),
        _ => ring.to_vec(),
    }
}

/// Segments of a polyline by grid cell, for "within `reach` of the line" queries.
struct LineGrid {
    cell: f64,
    map: CellMap<Vec<(Point, Point)>>,
}

impl LineGrid {
    fn new(line: &[Point], reach: f64) -> LineGrid {
        let cell = reach.max(0.05);
        let mut map: CellMap<Vec<(Point, Point)>> = CellMap::default();
        for w in line.windows(2) {
            let (x0, x1) = ((w[0].x.min(w[1].x) / cell).floor() as i64, (w[0].x.max(w[1].x) / cell).floor() as i64);
            let (y0, y1) = ((w[0].y.min(w[1].y) / cell).floor() as i64, (w[0].y.max(w[1].y) / cell).floor() as i64);
            for x in x0..=x1 {
                for y in y0..=y1 {
                    map.entry((x, y)).or_default().push((w[0], w[1]));
                }
            }
        }
        LineGrid { cell, map }
    }
    /// Distance to the line if within one cell, else infinity.
    fn dist(&self, p: Point) -> f64 {
        let (kx, ky) = ((p.x / self.cell).floor() as i64, (p.y / self.cell).floor() as i64);
        let mut best = f64::INFINITY;
        for x in kx - 1..=kx + 1 {
            for y in ky - 1..=ky + 1 {
                if let Some(v) = self.map.get(&(x, y)) {
                    for &(a, b) in v {
                        let e = b - a;
                        let l2 = e.length_sq();
                        let t = if l2 > 1e-18 { ((p - a).dot(e) / l2).clamp(0.0, 1.0) } else { 0.0 };
                        best = best.min((a + e * t).dist(p));
                    }
                }
            }
        }
        best
    }
}

/// Ink/Stitch `_get_nearest_points_closer_than_thresh`: the first point
/// along `line` within `thr` of `other`, and the point of `other` nearest it.
fn first_close_point(line: &[Point], other: &[Point], thr: f64) -> Option<(Point, Point)> {
    let grid = LineGrid::new(other, thr);
    let step = (thr / 4.0).max(0.01);
    let mut found = None;
    'outer: for w in line.windows(2) {
        let (a, b) = (w[0], w[1]);
        let l = a.dist(b);
        let n = (l / step).ceil().max(1.0) as usize;
        let mut prev_t = 0.0;
        for k in 0..=n {
            let t = k as f64 / n as f64;
            if grid.dist(a.lerp(b, t)) <= thr {
                // refine between the last point outside and this one
                let (mut lo, mut hi) = (prev_t, t);
                if k > 0 {
                    for _ in 0..20 {
                        let m = 0.5 * (lo + hi);
                        if grid.dist(a.lerp(b, m)) <= thr {
                            hi = m;
                        } else {
                            lo = m;
                        }
                    }
                }
                found = Some(a.lerp(b, hi));
                break 'outer;
            }
            prev_t = t;
        }
    }
    let p = found?;
    let mut best = (f64::INFINITY, p);
    for w in other.windows(2) {
        let e = w[1] - w[0];
        let l2 = e.length_sq();
        let t = if l2 > 1e-18 { ((p - w[0]).dot(e) / l2).clamp(0.0, 1.0) } else { 0.0 };
        let q = w[0] + e * t;
        if q.dist(p) < best.0 {
            best = (q.dist(p), q);
        }
    }
    Some((p, best.1))
}

/// Ink/Stitch `_find_path_inner_to_outer` (without avoiding self-crossing),
/// iterative: sew along each ring, pausing where a child comes near to sew
/// it (and its children) first, then go on a little further along.
fn inner_to_outer_path(t: &[Iso], offset: f64, start: Point) -> Vec<Point> {
    struct Frame {
        cur: Option<Vec<Point>>,
        conns: Vec<(f64, Point, usize)>,
        i: usize,
        dist: f64,
        /// the rest of the ring while a child is being sewn
        pending: Option<Option<Vec<Point>>>,
    }
    fn tail(out: &mut Vec<Point>, r: Vec<Point>, offset: f64) {
        // a little short of the end, so it does not end where it started
        let len = polyline_length(&r);
        let r = if len > offset { cut_line(&r, len - offset).0.unwrap_or(r) } else { r };
        out.extend(r);
    }
    fn enter(t: &[Iso], node: usize, start: Point, offset: f64, out: &mut Vec<Point>, stack: &mut Vec<Frame>) {
        let ring = roll_ring(&t[node].ring, start);
        let cum = cumulative_lengths(&ring);
        let mut conns: Vec<(f64, Point, usize)> = t[node]
            .children
            .iter()
            .filter_map(|&c| {
                let (p, q) = first_close_point(&ring, &t[c].ring, 1.5 * offset).or_else(|| first_close_point(&ring, &t[c].ring, 2.05 * offset))?;
                Some((project(&ring, &cum, p).0, q, c))
            })
            .collect();
        conns.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap());
        if conns.is_empty() {
            // the centre of a spiral: the innermost ring reversed looks nicer
            let mut r = ring;
            r.reverse();
            tail(out, r, offset);
        } else {
            out.push(ring[0]);
            stack.push(Frame { cur: Some(ring), conns, i: 0, dist: 0.0, pending: None });
        }
    }
    let mut out: Vec<Point> = Vec::new();
    let mut stack: Vec<Frame> = Vec::new();
    enter(t, 0, start, offset, &mut out, &mut stack);
    while let Some(fr) = stack.last_mut() {
        if let Some(after) = fr.pending.take() {
            // back from a child: skip a little before going on (a spiral out)
            fr.cur = after.and_then(|a| cut_line(&a, offset).1);
            fr.dist += offset;
        }
        if fr.i < fr.conns.len() {
            let (proj, child_pt, child) = fr.conns[fr.i];
            fr.i += 1;
            let (before, after) = match &fr.cur {
                Some(c) => cut_line(c, proj - fr.dist),
                None => (None, None),
            };
            fr.dist = proj;
            if let Some(b) = before {
                out.extend(b);
            }
            fr.pending = Some(after);
            enter(t, child, child_pt, offset, &mut out, &mut stack);
        } else {
            let fr = stack.pop().unwrap();
            if let Some(c) = fr.cur {
                tail(&mut out, c, offset);
            }
        }
    }
    dedup(&mut out, 1e-9);
    out
}

/// Ink/Stitch `_get_spiral_rings`: from the outline inwards, one ring per level.
fn spiral_rings(t: &[Iso]) -> Vec<Vec<Point>> {
    let centroid = |r: &[Point]| {
        let (mut c, mut l) = (Point::ZERO, 0.0);
        for w in r.windows(2) {
            let d = w[0].dist(w[1]);
            c = c + (w[0] + w[1]) * (0.5 * d);
            l += d;
        }
        if l > 0.0 { c / l } else { r[0] }
    };
    let mut out = Vec::new();
    let mut node = 0;
    loop {
        out.push(t[node].ring.clone());
        match t[node].children.len() {
            0 => break,
            1 => node = t[node].children[0],
            _ => {
                let c = centroid(&t[node].ring);
                node = *t[node].children.iter().min_by(|&&a, &&b| centroid(&t[a].ring).dist(c).partial_cmp(&centroid(&t[b].ring).dist(c)).unwrap()).unwrap();
            }
        }
        if out.len() > 100_000 {
            break;
        }
    }
    out
}

/// `count` points evenly along a polyline, both ends included (trimesh `resample_path`).
fn resample_count(line: &[Point], count: usize) -> Vec<Point> {
    let cum = cumulative_lengths(line);
    let total = *cum.last().unwrap_or(&0.0);
    (0..count).map(|k| point_at(line, &cum, total * k as f64 / (count.max(2) - 1) as f64)).collect()
}

/// Ink/Stitch `_interpolate_linear_rings`: from `r1` (at the point nearest
/// `start`) round to `r2`, moving across gradually.
fn interpolate_rings(r1: &[Point], r2: &[Point], stitch_len: f64, start: Point) -> Vec<Point> {
    let count = ((20.0 * polyline_length(r1) / stitch_len.max(0.1)) as usize).max(3);
    let roll = |v: Vec<Point>| {
        let k = (0..v.len()).min_by(|&a, &b| v[a].dist(start).partial_cmp(&v[b].dist(start)).unwrap()).unwrap_or(0);
        v[k..].iter().chain(v[..k].iter()).copied().collect::<Vec<Point>>()
    };
    let a = roll(resample_count(r1, count));
    let b = roll(resample_count(r2, count));
    let pts: Vec<Point> = (0..count).map(|k| a[k].lerp(b[k], k as f64 / (count - 1) as f64)).collect();
    simplify(&pts, 0.1)
}

/// Ink/Stitch `_make_spiral`.
fn make_spiral(rings: &[Vec<Point>], stitch_len: f64, start: Point) -> Vec<Point> {
    let mut path: Vec<Point> = Vec::new();
    let mut last = None;
    for w in rings.windows(2) {
        let part = interpolate_rings(&w[0], &w[1], stitch_len, start);
        path.extend(&part[..part.len() - 1]);
        last = part.last().copied();
    }
    if let Some(l) = last {
        path.push(l);
    }
    path
}

/// Ink/Stitch `_make_fermat_spiral`: in along every other ring, out along the rest.
pub(crate) fn make_fermat_spiral(rings: &[Vec<Point>], stitch_len: f64, start: Point) -> Vec<Point> {
    let fwd: Vec<Vec<Point>> = rings.iter().step_by(2).cloned().collect();
    let back: Vec<Vec<Point>> = rings.iter().skip(1).step_by(2).cloned().collect();
    let mut path = make_spiral(&fwd, stitch_len, start);
    let mut b = make_spiral(&back, stitch_len, start);
    b.reverse();
    path.extend(b);
    path
}

pub fn contour(rings: &[Ring], spacing: f64, length: f64, spiral: bool, start: Option<Point>, f: u8) -> Vec<Run> {
    contour_ex(rings, spacing, length, spiral, false, true, start, f)
}

/// Contour fill (Ink/Stitch `contour_fill`): inner to outer, or a single
/// (`spiral`) or double (`spiral` + `double`) spiral; `clockwise`: round
/// clockwise on screen (Ink/Stitch `clockwise`), else counter-clockwise.
/// Each island of the shape is one run.
#[allow(clippy::too_many_arguments)]
pub fn contour_ex(rings: &[Ring], spacing: f64, length: f64, spiral: bool, double: bool, clockwise: bool, start: Option<Point>, f: u8) -> Vec<Run> {
    let offset = spacing.max(0.05);
    let mut runs = Vec::new();
    let mut polys = polygons_of(rings);
    // Ink/Stitch: (0, 0) without a start
    let mut pos = start.unwrap_or(Point::ZERO);
    while !polys.is_empty() {
        let k = (0..polys.len()).min_by(|&a, &b| dist_to_boundary(std::slice::from_ref(&polys[a].0), pos).partial_cmp(&dist_to_boundary(std::slice::from_ref(&polys[b].0), pos)).unwrap()).unwrap();
        let (outer, holes) = polys.swap_remove(k);
        let tree = offset_tree(&outer, &holes, offset, clockwise);
        let path = if spiral {
            let rings = spiral_rings(&tree);
            let p = if double { make_fermat_spiral(&rings, length, pos) } else { make_spiral(&rings, length, pos) };
            if p.len() < 2 { tree[0].ring.clone() } else { p }
        } else {
            inner_to_outer_path(&tree, offset, pos)
        };
        let run: Run = super::running::sew_line(&path, length, FILL_TOLERANCE).into_iter().map(|q| (q, f)).collect();
        if let Some(&(l, _)) = run.last() {
            pos = l;
            runs.push(run);
        }
    }
    runs
}

// ---------------------------------------------------------------------------
// Radial (sunburst) — new
// ---------------------------------------------------------------------------

fn ray_intervals(rings: &[Ring], c: Point, u: Point, rmax: f64) -> Vec<(f64, f64)> {
    let far = c + u * rmax;
    let mut ts = Vec::new();
    for ring in rings {
        let n = ring.len();
        for i in 0..n {
            if let Some((t, _)) = segment_intersection(c, far, ring[i], ring[(i + 1) % n]) {
                ts.push(t * rmax);
            }
        }
    }
    ts.sort_by(|a, b| a.partial_cmp(b).unwrap());
    ts.dedup_by(|a, b| (*a - *b).abs() < 1e-7);
    let mut inside = point_in_rings(c, rings);
    let mut out = Vec::new();
    let mut last = 0.0;
    for t in ts {
        if inside {
            out.push((last, t));
        }
        inside = !inside;
        last = t;
    }
    out
}

pub fn radial(rings: &[Ring], center_rel: [f64; 2], spacing: f64, max_len: f64, f: u8) -> Vec<Run> {
    let b = rings_bounds(rings);
    if b.is_empty() {
        return vec![];
    }
    let c = pt(b.min_x + b.width() * center_rel[0], b.min_y + b.height() * center_rel[1]);
    let rmax = rings.iter().flatten().map(|p| p.dist(c)).fold(0.0, f64::max) + 0.5;
    let spacing = spacing.max(0.15);
    let m = ((TAU * rmax / spacing).log2().round() as u32).clamp(3, 14);
    let n = 1usize << m;
    let mut runs = Vec::new();
    let mut run: Run = Vec::new();
    let mut outward = true;
    for i in 0..n {
        let level = if i == 0 { m } else { (i as u32).trailing_zeros() };
        let r_start = if level + 2 >= m { 0.0 } else { rmax / (1u64 << level) as f64 };
        let th = TAU * i as f64 / n as f64;
        let u = pt(th.cos(), th.sin());
        let iv = ray_intervals(rings, c, u, rmax + 1.0);
        let Some(&(t0, t1)) = iv.iter().find(|(_, t1)| *t1 > r_start + 0.2) else { continue };
        let t0 = t0.max(r_start);
        if t1 - t0 < 0.3 {
            continue;
        }
        let (a, z) = (c + u * t0, c + u * t1);
        let seg = if outward { vec![a, z] } else { vec![z, a] };
        if let Some(&(last, _)) = run.last() {
            if !segment_inside(rings, last, seg[0]) && last.dist(seg[0]) > spacing * 3.0 {
                runs.push(std::mem::take(&mut run));
            }
        }
        for q in running_stitch(&seg, max_len, 0.1) {
            push(&mut run, q, f);
        }
        outward = !outward;
    }
    if !run.is_empty() {
        runs.push(run);
    }
    runs
}

// ---------------------------------------------------------------------------
// Hilbert curve — new
// ---------------------------------------------------------------------------

fn hilbert_d2xy(n: u32, d: u64) -> (u32, u32) {
    let (mut x, mut y) = (0u32, 0u32);
    let mut t = d;
    let mut s = 1u32;
    while s < n {
        let rx = (1 & (t / 2)) as u32;
        let ry = (1 & (t ^ rx as u64)) as u32;
        if ry == 0 {
            if rx == 1 {
                x = s - 1 - x;
                y = s - 1 - y;
            }
            std::mem::swap(&mut x, &mut y);
        }
        x += s * rx;
        y += s * ry;
        t /= 4;
        s *= 2;
    }
    (x, y)
}

pub fn hilbert(rings: &[Ring], cell: f64, max_len: f64, f: u8) -> Vec<Run> {
    let b = rings_bounds(rings);
    if b.is_empty() {
        return vec![];
    }
    let cell = cell.max(0.4);
    let side = b.width().max(b.height());
    let order = ((side / cell).log2().ceil() as u32).clamp(1, 11);
    let n = 1u32 << order;
    let cell = side / n as f64;
    let mut runs = Vec::new();
    let mut run: Run = Vec::new();
    let mut last_inside: Option<Point> = None;
    for d in 0..(n as u64 * n as u64) {
        let (x, y) = hilbert_d2xy(n, d);
        let p = pt(b.min_x + (x as f64 + 0.5) * cell, b.min_y + (y as f64 + 0.5) * cell);
        if !point_in_rings(p, rings) {
            continue;
        }
        if let Some(l) = last_inside {
            let adjacent = l.dist(p) < cell * 1.01;
            if !(adjacent || segment_inside(rings, l, p)) {
                if run.len() > 1 {
                    runs.push(std::mem::take(&mut run));
                } else {
                    run.clear();
                }
            } else if l.dist(p) > max_len {
                for q in running_stitch(&[l, p], max_len, 0.1).into_iter().skip(1) {
                    push(&mut run, q, f);
                }
                last_inside = Some(p);
                continue;
            }
        }
        push(&mut run, p, f);
        last_inside = Some(p);
    }
    if run.len() > 1 {
        runs.push(run);
    }
    runs
}

// ---------------------------------------------------------------------------
// Stipple (TSP art) — new
// ---------------------------------------------------------------------------

struct Rng(u64);
impl Rng {
    fn next(&mut self) -> f64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        (self.0 >> 11) as f64 / (1u64 << 53) as f64
    }
}

/// Bridson Poisson-disk sampling inside the region.
fn poisson_disk(rings: &[Ring], r: f64, seed: u64) -> Vec<Point> {
    let b = rings_bounds(rings);
    let cs = r / std::f64::consts::SQRT_2;
    let gw = (b.width() / cs).ceil() as usize + 1;
    let gh = (b.height() / cs).ceil() as usize + 1;
    let mut grid: Vec<Option<usize>> = vec![None; gw * gh];
    let mut pts: Vec<Point> = Vec::new();
    let mut active: Vec<usize> = Vec::new();
    let mut rng = Rng(seed | 1);
    let gi = |p: Point| -> (usize, usize) {
        (((p.x - b.min_x) / cs) as usize, ((p.y - b.min_y) / cs) as usize)
    };
    // seed points: try several random starting points (multiple components)
    for _ in 0..200 {
        let p = pt(b.min_x + rng.next() * b.width(), b.min_y + rng.next() * b.height());
        if point_in_rings(p, rings) {
            let (x, y) = gi(p);
            if grid[y * gw + x].is_none() {
                grid[y * gw + x] = Some(pts.len());
                active.push(pts.len());
                pts.push(p);
            }
        }
        if pts.len() > 8 {
            break;
        }
    }
    while let Some(&ai) = active.last() {
        if pts.len() > 20_000 {
            break;
        }
        let base = pts[ai];
        let mut found = false;
        for _ in 0..24 {
            let ang = rng.next() * TAU;
            let rad = r * (1.0 + rng.next());
            let p = base + pt(ang.cos(), ang.sin()) * rad;
            if p.x < b.min_x || p.y < b.min_y || p.x > b.max_x || p.y > b.max_y || !point_in_rings(p, rings) {
                continue;
            }
            let (x, y) = gi(p);
            let mut ok = true;
            'outer: for yy in y.saturating_sub(2)..(y + 3).min(gh) {
                for xx in x.saturating_sub(2)..(x + 3).min(gw) {
                    if let Some(j) = grid[yy * gw + xx] {
                        if pts[j].dist(p) < r {
                            ok = false;
                            break 'outer;
                        }
                    }
                }
            }
            if ok {
                grid[y * gw + x] = Some(pts.len());
                active.push(pts.len());
                pts.push(p);
                found = true;
                break;
            }
        }
        if !found {
            active.pop();
        }
    }
    pts
}

/// Nearest-neighbour tour + bounded 2-opt. Edges leaving the region are penalised.
pub fn tsp_tour(pts: &[Point], rings: &[Ring], start: Point) -> Vec<usize> {
    let n = pts.len();
    if n == 0 {
        return vec![];
    }
    let mut used = vec![false; n];
    let mut order = Vec::with_capacity(n);
    let mut cur = (0..n).min_by(|a, b| pts[*a].dist(start).partial_cmp(&pts[*b].dist(start)).unwrap()).unwrap();
    // bucket grid for NN queries
    let b = Rect::of_points(pts.iter());
    let cs = ((b.width() * b.height()) / n as f64).sqrt().max(0.1) * 1.5;
    let gw = (b.width() / cs) as usize + 1;
    let gh = (b.height() / cs) as usize + 1;
    let mut buckets: Vec<Vec<usize>> = vec![vec![]; gw * gh];
    let cell = |p: Point| (((p.x - b.min_x) / cs) as usize).min(gw - 1) + (((p.y - b.min_y) / cs) as usize).min(gh - 1) * gw;
    for (i, p) in pts.iter().enumerate() {
        buckets[cell(*p)].push(i);
    }
    for _ in 0..n {
        used[cur] = true;
        order.push(cur);
        let p = pts[cur];
        let (cx, cy) = ((((p.x - b.min_x) / cs) as isize), (((p.y - b.min_y) / cs) as isize));
        let mut best: Option<(usize, f64)> = None;
        let mut ring = 0isize;
        while ring < (gw.max(gh) as isize + 1) {
            for y in (cy - ring)..=(cy + ring) {
                for x in (cx - ring)..=(cx + ring) {
                    if (y - cy).abs() != ring && (x - cx).abs() != ring {
                        continue;
                    }
                    if x < 0 || y < 0 || x >= gw as isize || y >= gh as isize {
                        continue;
                    }
                    for &j in &buckets[y as usize * gw + x as usize] {
                        if used[j] {
                            continue;
                        }
                        let mut d = p.dist(pts[j]);
                        if d > cs && !segment_inside(rings, p, pts[j]) {
                            d *= 8.0;
                        }
                        if best.map_or(true, |(_, bd)| d < bd) {
                            best = Some((j, d));
                        }
                    }
                }
            }
            if let Some((_, bd)) = best {
                if bd < ring as f64 * cs {
                    break;
                }
            }
            ring += 1;
        }
        match best {
            Some((j, _)) => cur = j,
            None => break,
        }
    }
    // 2-opt with a window (keeps it near-linear)
    let window = 40usize;
    for _pass in 0..3 {
        let mut improved = false;
        for i in 1..order.len().saturating_sub(2) {
            for j in (i + 1)..(i + window).min(order.len() - 1) {
                let (a, bb, c, d) = (pts[order[i - 1]], pts[order[i]], pts[order[j]], pts[order[j + 1]]);
                if a.dist(c) + bb.dist(d) + 1e-9 < a.dist(bb) + c.dist(d) {
                    order[i..=j].reverse();
                    improved = true;
                }
            }
        }
        if !improved {
            break;
        }
    }
    order
}

pub fn stipple(rings: &[Ring], spacing: f64, max_len: f64, f: u8) -> Vec<Run> {
    let area = rings_area(rings);
    let mut r = spacing.max(0.6);
    // keep the point count bounded
    while area / (r * r * 0.8) > 12_000.0 {
        r *= 1.2;
    }
    let pts = poisson_disk(rings, r, 0x9E3779B97F4A7C15);
    if pts.len() < 2 {
        return vec![];
    }
    let b = rings_bounds(rings);
    let order = tsp_tour(&pts, rings, pt(b.min_x, b.min_y));
    let mut runs = Vec::new();
    let mut run: Run = Vec::new();
    let mut last: Option<Point> = None;
    for i in order {
        let p = pts[i];
        if let Some(l) = last {
            if !segment_inside(rings, l, p) {
                match travel_path(rings, l, p) {
                    Some(path) => {
                        for q in running_stitch(&path, max_len, 0.1).into_iter().skip(1) {
                            push(&mut run, q, f);
                        }
                    }
                    None => {
                        if run.len() > 1 {
                            runs.push(std::mem::take(&mut run));
                        } else {
                            run.clear();
                        }
                    }
                }
            } else if l.dist(p) > max_len {
                for q in running_stitch(&[l, p], max_len, 0.1).into_iter().skip(1) {
                    push(&mut run, q, f);
                }
            }
        }
        push(&mut run, p, f);
        last = Some(p);
    }
    if run.len() > 1 {
        runs.push(run);
    }
    runs
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

/// The field of a curved fill: the rows of its mesh gradient, around the
/// points of a freeform gradient, else along the outline.
fn curved_field(rings: &[Ring], p: &FillParams, strength: f64) -> crate::model::FlowField {
    use crate::model::GradientKind;
    let base = -p.angle.to_radians();
    match p.gradient.as_ref() {
        Some(g) if g.kind == GradientKind::Mesh => {
            if let Some(f) = g.mesh.as_ref().and_then(|m| super::fields::mesh_field(rings, m, base)) {
                return f;
            }
        }
        Some(g) if g.kind == GradientKind::Freeform && !g.points.is_empty() => return super::fields::points_field(rings, &g.points, base),
        _ => {}
    }
    super::fields::shape_field(rings, base, strength)
}

/// Where a colour's share falls below this its rows count as open (travel
/// keeps to the edge there).
const MIN_SHARE: f64 = 0.08;

/// A streamline fill along a field, with a density ramp's row distance.
///
/// The colours of a gradient (and the two of a colour blend) share one set
/// of full-density lines: every point of a line is sewn by exactly one
/// colour, picked by an ordered dither across the lines, so each colour
/// takes about its share of the lines and the colours together sew every
/// line once. The density stays even however the colours mix. A colour
/// travels along its line under the parts a later colour sews.
fn streamlines(rings: &[Ring], field: &crate::model::FlowField, p: &FillParams, spacing: f64, density: f64, start: Option<Point>) -> Vec<Run> {
    streamlines_sewn(rings, field, p, spacing, density, start, None)
}

/// Straight rows of a blended gradient or colour blend: streamlines of a
/// field that points along the fill angle everywhere (parallel rows shared
/// by the colours), their needle points staggered like tatami rows.
fn straight_blend(rings: &[Ring], p: &FillParams, spacing: f64, density: f64, start: Option<Point>) -> Vec<Run> {
    let a = p.angle.to_radians();
    let b = rings_bounds(rings);
    let field = crate::model::FlowField { origin: [b.min_x, b.min_y], cell: b.width().max(b.height()).max(1.0), cols: 1, rows: 1, angles: vec![(-a) as f32] };
    let (max_len, staggers) = (p.max_stitch_length, p.staggers);
    // NOVAstitch (module 0, board B96): the lines begin at the shape's edge, a whole number of row distances apart: they
    // are numbered from there (from 0 they could lie halfway between two multiples, and the stagger skip a step)
    let y0 = rings.iter().flatten().map(|q| q.rotate(a).y).fold(f64::INFINITY, f64::min);
    let first = (y0 / spacing).floor();
    let sew = move |pts: &[Point]| -> Vec<Point> {
        let (s0, s1) = (pts[0].rotate(a), pts[pts.len() - 1].rotate(a));
        let y = (s0.y + s1.y) * 0.5;
        let mut row: Run = Vec::new();
        stitch_row(&mut row, y, s0.x.min(s1.x), s0.x.max(s1.x), (first + ((y - y0) / spacing).round()) as i64, max_len, staggers, s1.x >= s0.x, 0);
        row.into_iter().map(|(q, _)| q.rotate(-a)).collect()
    };
    streamlines_sewn(rings, &field, p, spacing, density, start, Some(&sew))
}

#[allow(clippy::too_many_arguments)]
fn streamlines_sewn(rings: &[Ring], field: &crate::model::FlowField, p: &FillParams, spacing: f64, density: f64, start: Option<Point>, sew: Option<&dyn Fn(&[Point]) -> Vec<Point>>) -> Vec<Run> {
    let a = p.angle.to_radians();
    let frame = p.ramp.as_ref().map(|r| RampFrame::new(r, density, a));
    let share = p.gradient.as_ref().map(|g| super::gradient::ShareGrid::new(g, rings, spacing));
    // a colour blend: this layer's ramp and the other layer's opposite one,
    // sewn as one set of lines at their summed density
    let other = p.ramp.as_ref().filter(|r| r.additive && r.group.is_some() && share.is_none()).map(|r| crate::model::DensityRamp { reverse: !r.reverse, ..r.clone() });
    let other_frame = other.as_ref().map(|r| RampFrame::new(r, density, a));
    // the full row distance (all colours together)
    let row = move |q: Point| {
        let y = q.rotate(a).y;
        match (frame, other_frame) {
            (Some(f), Some(g)) => 1.0 / (1.0 / f.spacing(y) + 1.0 / g.spacing(y)),
            (Some(f), None) => f.spacing(y),
            _ => spacing,
        }
    };
    // this colour's share of the lines
    let mine = |q: Point| match (&share, frame, other_frame) {
        (Some(s), _, _) => s.at(q),
        (None, Some(f), Some(_)) => row(q) / f.spacing(q.rotate(a).y),
        _ => 1.0,
    };
    // the blend's first colour fades out (it is sewn first)
    let blend_layer = usize::from(p.ramp.as_ref().is_some_and(|r| r.reverse));
    let pick = |q: Point, tau: f64| match &share {
        Some(s) => s.colour(q, tau),
        None => {
            let first = if blend_layer == 0 { mine(q) } else { 1.0 - mine(q) };
            usize::from(tau >= first)
        }
    };
    let shared = share.is_some() || other_frame.is_some();
    // travel never on the colours sewn before this one (it would lie on top
    // of them): under later colours or over its own it hardly shows; the
    // order of the lines keeps it off its own sewn lines where it can
    let travel = |q: Point| share.as_ref().is_none_or(|s| 1.0 - s.at(q) - s.later_at(q) <= 0.4);
    // open rows (this colour's row distance over the normal one): travel keeps to the edge there
    let open = |q: Point| row(q) / mine(q).max(MIN_SHARE) / spacing.max(0.05);
    // the shared lines depend on the shape, the field and the full row
    // distance only (a blend's two ramps add up the same either way round)
    let lines_key = shared.then(|| {
        use std::hash::{Hash, Hasher};
        let mut h = std::collections::hash_map::DefaultHasher::new();
        for ring in rings {
            ring.len().hash(&mut h);
            for q in ring {
                (q.x.to_bits(), q.y.to_bits()).hash(&mut h);
            }
        }
        (field.origin[0].to_bits(), field.origin[1].to_bits(), field.cell.to_bits(), field.cols, field.rows).hash(&mut h);
        field.angles.iter().for_each(|x| x.to_bits().hash(&mut h));
        (spacing.to_bits(), density.to_bits(), a.to_bits(), share.is_some(), other_frame.is_some()).hash(&mut h);
        let ramp = p.ramp.as_ref().map(|r| crate::model::DensityRamp { reverse: r.reverse && other_frame.is_none(), ..r.clone() });
        serde_json::to_string(&ramp).unwrap_or_default().hash(&mut h);
        h.finish()
    });
    let o = super::inkfills::FlowOpts {
        lines_key,
        sep: (frame.is_some() || shared).then_some(&row as &dyn Fn(Point) -> f64),
        pick: shared.then_some(&pick as &dyn Fn(Point, f64) -> usize),
        layer: p.gradient.as_ref().map_or(blend_layer, |g| g.layer as usize),
        // a gradient's layers are sewn in order; a blend's may be reordered
        hide_later: share.is_some(),
        travel: share.is_some().then_some(&travel as &dyn Fn(Point) -> bool),
        sew,
        angle: a,
        open: (frame.is_some() || shared).then_some(&open as &dyn Fn(Point) -> f64),
        ..Default::default()
    };
    super::inkfills::flow_ex(rings, field, spacing, p.max_stitch_length, p.travel_length, start, &o, 0)
}

#[allow(clippy::too_many_arguments)]
pub fn fill(
    paths: &[SubPath],
    p: &FillParams,
    extra_pull: f64,
    density: f64,
    force_underlay: bool,
    underlay_density: f64,
    start: Option<Point>,
    end: Option<Point>,
) -> Vec<Run> {
    let fabric = crate::model::FabricProfile { pull_comp: extra_pull, density_scale: density, force_underlay, underlay_density, ..crate::model::Fabric::Cotton.profile() };
    fill_on(paths, p, &fabric, start, end)
}

/// Join runs one after another by travelling inside the shape where it can
/// (a jump where it cannot); the travel takes `flag`.
pub(crate) fn chain(rings: &[Ring], runs: Vec<Run>, travel_len: f64, flag: u8) -> Vec<Run> {
    chain_by(runs, travel_len, flag, |a, b| travel_path(rings, a, b))
}

/// NOVAstitch (module 0, board B184/B185, rev 2690/2691): [`travel_path`] for a fill with pull compensation. An end of a
/// lengthened row lies outside the drawn outline and, more than 0.5 mm out, no way led there from the underlay, the start
/// or the end point: the way goes by the row's drawn end. Without compensation: `travel_path`.
fn join_path(rings: &[Ring], p: &FillParams, a: Point, b: Point) -> Option<Vec<Point>> {
    let tatami = !matches!(p.method, FillMethod::Guided) && p.pull_comp_pct > 0.0;
    if !(p.pull_comp > 0.0 || tatami) {
        return travel_path(rings, a, b);
    }
    let angle = p.angle.to_radians();
    let on_outline = |q: Point| -> Point {
        // (the row first: across a narrow notch its lengthened end lies in the shape, on the other side)
        let at = q.rotate(angle);
        let pct = p.pull_comp_pct.clamp(0.0, 1.0);
        let row = scanline(&rotate_rings(rings, angle), at.y).into_iter().find_map(|(x0, x1)| {
            let ext = p.pull_comp.max(0.0) + pct * (x1 - x0);
            if (at.x - (x0 - ext)).abs() < 1e-6 { Some(x0) } else if (at.x - (x1 + ext)).abs() < 1e-6 { Some(x1) } else { None }
        });
        match row {
            Some(x) => pt(x, at.y).rotate(-angle),
            None if point_in_rings(q, rings) || dist_to_boundary(rings, q) < 1e-3 => q,
            None => nearest_on_outline(rings, q),
        }
    };
    let (a1, b1) = (on_outline(a), on_outline(b));
    let mut path = travel_path(rings, a1, b1)?;
    if a1 != a {
        path.insert(0, a);
    }
    if b1 != b {
        path.push(b);
    }
    Some(path)
}

fn chain_by(runs: Vec<Run>, travel_len: f64, flag: u8, way: impl Fn(Point, Point) -> Option<Vec<Point>>) -> Vec<Run> {
    let mut out: Vec<Run> = Vec::new();
    for r in runs.into_iter().filter(|r| !r.is_empty()) {
        if let Some(last) = out.last_mut() {
            let (a, b) = (last[last.len() - 1].0, r[0].0);
            if let Some(path) = way(a, b) {
                for q in resample_max(&path, travel_len.max(0.5)).into_iter().skip(1) {
                    push(last, q, flag);
                }
                for &(q, f) in &r {
                    push(last, q, f);
                }
                continue;
            }
        }
        out.push(r);
    }
    out
}

/// Edge run: a running stitch around every ring (the outline first), each
/// starting where it comes nearest the previous position.
fn edge_run(rings: &[Ring], stitch_len: f64, start: Option<Point>, f: u8) -> Vec<Run> {
    let mut pos = start;
    let mut out = Vec::new();
    for ring in rings.iter().filter(|r| r.len() >= 3) {
        let k = pos.map_or(0, |p| (0..ring.len()).min_by(|&a, &b| ring[a].dist(p).partial_cmp(&ring[b].dist(p)).unwrap()).unwrap_or(0));
        let mut pts: Vec<Point> = ring[k..].iter().chain(ring[..k].iter()).copied().collect();
        pts.push(pts[0]);
        let run: Run = running_stitch(&pts, stitch_len.max(1.0), 0.1).into_iter().map(|q| (q, f)).collect();
        pos = run.last().map(|x| x.0);
        out.push(run);
    }
    out
}

/// A fill with its underlay on a fabric (the fabric's compensation, density
/// and auto underlay rules).
pub fn fill_on(paths: &[SubPath], p: &FillParams, fabric: &crate::model::FabricProfile, start: Option<Point>, end: Option<Point>) -> Vec<Run> {
    fill_on_ends(paths, p, fabric, start, end, false)
}

/// A fill; `user_start`: the start is one the user set (NOVAstitch, «b parte 3»), so the
/// first stitch is exactly there when it lies in the shape: straight stitches under the
/// fill from it to where the rows begin, the underlay, then the rows (not from where the
/// underlay ended). Without it, as before (the start is only a hint of where to begin).
pub fn fill_on_ends(paths: &[SubPath], p: &FillParams, fabric: &crate::model::FabricProfile, start: Option<Point>, end: Option<Point>, user_start: bool) -> Vec<Run> {
    // the cross stitch: its first cross nearest the user's S, its last nearest E
    let ends = if user_start && p.method == FillMethod::Cross { start.map(|s| (s, end)) } else { None };
    USER_ENDS.with(|c| c.set(ends));
    let runs = fill_on_inner(paths, p, fabric, start, end, user_start);
    USER_ENDS.with(|c| c.set(None));
    runs
}

fn fill_on_inner(paths: &[SubPath], p: &FillParams, fabric: &crate::model::FabricProfile, start: Option<Point>, end: Option<Point>, user_start: bool) -> Vec<Run> {
    let mut rings = fill_rings(paths);
    let original = rings.clone();
    // Ink/Stitch "expand": the shape grows (or shrinks) before it is filled
    if p.expand.abs() > 1e-6 && !rings.is_empty() {
        let grown = offset_rings(&rings, p.expand, offset_resolution(&rings));
        if !grown.is_empty() {
            rings = grown;
        }
    }
    if rings.is_empty() {
        return vec![];
    }
    // NOVAstitch (module 0, contract rev 2261, item 3): an E on the drawn outline of a grown fill
    // (`expand`) is on its sewn edge: there, not on a piece of the edge row run back to the drawn
    // outline and a step in (b, item 3, rectangles: 1.5 mm along the edge, 0.34 mm back)
    let end = match end {
        Some(e) if p.expand > 1e-6 && dist_to_boundary(&original, e) <= ON_DRAWN_OUTLINE => Some(nearest_on_outline(&rings, e)),
        e => e,
    };
    // Ink/Stitch sews a shape island by island (an outline with its holes):
    // underlay, then top, of the island nearest the start first, each
    // ending where the next island comes nearest (`FillStitch.to_stitch_groups`)
    let per_island = matches!(p.method, FillMethod::Tatami | FillMethod::Contour | FillMethod::Spiral | FillMethod::Circular | FillMethod::Guided)
        && p.gradient.is_none()
        && p.ramp.is_none()
        && p.tartan.is_none();
    let mut parts = if per_island { islands(&rings) } else { vec![] };
    // the cross stitch keeps its own rule for the start (the nearest cross first).
    // NOVAstitch (rule 1922): a start on the outline is in the shape, on every side
    // (point_in_rings alone is false on half of it: the bottom and right edges)
    let keep = |part: &[Ring], at: Option<Point>| user_start && p.method != FillMethod::Cross && at.is_some_and(|s| point_in_rings(s, part) || dist_to_boundary(part, s) <= 1e-3);
    if parts.len() <= 1 {
        OBJECT_END.with(|c| c.set(end.is_some()));
        let r = if keep(&rings, start) {
            fill_part_from(&rings, &rings, &original, p, fabric, start.unwrap(), end)
        } else {
            fill_part(&rings, &rings, &original, p, fabric, start, end, Part::Both)
        };
        OBJECT_END.with(|c| c.set(false));
        return r;
    }
    let key = |part: &Vec<Ring>| match start {
        Some(s) if point_in_rings(s, part) => 0.0,
        Some(s) => dist_to_boundary(part, s),
        None => rings_bounds(part).min_x,
    };
    parts.sort_by(|a, b| key(a).partial_cmp(&key(b)).unwrap_or(std::cmp::Ordering::Equal));
    let mut runs: Vec<Run> = Vec::new();
    let mut pos = start;
    for i in 0..parts.len() {
        let part_end = if i + 1 < parts.len() { Some(nearest_point_to(&parts[i], &parts[i + 1])) } else { end };
        OBJECT_END.with(|c| c.set(i + 1 == parts.len() && end.is_some()));
        let r = if i == 0 && keep(&parts[0], start) {
            fill_part_from(&parts[0], &rings, &original, p, fabric, start.unwrap(), part_end)
        } else {
            fill_part(&parts[i], &rings, &original, p, fabric, pos, part_end, Part::Both)
        };
        if let Some(&(l, _)) = r.last().and_then(|r| r.last()) {
            pos = Some(l);
        }
        runs.extend(r);
    }
    OBJECT_END.with(|c| c.set(false));
    runs
}

/// NOVAstitch (module 0, contract rev 2261, item 3): within this of the drawn outline (mm), an E
/// is on it.
const ON_DRAWN_OUTLINE: f64 = 0.05;

/// The point of the outline of `rings` nearest `p`.
fn nearest_on_outline(rings: &[Ring], p: Point) -> Point {
    let mut best = (f64::INFINITY, p);
    for r in rings {
        for k in 0..r.len() {
            let (u, v) = (r[k], r[(k + 1) % r.len()]);
            let e = v - u;
            let l2 = e.length_sq();
            let t = if l2 > 1e-18 { ((p - u).dot(e) / l2).clamp(0.0, 1.0) } else { 0.0 };
            let q = u + e * t;
            if q.dist(p) < best.0 {
                best = (q.dist(p), q);
            }
        }
    }
    best.1
}

/// The point of `a`'s outline nearest `b` (shapely `nearest_points(a, b)[0]`).
fn nearest_point_to(a: &[Ring], b: &[Ring]) -> Point {
    let near = |p: Point, rings: &[Ring]| -> (f64, Point) {
        let mut best = (f64::INFINITY, p);
        for r in rings {
            for k in 0..r.len() {
                let (u, v) = (r[k], r[(k + 1) % r.len()]);
                let e = v - u;
                let l2 = e.length_sq();
                let t = if l2 > 1e-18 { ((p - u).dot(e) / l2).clamp(0.0, 1.0) } else { 0.0 };
                let q = u + e * t;
                if q.dist(p) < best.0 {
                    best = (q.dist(p), q);
                }
            }
        }
        best
    };
    let mut best = (f64::INFINITY, a.first().and_then(|r| r.first()).copied().unwrap_or(Point::ZERO));
    for p in a.iter().flatten() {
        let (d, _) = near(*p, b);
        if d < best.0 {
            best = (d, *p);
        }
    }
    for q in b.iter().flatten() {
        let (d, on_a) = near(*q, a);
        if d < best.0 {
            best = (d, on_a);
        }
    }
    best.1
}

/// Which runs of a part to make (NOVAstitch, «b parte 3»).
#[derive(Clone, Copy, PartialEq, Eq)]
enum Part {
    /// The underlay, then the top (as always).
    Both,
    /// The top only.
    Top,
    /// The underlay only.
    Underlay,
}

/// A part with the user's start `s` in it («b parte 3»): `s`, then the rows from the row end
/// chosen for `s`, and to the end as before. NOVAstitch (module 0, contract rev 2261, item 3):
/// the underlay goes first, from `s`, and ends where the rows begin; the rows then start there,
/// without their own way from `s` (before: the underlay began where the rows begin and ended
/// anywhere, and the thread went back to them under the fill; b, item 3).
fn fill_part_from(rings: &[Ring], whole: &[Ring], original: &[Ring], p: &FillParams, fabric: &crate::model::FabricProfile, s: Point, end: Option<Point>) -> Vec<Run> {
    let mut top = fill_part(rings, whole, original, p, fabric, Some(s), end, Part::Top);
    let Some(&(first, _)) = top.first().and_then(|r| r.first()) else { return top };
    // where the rows begin: past the top's own way from `s` (a cover stitch followed by another;
    // a lone one at `s` is no row)
    let cover = |q: &(Point, u8)| q.1 & flags::TRAVEL == 0;
    let flat: Vec<(Point, u8)> = top.iter().flatten().copied().collect();
    let begin = flat.windows(2).find(|w| cover(&w[0]) && cover(&w[1])).map_or(first, |w| w[0].0);
    let mut under = fill_part(rings, whole, original, p, fabric, Some(s), Some(begin), Part::Underlay);
    if !under.is_empty() {
        // the underlay took the thread to the rows: the top's way from `s` goes
        while let Some(r) = top.first_mut() {
            let k = r.iter().position(|q| q.0 == begin).unwrap_or(r.len());
            r.drain(..k);
            if !r.is_empty() {
                break;
            }
            top.remove(0);
        }
        // and on from the underlay's end into the rows, whose first stitch stays theirs (a cover
        // stitch: `chain` would sew it as the end of a travel)
        if let (Some(last), false) = (under.last_mut(), top.is_empty()) {
            if let Some(&(a, _)) = last.last() {
                let r = top.remove(0);
                if let Some(path) = join_path(rings, p, a, r[0].0) {
                    let way = resample_max(&path, p.travel_length.max(0.5));
                    for &q in way.iter().skip(1).take(way.len().saturating_sub(2)) {
                        push(last, q, flags::TRAVEL);
                    }
                }
                for &(q, f) in &r {
                    push(last, q, f);
                }
            }
        }
    }
    let mut runs: Vec<Run> = vec![vec![(s, flags::TRAVEL)]];
    runs.extend(under);
    runs.extend(top);
    let mut out = chain_by(runs, p.travel_length, flags::TRAVEL, |a, b| join_path(rings, p, a, b));
    way_in_under_the_rows(&mut out, rings, p, fabric.cover_margin);
    out
}

/// NOVAstitch (module 0, contract rev 2294): the way in from the user's S (the travel the run begins
/// with) goes inside the shape, at least `cover_margin` in from its drawn outline, under the rows that
/// cover it, where it ran nearer the edge (b, rectangles «com'è»: 17.9 mm along the top edge, in sight).
/// Only its ends, from S in and out to where the sewing begins, may lie nearer. `cover_margin`: the
/// contract's «margine nei riempimenti» (rev 1951), the design's `nova.optimizer.fillMargin`
/// (`FabricProfile::cover_margin`; 1 mm when the design does not say one).
fn way_in_under_the_rows(out: &mut [Run], rings: &[Ring], p: &FillParams, cover_margin: f64) {
    let Some(run) = out.first_mut() else { return };
    let Some(k) = run.iter().position(|q| q.1 & flags::TRAVEL == 0) else { return };
    if k < 2 {
        return;
    }
    // to its last stitch: where the sewing begins (`chain` leaves a run's first stitch the travel's end)
    let (s, t) = (run[0].0, run[k - 1].0);
    // the drawn outline less the margin and a little more (the rings are grown by `expand`)
    let inner = offset_rings(rings, -(cover_margin + WAY_IN_SLACK + p.expand.max(0.0)), offset_resolution(rings));
    if inner.is_empty() {
        return;
    }
    let onto = |q: Point| if point_in_rings(q, &inner) { q } else { nearest_on_outline(&inner, q) };
    let (s1, t1) = (onto(s), onto(t));
    let Some(path) = travel_path(&inner, s1, t1) else { return };
    let mut way = vec![s];
    way.extend(path);
    way.push(t);
    way.dedup_by(|a, b| a.dist(*b) < 1e-6);
    // mm of a way nearer the drawn outline than the margin, by distance (a point on the inset outline
    // is in or out of it by the side it lies on: rev 2302, the reverse order's rectangle)
    let margin = cover_margin + p.expand.max(0.0);
    let near = |w: &[Point]| -> f64 {
        let mut l = 0.0;
        for x in w.windows(2) {
            let n = ((x[0].dist(x[1]) / 0.1).ceil() as usize).max(1);
            for j in 0..n {
                let q = x[0].lerp(x[1], (j as f64 + 0.5) / n as f64);
                if !point_in_rings(q, rings) || dist_to_boundary(rings, q) < margin - 1e-9 {
                    l += x[0].dist(x[1]) / n as f64;
                }
            }
        }
        l
    };
    let old: Vec<Point> = run[..k].iter().map(|q| q.0).collect();
    if near(&way) >= near(&old) - WAY_IN_GAIN || !way.windows(2).all(|x| segment_inside(rings, x[0], x[1])) {
        return;
    }
    let f = run[1].1;
    let mut new: Run = Vec::new();
    push(&mut new, s, run[0].1);
    for q in resample_max(&way, p.travel_length.max(0.5)).into_iter().skip(1) {
        push(&mut new, q, f);
    }
    new.extend_from_slice(&run[k..]);
    *run = new;
}

/// NOVAstitch (module 0, contract rev 2294): the way in runs this much farther in than the cover margin (mm):
/// the inset outline is drawn with chords, which cut its rounded corners nearer the edge, and the
/// optimizer measures the margin on sampled points.
const WAY_IN_SLACK: f64 = 0.1;

/// NOVAstitch (module 0, contract rev 2294): the way in is changed only when it lies this much less
/// near the edge (mm).
const WAY_IN_GAIN: f64 = 0.1;

/// One island of a fill (or the whole shape): its underlay, then its top.
/// `whole`: the whole shape (the underlay is chosen by its size).
#[allow(clippy::too_many_arguments)]
fn fill_part(rings: &[Ring], whole: &[Ring], original: &[Ring], p: &FillParams, fabric: &crate::model::FabricProfile, start: Option<Point>, end: Option<Point>, part: Part) -> Vec<Run> {
    let (extra_pull, density, underlay_density) = (fabric.pull_comp, fabric.density_scale, fabric.underlay_density);
    let mut runs: Vec<Run> = Vec::new();
    let spacing = (p.row_spacing * density).max(0.1);
    // a gradient's underlay is sewn once, by its first layer
    let plan = super::underlay::fill_underlay(whole, p, fabric);
    let underlay_on = part != Part::Top && !plan.is_empty() && p.gradient.as_ref().map_or(true, |g| g.layer == 0) && p.tartan.as_ref().map_or(true, |t| t.layer == 0);
    if underlay_on && matches!(p.method, FillMethod::Tatami | FillMethod::Radial | FillMethod::Contour | FillMethod::Spiral | FillMethod::Meander | FillMethod::Guided | FillMethod::Circular | FillMethod::Flow | FillMethod::Curved | FillMethod::Tartan) {
        let res = offset_resolution(&rings);
        let inset = if p.underlay_inset > 0.0 { offset_rings(rings, -p.underlay_inset, res) } else { rings.to_vec() };
        if !inset.is_empty() {
            // edge run first (an edge run under tatami), then the tatami passes
            SKIP_LAST.with(|c| c.set(p.underlay_skip_last));
            NO_UNDERPATH.with(|c| c.set(!p.underpath));
            // a tatami's underlay goes one way like its rows
            ONE_WAY.with(|c| c.set(p.tatami_route == crate::model::TatamiRoute::OneWay && p.method == FillMethod::Tatami));
            let mut ul: Vec<Run> = Vec::new();
            if plan.edge {
                ul.extend(edge_run(&inset, p.underlay_stitch_length.min(3.0), start, flags::UNDERLAY));
            }
            // NOVAstitch (module 0, contract rev 2261, item 3): the underlay alone (`Part::Underlay`,
            // before rows chosen for the user's S) ends at `end`, where those rows begin
            let n_pass = plan.passes.len();
            for (k, a) in plan.passes.iter().enumerate() {
                let from = ul.last().and_then(|r| r.last()).map(|x| x.0).or(start);
                let pass_end = if part == Part::Underlay && k + 1 == n_pass { end } else { None };
                ul.extend(tatami(
                    &inset,
                    p.angle + a,
                    (p.underlay_spacing * underlay_density).max(0.3),
                    0.0,
                    false,
                    p.underlay_stitch_length,
                    1,
                    0.0,
                    p.travel_length,
                    from,
                    pass_end,
                    None,
                    flags::UNDERLAY,
                ));
            }
            SKIP_LAST.with(|c| c.set(false));
            ONE_WAY.with(|c| c.set(false));
            runs.extend(chain(&rings, ul, p.travel_length, flags::UNDERLAY));
        }
    }
    if part == Part::Underlay {
        return runs;
    }
    let top_start = runs.last().and_then(|r| r.last()).map(|x| x.0).or(start);
    // gradients and density ramps need rows: other fills fall back to tatami
    let method = if (p.gradient.is_some() || p.ramp.is_some()) && !matches!(p.method, FillMethod::Tatami | FillMethod::Flow | FillMethod::Curved) {
        FillMethod::Tatami
    } else {
        p.method
    };
    CENTER_OUT.with(|c| c.set(p.center_out && method == FillMethod::Tatami));
    ONE_WAY.with(|c| c.set(p.tatami_route == crate::model::TatamiRoute::OneWay && method == FillMethod::Tatami));
    SKIP_LAST.with(|c| c.set(p.skip_last && method == FillMethod::Tatami));
    NO_UNDERPATH.with(|c| c.set(!p.underpath));
    GAP_ROWS.with(|c| c.set(if method == FillMethod::Tatami { p.gap_fill_rows.div_ceil(2) * 2 } else { 0 }));
    PULL_PCT.with(|c| c.set(if method == FillMethod::Tatami { p.pull_comp_pct.clamp(0.0, 1.0) } else { 0.0 }));
    let random = if method == FillMethod::Meander || method == FillMethod::Cross { 0.0 } else { p.random_length };
    // NOVAstitch (module n): a tatami's variety (absent: Filum's rows)
    let var = if method == FillMethod::Tatami {
        variety::Variety::new(&p.length_pattern, &p.offset_pattern, p.length_range, p.offset_range, fill_stitch_len(p.max_stitch_length), p.staggers, p.seed)
    } else {
        None
    };
    VARIETY.with(|v| *v.borrow_mut() = var);
    let top = super::running::with_line_random(random, p.seed, || match method {
        FillMethod::Tatami if p.carve != crate::model::CarvePattern::None && p.gradient.is_none() => {
            // the pattern in the row frame, centred on the shape
            let a = p.angle.to_radians();
            let b = rings_bounds(&rotate_rings(&rings, a));
            let carve = Carve { pattern: p.carve, size: p.carve_size, centre: pt((b.min_x + b.max_x) / 2.0, (b.min_y + b.max_y) / 2.0) };
            CARVE.with(|c| c.set(Some(carve)));
            let r = tatami_ramp(
                &rings,
                p.angle,
                spacing,
                if p.end_row_spacing > 0.0 { p.end_row_spacing * density } else { 0.0 },
                p.gradient_density,
                p.max_stitch_length,
                p.staggers,
                p.pull_comp + extra_pull * 0.5,
                p.travel_length,
                top_start,
                end,
                None,
                p.ramp.as_ref().map(|r| (r, density)),
                0,
            );
            CARVE.with(|c| c.set(None));
            r
        }
        // a blended gradient in straight rows
        // (and a colour blend: its two colours share the rows)
        FillMethod::Tatami
            if p.gradient.as_ref().is_some_and(|g| g.mix == crate::model::GradientMix::Blend) || (p.gradient.is_none() && p.ramp.as_ref().is_some_and(|r| r.additive && r.group.is_some())) =>
        {
            straight_blend(&rings, p, spacing, density, top_start)
        }
        FillMethod::Cross => super::decor::cross_full_ex(
            &rings,
            p.angle,
            p.cross_size,
            p.cross_coverage,
            p.cross_kind,
            p.cross_grid_canvas,
            p.cross_offset,
            p.cross_flip,
            p.cross_threads,
            p.travel_length,
            top_start,
            &super::decor::CrossOpts { size_y: p.cross_size_y, dense: p.cross_dense, max_len: p.cross_max_length, ends: USER_ENDS.with(|c| c.get()) },
            0,
        ),
        FillMethod::Tatami => tatami_ramp(
            &rings,
            p.angle,
            spacing,
            if p.end_row_spacing > 0.0 { p.end_row_spacing * density } else { 0.0 },
            p.gradient_density,
            p.max_stitch_length,
            p.staggers,
            p.pull_comp + extra_pull * 0.5,
            p.travel_length,
            top_start,
            end,
            p.gradient.as_ref(),
            p.ramp.as_ref().map(|r| (r, density)),
            0,
        ),
        FillMethod::Contour => contour_ex(&rings, spacing, p.max_stitch_length, false, false, p.clockwise, top_start, 0),
        FillMethod::Spiral => contour_ex(&rings, spacing, p.max_stitch_length, true, p.contour_double, p.clockwise, top_start, 0),
        FillMethod::Radial => radial(&rings, p.center, spacing, p.max_stitch_length, 0),
        FillMethod::Hilbert => hilbert(&rings, spacing, p.max_stitch_length, 0),
        FillMethod::Stipple => stipple(&rings, spacing, p.max_stitch_length, 0),
        FillMethod::Meander => super::inkfills::meander_ex(
            &rings,
            p.meander_pattern,
            p.meander_tile.as_deref().and_then(super::meander_tiles::tile),
            p.meander_scale,
            p.angle,
            p.smoothness,
            p.max_stitch_length,
            p.travel_length,
            p.seed,
            top_start,
            end,
            &super::inkfills::MeanderOpts {
                aspect: p.meander_aspect,
                zigzag: (p.meander_zigzag > 0.0).then_some((p.meander_zigzag, p.meander_zigzag_width)),
                clip: p.meander_clip.then_some(original),
            },
            0,
        ),
        // parallel offset / buffer: streamlines along the guide's direction
        FillMethod::Guided if p.guided_strategy != crate::model::GuidedStrategy::Copy && p.guide.is_some() => {
            let gpts = p.guide.as_ref().unwrap().flatten(0.1);
            match super::fields::guide_field(&rings, &gpts, p.guided_strategy == crate::model::GuidedStrategy::Buffer) {
                Some(field) => streamlines(&rings, &field, p, spacing, density, top_start),
                None => tatami(&rings, p.angle, spacing, 0.0, false, p.max_stitch_length, p.staggers, p.pull_comp, p.travel_length, top_start, end, None, 0),
            }
        }
        FillMethod::Guided => p
            .guide
            .as_ref()
            .and_then(|g| {
                super::inkfills::guided(&rings, g, spacing, p.max_stitch_length, p.staggers, p.pull_comp + extra_pull * 0.5, p.travel_length, top_start, end, 0)
            })
            .unwrap_or_else(|| {
                tatami(&rings, p.angle, spacing, 0.0, false, p.max_stitch_length, p.staggers, p.pull_comp + extra_pull * 0.5, p.travel_length, top_start, end, None, 0)
            }),
        // the picture's flow; without one the rows follow the shape
        FillMethod::Flow => match p.flow.as_ref().filter(|f| f.is_usable()) {
            Some(field) => streamlines(&rings, field, p, spacing, density, top_start),
            // a gradient: the rows follow its colour bands (or cross them)
            None => {
                let field = p.gradient.as_ref().and_then(|g| super::fields::colour_field(&rings, g, -p.angle.to_radians(), p.flow_across)).unwrap_or_else(|| curved_field(&rings, p, 1.0));
                streamlines(&rings, &field, p, spacing, density, top_start)
            }
        },
        FillMethod::Curved => streamlines(&rings, &curved_field(&rings, p, p.curve), p, spacing, density, top_start),
        // after an underlay (which ends at the outline) the spiral runs outside-in,
        // so no travel line crosses the open spiral rows
        FillMethod::Circular => super::inkfills::circular(
            &rings,
            p.center,
            spacing,
            if p.end_row_spacing > 0.0 { p.end_row_spacing * density } else { 0.0 },
            p.max_stitch_length,
            p.travel_length,
            p.underpath,
            p.angle.to_radians(),
            top_start,
            end,
            0,
        ),
        FillMethod::Tartan => super::tartan::tartan(&rings, p, &p.tartan.clone().unwrap_or_default(), spacing, top_start, 0),
    });
    CENTER_OUT.with(|c| c.set(false));
    VARIETY.with(|v| *v.borrow_mut() = None);
    ONE_WAY.with(|c| c.set(false));
    SKIP_LAST.with(|c| c.set(false));
    PULL_PCT.with(|c| c.set(0.0));
    NO_UNDERPATH.with(|c| c.set(false));
    GAP_ROWS.with(|c| c.set(0));
    // running-style fills: the path repeated and bean-stitched (Ink/Stitch)
    let top: Vec<Run> = if matches!(method, FillMethod::Meander | FillMethod::Circular | FillMethod::Contour | FillMethod::Spiral) && (p.repeats > 1 || p.bean_repeats > 0) {
        top.into_iter()
            .map(|r| {
                let pts: Vec<Point> = r.iter().map(|x| x.0).collect();
                let pts = super::running::repeat_path(&pts, p.repeats.max(1));
                let pts = super::running::bean_stitch(&pts, p.bean_repeats);
                pts.into_iter().map(|q| (q, 0u8)).collect()
            })
            .collect()
    } else {
        top
    };
    // join underlay end with top start by travelling inside the shape
    if let (Some(last_run), Some(first_top)) = (runs.last_mut(), top.first()) {
        if let (Some(&(a, _)), Some(&(b, _))) = (last_run.last(), first_top.first()) {
            if let Some(path) = join_path(rings, p, a, b) {
                for q in running_stitch(&path, p.travel_length, 0.1).into_iter().skip(1) {
                    push(last_run, q, flags::TRAVEL);
                }
                let mut it = top.into_iter();
                let first = it.next().unwrap();
                for (q, f) in first {
                    push(last_run, q, f);
                }
                runs.extend(it);
                return finish_unless_cross(runs, &rings, end, p);
            }
        }
    }
    runs.extend(top);
    finish_unless_cross(runs, &rings, end, p)
}

/// To the end point as below; not a cross stitch with the user's ends (NOVAstitch, «b parte 3»):
/// its last cross is the one nearest E, and no straight stitch may show.
fn finish_unless_cross(runs: Vec<Run>, rings: &[Ring], end: Option<Point>, p: &FillParams) -> Vec<Run> {
    if p.method == FillMethod::Cross && USER_ENDS.with(|c| c.get()).is_some() {
        return runs;
    }
    finish_at(runs, end, p.travel_length, |a, b| join_path(rings, p, a, b))
}

/// Ink/Stitch "fill end" command: finish exactly at the end point, travelling inside the shape.
fn finish_at(mut runs: Vec<Run>, end: Option<Point>, travel: f64, way: impl Fn(Point, Point) -> Option<Vec<Point>>) -> Vec<Run> {
    let (Some(e), Some(last)) = (end, runs.last_mut()) else { return runs };
    let Some(&(from, _)) = last.last() else { return runs };
    if from.dist(e) < 0.3 {
        return runs;
    }
    if let Some(path) = way(from, e) {
        for q in running_stitch(&path, travel, 0.1).into_iter().skip(1) {
            push(last, q, flags::TRAVEL);
        }
    }
    runs
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_row_ends_whatever_the_stitch_length() {
        for len in [0.0, -0.5, f64::NAN] {
            let mut out: Run = Vec::new();
            stitch_row(&mut out, 0.0, 0.0, 100.0, 0, len, 4, true, 0);
            // Ink/Stitch's floor: at least 0.1 mm per stitch
            assert!(out.len() <= 1003, "{len}: {} points", out.len());
            assert!((out.last().unwrap().0.x - 100.0).abs() < 1e-9, "{len}: row reaches its end");
        }
    }

    fn square(s: f64) -> SubPath {
        SubPath::polyline(&[pt(0.0, 0.0), pt(s, 0.0), pt(s, s), pt(0.0, s)], true)
    }

    fn donut() -> Vec<SubPath> {
        let circle = |r: f64| {
            let pts: Vec<Point> = (0..64).map(|i| {
                let a = i as f64 / 64.0 * TAU;
                pt(20.0 + r * a.cos(), 20.0 + r * a.sin())
            }).collect();
            SubPath::polyline(&pts, true)
        };
        vec![circle(15.0), circle(6.0)]
    }

    #[test]
    fn density_ramp_along_a_vector() {
        // a 40 mm square, rows across; dense at the top, open at the bottom
        let sq = vec![vec![pt(0.0, 0.0), pt(40.0, 0.0), pt(40.0, 40.0), pt(0.0, 40.0)]];
        let ramp = crate::model::DensityRamp { from: [20.0, 0.0], to: [20.0, 40.0], dense: 0.3, sparse: 3.0, ..Default::default() };
        let runs = tatami_ramp(&sq, 0.0, 0.3, 0.0, false, 3.0, 4, 0.0, 2.5, None, None, None, Some((&ramp, 1.0)), 0);
        let ys: Vec<f64> = runs.iter().flatten().map(|(p, _)| p.y).collect();
        let top = ys.iter().filter(|y| **y < 20.0).count();
        let bottom = ys.len() - top;
        assert!(top > 2 * bottom, "dense half {top} vs open half {bottom}");
        // reversed: the other way round
        let rev = crate::model::DensityRamp { reverse: true, ..ramp.clone() };
        let runs = tatami_ramp(&sq, 0.0, 0.3, 0.0, false, 3.0, 4, 0.0, 2.5, None, None, None, Some((&rev, 1.0)), 0);
        let ys: Vec<f64> = runs.iter().flatten().map(|(p, _)| p.y).collect();
        assert!(ys.iter().filter(|y| **y < 20.0).count() * 2 < ys.len());
        // profiles: dense in the middle
        assert!(crate::model::RampProfile::Middle.at(0.5) < 0.01 && crate::model::RampProfile::Middle.at(0.0) > 0.99);
    }

    /// A 40 mm square with a gently bending direction field.
    fn flow_square() -> (SubPath, crate::model::FlowField) {
        let sq = SubPath::polyline(&[pt(0.0, 0.0), pt(40.0, 0.0), pt(40.0, 40.0), pt(0.0, 40.0)], true);
        let mut angles = Vec::new();
        for _ in 0..10 {
            for x in 0..10 {
                angles.push(x as f32 * 0.05);
            }
        }
        (sq, crate::model::FlowField { origin: [0.0, 0.0], cell: 4.0, cols: 10, rows: 10, angles })
    }

    #[test]
    fn flow_gradient_layers_share_the_lines() {
        let (sq, field) = flow_square();
        let layer = |l: u32| {
            let g = GradientParams { from: [0.0, 20.0], to: [40.0, 20.0], layer: l, group: "g".into(), ..Default::default() };
            let p = FillParams { method: FillMethod::Flow, angle: 90.0, row_spacing: 0.5, underlay: false, flow: Some(field.clone()), gradient: Some(g), ..Default::default() };
            fill(std::slice::from_ref(&sq), &p, 0.0, 1.0, false, 1.0, None, None)
        };
        let side = |runs: &Vec<Run>| {
            // sewn stitches only (the first layer travels hidden under the second)
            let xs: Vec<f64> = runs.iter().flatten().filter(|(_, f)| *f == 0).map(|(p, _)| p.x).collect();
            (xs.iter().filter(|x| **x < 20.0).count(), xs.iter().filter(|x| **x >= 20.0).count())
        };
        let (l0, r0) = side(&layer(0));
        let (l1, r1) = side(&layer(1));
        assert!(l0 as f64 > 1.5 * r0 as f64, "the first colour on the left: {l0} / {r0}");
        assert!(r1 as f64 > 1.5 * l1 as f64, "the second on the right: {l1} / {r1}");
    }

    #[test]
    fn flow_gradients_follow_their_colour_bands() {
        // a radial gradient without a picture field: the rows circle the centre
        let sq = square(40.0);
        let layer = |l: u32| {
            let g = GradientParams { kind: crate::model::GradientKind::Radial, from: [20.0, 20.0], to: [38.0, 20.0], layer: l, group: "g".into(), ..Default::default() };
            let p = FillParams { method: FillMethod::Flow, angle: 0.0, row_spacing: 0.5, underlay: false, gradient: Some(g), ..Default::default() };
            fill(std::slice::from_ref(&sq), &p, 0.0, 1.0, false, 1.0, None, None)
        };
        let t = std::time::Instant::now();
        let (a, b) = (layer(0), layer(1));
        let ms = t.elapsed().as_millis();
        // sewn stitches east of the centre run north–south
        let steep = |runs: &Vec<Run>| {
            let seg: Vec<_> = runs.iter().flat_map(|r| r.windows(2)).filter(|w| w[1].1 == 0 && (w[0].0.x - 32.0).abs() < 3.0 && (w[0].0.y - 20.0).abs() < 3.0 && w[0].0.dist(w[1].0) > 0.5).collect();
            seg.iter().filter(|w| (w[1].0.y - w[0].0.y).abs() > (w[1].0.x - w[0].0.x).abs()).count() as f64 / seg.len().max(1) as f64
        };
        assert!(steep(&a) + steep(&b) > 1.4, "{} {}", steep(&a), steep(&b));
        // the inner colour in the middle, the outer one outside
        let mid = |runs: &Vec<Run>| { let v: Vec<_> = runs.iter().flatten().filter(|x| x.1 == 0).collect(); v.iter().filter(|x| x.0.dist(pt(20.0, 20.0)) < 9.0).count() as f64 / v.len().max(1) as f64 };
        assert!(mid(&a) > mid(&b) * 2.0, "{} {}", mid(&a), mid(&b));
        assert!(ms < 2000, "{ms} ms");
        eprintln!("two flow gradient layers: {ms} ms");
    }

    #[test]
    fn flow_follows_a_density_ramp() {
        let (sq, field) = flow_square();
        let ramp = crate::model::DensityRamp { from: [20.0, 0.0], to: [20.0, 40.0], dense: 0.4, sparse: 3.0, ..Default::default() };
        let p = FillParams { method: FillMethod::Flow, angle: 0.0, row_spacing: 0.4, underlay: false, flow: Some(field), ramp: Some(ramp), ..Default::default() };
        let runs = fill(std::slice::from_ref(&sq), &p, 0.0, 1.0, false, 1.0, None, None);
        let len = |top: bool| -> f64 {
            runs.iter().map(|r| r.windows(2).filter(|w| w[1].1 == 0 && ((w[0].0.y < 20.0) == top)).map(|w| w[0].0.dist(w[1].0)).sum::<f64>()).sum()
        };
        assert!(len(true) > 2.0 * len(false), "more thread where dense: {} vs {}", len(true), len(false));
    }

    #[test]
    fn curved_fill_follows_the_shape() {
        let p = FillParams { method: FillMethod::Curved, row_spacing: 0.5, underlay: false, ..Default::default() };
        let runs = fill(&donut(), &p, 0.0, 1.0, false, 1.0, None, None);
        let n: usize = runs.iter().map(|r| r.len()).sum();
        assert!(n > 200, "{n}");
        // without a picture field, a flow fill follows the shape too
        let p = FillParams { method: FillMethod::Flow, ..p };
        assert!(!fill(&donut(), &p, 0.0, 1.0, false, 1.0, None, None).is_empty());
    }

    #[test]
    fn gradients_on_other_fills_fall_back_to_rows() {
        // a contour fill cannot split colours: the layers sew rows instead,
        // each its own part (not the whole shape twice)
        let layer = |l: u32| {
            let g = GradientParams { from: [0.0, 0.0], to: [20.0, 0.0], layer: l, group: "g".into(), ..Default::default() };
            let p = FillParams { method: FillMethod::Contour, row_spacing: 0.5, underlay: false, gradient: Some(g), ..Default::default() };
            fill(&[square(20.0)], &p, 0.0, 1.0, false, 1.0, None, None)
        };
        let xs = |runs: Vec<Run>| runs.into_iter().flatten().filter(|(_, f)| *f == 0).map(|(p, _)| p.x).collect::<Vec<_>>();
        let (a, b) = (xs(layer(0)), xs(layer(1)));
        let left = |v: &Vec<f64>| v.iter().filter(|x| **x < 10.0).count() as f64 / v.len().max(1) as f64;
        assert!(left(&a) > 0.6 && left(&b) < 0.4, "{} {}", left(&a), left(&b));
    }

    #[test]
    fn curved_mesh_gradient_layers_follow_the_mesh() {
        let mut nodes = Vec::new();
        for i in 0..3 {
            for j in 0..3 {
                nodes.push(crate::model::MeshNode { p: [j as f64 * 10.0, i as f64 * 10.0 - if i == 1 && j == 1 { 4.0 } else { 0.0 }], c: if j == 0 { 0 } else { 1 } });
            }
        }
        let mesh = crate::model::GradientMesh { rows: 3, cols: 3, nodes };
        for l in 0..2 {
            let g = GradientParams { kind: crate::model::GradientKind::Mesh, mesh: Some(mesh.clone()), layer: l, group: "m".into(), ..Default::default() };
            let p = FillParams { method: FillMethod::Curved, row_spacing: 0.5, underlay: false, gradient: Some(g), ..Default::default() };
            let n: usize = fill(&[square(20.0)], &p, 0.0, 1.0, false, 1.0, None, None).iter().map(|r| r.len()).sum();
            assert!(n > 50, "layer {l}: {n}");
        }
    }

    #[test]
    fn tatami_square_single_run() {
        let p = FillParams { underlay: false, ..Default::default() };
        let runs = fill(&[square(10.0)], &p, 0.0, 1.0, false, 1.0, None, None);
        assert_eq!(runs.len(), 1);
        // 40 rows
        let pts = &runs[0];
        assert!(pts.len() > 40 * 4);
        for (q, _) in pts {
            assert!(q.x > -0.01 && q.x < 10.01 && q.y > -0.01 && q.y < 10.01);
        }
    }

    #[test]
    fn tatami_donut_is_connected_and_inside() {
        let p = FillParams { underlay: true, angle: 30.0, ..Default::default() };
        let rings = fill_rings(&donut());
        let runs = fill(&donut(), &p, 0.0, 1.0, false, 1.0, None, None);
        assert!(runs.len() <= 2, "too many jumps: {}", runs.len());
        for r in &runs {
            for w in r.windows(2) {
                let m = w[0].0.lerp(w[1].0, 0.5);
                // every stitch midpoint should be inside (or on the boundary of) the donut
                assert!(point_in_rings(m, &rings) || dist_to_boundary(&rings, m) < 0.05, "outside at {m:?}");
            }
        }
    }

    #[test]
    fn new_fills_produce_stitches() {
        for method in [FillMethod::Contour, FillMethod::Spiral, FillMethod::Radial, FillMethod::Hilbert, FillMethod::Stipple] {
            let p = FillParams { method, row_spacing: 1.0, underlay: false, ..Default::default() };
            let runs = fill(&donut(), &p, 0.0, 1.0, false, 1.0, None, None);
            let n: usize = runs.iter().map(|r| r.len()).sum();
            assert!(n > 50, "{method:?} produced {n}");
        }
    }

    #[test]
    fn hilbert_curve_adjacent() {
        let n = 8;
        let mut last = hilbert_d2xy(n, 0);
        for d in 1..64 {
            let c = hilbert_d2xy(n, d);
            let dd = (c.0 as i32 - last.0 as i32).abs() + (c.1 as i32 - last.1 as i32).abs();
            assert_eq!(dd, 1);
            last = c;
        }
    }

    #[test]
    fn complementary_density_gradients_cover_evenly() {
        // rows per mm of two fills with opposite density gradients add up to a constant
        let sq = vec![vec![pt(0.0, 0.0), pt(40.0, 0.0), pt(40.0, 40.0), pt(0.0, 40.0)]];
        let rows = |s0: f64, s1: f64| -> Vec<f64> {
            let g = build_grating(&sq, s0, s1, true, 0.0);
            let mut ys: Vec<f64> = g.sections.iter().flat_map(|s| s.rows.iter().map(|r| r.0)).collect();
            ys.sort_by(|a, b| a.partial_cmp(b).unwrap());
            ys
        };
        let a = rows(0.25, 2.5);
        let b = rows(2.5, 0.25);
        let band = |ys: &[f64], y0: f64, y1: f64| ys.iter().filter(|y| **y >= y0 && **y < y1).count() as f64 / (y1 - y0);
        let (top, mid, bottom) = (band(&a, 0.0, 8.0) + band(&b, 0.0, 8.0), band(&a, 16.0, 24.0) + band(&b, 16.0, 24.0), band(&a, 32.0, 40.0) + band(&b, 32.0, 40.0));
        for v in [mid, bottom] {
            assert!((v - top).abs() / top < 0.15, "rows/mm {top:.2} {mid:.2} {bottom:.2}");
        }
    }

    /// How evenly the colour layers of a fill cover it together: the share of
    /// the inside further than `gap` from every sewn stitch, and the share of
    /// sewn points with another layer's stitch closer than `crowd`.
    fn coverage(layers: &[Vec<Run>], rings: &[Ring], gap: f64, crowd: f64) -> (f64, f64) {
        let cell = 0.5;
        let mut hash: std::collections::HashMap<(i64, i64), Vec<(Point, usize)>> = Default::default();
        let key = |p: Point| ((p.x / cell).floor() as i64, (p.y / cell).floor() as i64);
        for (l, runs) in layers.iter().enumerate() {
            for w in runs.iter().flat_map(|r| r.windows(2)).filter(|w| w[1].1 == 0) {
                let n = (w[0].0.dist(w[1].0) / 0.1).ceil().max(1.0) as usize;
                for k in 0..=n {
                    let q = w[0].0 + (w[1].0 - w[0].0) * (k as f64 / n as f64);
                    hash.entry(key(q)).or_default().push((q, l));
                }
            }
        }
        let near = |q: Point, r: f64, skip: Option<usize>| {
            let (kx, ky) = key(q);
            (kx - 1..=kx + 1).any(|x| (ky - 1..=ky + 1).any(|y| hash.get(&(x, y)).is_some_and(|v| v.iter().any(|(p, l)| Some(*l) != skip && p.dist(q) < r))))
        };
        let b = rings_bounds(rings);
        let (mut inside, mut holes) = (0usize, 0usize);
        let mut y = b.min_y;
        while y < b.max_y {
            let mut x = b.min_x;
            while x < b.max_x {
                let q = pt(x, y);
                if point_in_rings(q, rings) && dist_to_boundary(rings, q) > 1.5 {
                    inside += 1;
                    holes += usize::from(!near(q, gap, None));
                }
                x += 0.13;
            }
            y += 0.13;
        }
        let (mut sewn, mut crowded) = (0usize, 0usize);
        for v in hash.values() {
            for &(q, l) in v.iter().step_by(5) {
                if dist_to_boundary(rings, q) > 1.5 {
                    sewn += 1;
                    crowded += usize::from(near(q, crowd, Some(l)));
                }
            }
        }
        (holes as f64 / inside.max(1) as f64, crowded as f64 / sewn.max(1) as f64)
    }

    #[test]
    fn colours_take_the_shared_lines_as_traced() {
        // a colour whose lines come from the cache sews what it sews traced from scratch
        let oval: Ring = (0..72).map(|k| { let a = k as f64 / 72.0 * TAU; pt(20.0 + 18.0 * a.cos(), 15.0 + 12.0 * a.sin()) }).collect();
        let paths = vec![SubPath::polyline(&oval, true)];
        let run = |p: &FillParams, start: Option<Point>| fill(&paths, p, 0.0, 1.0, false, 1.0, start, None);
        let grad = |l: u32| GradientParams { from: [2.0, 15.0], to: [38.0, 15.0], layer: l, group: "g".into(), stops: (0..3).map(|k| crate::model::GradientStop { pos: k as f64 / 2.0, mid: 0.5 }).collect(), ..Default::default() };
        let ramp = |reverse: bool| crate::model::DensityRamp { from: [2.0, 15.0], to: [38.0, 15.0], dense: 0.4, sparse: 4.0, additive: true, reverse, group: Some("b".into()), ..Default::default() };
        for method in [FillMethod::Curved, FillMethod::Tatami] {
            let base = FillParams { method, row_spacing: 0.4, underlay: false, angle: 70.0, ..Default::default() };
            let layers: Vec<Vec<FillParams>> = vec![
                (0..3).map(|l| FillParams { gradient: Some(grad(l)), ..base.clone() }).collect(),
                [false, true].iter().map(|&r| FillParams { ramp: Some(ramp(r)), ..base.clone() }).collect(),
            ];
            for group in layers {
                for (k, p) in group.iter().enumerate() {
                    let start = Some(pt(3.0 + k as f64, 15.0));
                    super::super::inkfills::forget_shared_lines();
                    let fresh = run(p, start);
                    // every other colour first: this one finds the lines traced
                    super::super::inkfills::forget_shared_lines();
                    for q in group.iter().filter(|q| *q != p) {
                        run(q, None);
                    }
                    assert_eq!(run(p, start), fresh, "{method:?} colour {k}");
                }
            }
        }
    }

    #[test]
    fn gradient_colours_together_cover_evenly() {
        // the colours share one set of rows: no row left out, none on another
        let oval: Ring = (0..72).map(|k| { let a = k as f64 / 72.0 * TAU; pt(20.0 + 18.0 * a.cos(), 15.0 + 12.0 * a.sin()) }).collect();
        let paths = vec![SubPath::polyline(&oval, true)];
        let rings = vec![oval];
        let sp = 0.4;
        let run = |p: FillParams| fill(&paths, &p, 0.0, 1.0, false, 1.0, None, None);
        for method in [FillMethod::Curved, FillMethod::Tatami] {
            // a two-colour gradient across the oval
            let grad = |l: u32| GradientParams { from: [2.0, 15.0], to: [38.0, 15.0], layer: l, group: "g".into(), ..Default::default() };
            let layers: Vec<Vec<Run>> = (0..2).map(|l| run(FillParams { method, row_spacing: sp, underlay: false, angle: 90.0, gradient: Some(grad(l)), ..Default::default() })).collect();
            let (holes, crowded) = coverage(&layers, &rings, sp * 0.8, sp * 0.35);
            assert!(holes < 0.005 && crowded < 0.02, "{method:?} gradient: holes {holes:.3}, crowded {crowded:.3}");
            // both colours sew: each takes its side
            assert!(layers.iter().all(|l| l.iter().flatten().filter(|x| x.1 == 0).count() > 200), "{method:?}");
            // a colour blend: two opposite density ramps
            let ramp = |reverse: bool| crate::model::DensityRamp { from: [2.0, 15.0], to: [38.0, 15.0], dense: sp, sparse: 4.0, additive: true, reverse, group: Some("b".into()), ..Default::default() };
            let layers: Vec<Vec<Run>> = [false, true].iter().map(|&r| run(FillParams { method, row_spacing: sp, underlay: false, angle: 90.0, ramp: Some(ramp(r)), ..Default::default() })).collect();
            let full = 1.0 / (1.0 / sp + 1.0 / 4.0);
            let (holes, crowded) = coverage(&layers, &rings, full * 0.8, full * 0.35);
            assert!(holes < 0.005 && crowded < 0.02, "{method:?} blend: holes {holes:.3}, crowded {crowded:.3}");
            // the first colour where it is dense, the second where it fades in
            let left = |runs: &Vec<Run>| { let xs: Vec<f64> = runs.iter().flatten().filter(|x| x.1 == 0).map(|x| x.0.x).collect(); xs.iter().filter(|x| **x < 20.0).count() as f64 / xs.len().max(1) as f64 };
            assert!(left(&layers[0]) > 0.6 && left(&layers[1]) < 0.4, "{method:?} blend sides: {} {}", left(&layers[0]), left(&layers[1]));
        }
    }
}

#[cfg(test)]
mod travel_tests {
    use super::*;

    /// An oval with a hole: rows break, so sections and lines must be joined.
    fn ring_shape() -> (Vec<SubPath>, Vec<Ring>) {
        let outer: Vec<Point> = (0..64).map(|k| { let a = k as f64 / 64.0 * TAU; pt(20.0 + 18.0 * a.cos(), 20.0 + 14.0 * a.sin()) }).collect();
        let inner: Vec<Point> = (0..32).rev().map(|k| { let a = k as f64 / 32.0 * TAU; pt(20.0 + 6.0 * a.cos(), 20.0 + 5.0 * a.sin()) }).collect();
        (vec![SubPath::polyline(&outer, true), SubPath::polyline(&inner, true)], vec![outer, inner])
    }

    /// Travel stitches crossing a stitch sewn before them (at a real angle,
    /// away from the outline where rows end).
    fn crossings(runs: &[Run], rings: &[Ring]) -> usize {
        let mut sewn: Vec<(Point, Point)> = Vec::new();
        let mut n = 0;
        for r in runs {
            for w in r.windows(2) {
                let (a, b) = (w[0].0, w[1].0);
                if w[1].1 & flags::TRAVEL != 0 {
                    n += sewn
                        .iter()
                        .filter(|(p, q)| {
                            segments_intersect(a, b, *p, *q)
                                && (b - a).unit().cross((*q - *p).unit()).abs() > 0.42
                                && segment_intersection(a, b, *p, *q).is_some_and(|(_, x)| dist_to_boundary(rings, x) > 0.3)
                        })
                        .count();
                } else {
                    sewn.push((a, b));
                }
            }
        }
        n
    }

    #[test]
    fn travel_never_crosses_sewn_rows() {
        // Ink/Stitch's rule: tatami, flow and curved fills route their travel
        // around what is already sewn
        let (shape, rings) = ring_shape();
        for method in [FillMethod::Tatami, FillMethod::Flow, FillMethod::Curved] {
            let p = FillParams { method, row_spacing: 0.4, underlay: false, angle: 30.0, ..Default::default() };
            let runs = fill(&shape, &p, 0.0, 1.0, false, 1.0, None, None);
            // a pocket walled in by sewn lines is left by a straight travel of
            // at most 2 mm on top of them, else a jump (Ink/Stitch: any length)
            assert_eq!(crossings(&runs, &rings), 0, "{method:?}: crossings");
            assert!(runs.len() <= 2, "{method:?}: {} runs", runs.len());
        }
        let p = FillParams { method: FillMethod::Tatami, row_spacing: 0.4, underlay: false, angle: 30.0, ..Default::default() };
        assert_eq!(fill(&shape, &p, 0.0, 1.0, false, 1.0, None, None).len(), 1, "tatami: no jumps");
    }

    #[test]
    fn alternate_rows_give_every_row_one_colour() {
        let (shape, rings) = ring_shape();
        let layer = |l: u32| {
            let g = GradientParams { from: [5.0, 20.0], to: [35.0, 20.0], layer: l, group: "g".into(), mix: crate::model::GradientMix::Rows, ..Default::default() };
            // rows across the gradient (vertical)
            let p = FillParams { row_spacing: 0.4, underlay: false, angle: 90.0, gradient: Some(g), ..Default::default() };
            fill(&shape, &p, 0.0, 1.0, false, 1.0, None, None)
        };
        let (a, b) = (layer(0), layer(1));
        // sewn x positions: the first colour on the left, the second on the right
        let xs = |runs: &Vec<Run>| runs.iter().flatten().filter(|s| s.1 & flags::TRAVEL == 0).map(|s| s.0.x).collect::<Vec<_>>();
        let left = |v: Vec<f64>| v.iter().filter(|x| **x < 20.0).count() as f64 / v.len().max(1) as f64;
        assert!(left(xs(&a)) > 0.7 && left(xs(&b)) < 0.3, "{} {}", left(xs(&a)), left(xs(&b)));
        // whole rows, no overlap: together about one fill's worth of stitches
        // and no travel across the other colour's rows
        for runs in [&a, &b] {
            assert!(crossings(runs, &rings) == 0);
            assert!(runs.len() <= 3, "{} runs", runs.len());
        }
    }

    #[test]
    fn tatami_goes_one_way_from_top_to_bottom() {
        // a circle: Ink/Stitch's path sews it in two halves that meet in the
        // middle; one way sews every row after the one above it
        let circle: Vec<Point> = (0..96).map(|k| pt(20.0 + 15.0 * (k as f64 * TAU / 96.0).cos(), 20.0 + 15.0 * (k as f64 * TAU / 96.0).sin())).collect();
        let shape = vec![SubPath::polyline(&circle, true)];
        // the needle comes in at the left, halfway down (from what was sewn before)
        let rows_in_order = |p: &FillParams| -> Vec<f64> {
            let runs = fill(&shape, p, 0.0, 1.0, false, 1.0, Some(pt(5.0, 20.0)), None);
            let mut ys: Vec<f64> = Vec::new();
            for w in runs.iter().flatten().collect::<Vec<_>>().windows(2) {
                let (a, b) = (w[0], w[1]);
                if a.1 == 0 && b.1 == 0 && (a.0.y - b.0.y).abs() < 1e-6 && (a.0.x - b.0.x).abs() > 0.5 && ys.last().is_none_or(|y| (y - a.0.y).abs() > 1e-6) {
                    ys.push(a.0.y);
                }
            }
            ys
        };
        for angle in [0.0, 30.0, 90.0, 150.0] {
            let base = FillParams { underlay: false, angle, row_spacing: 0.4, ..Default::default() };
            assert_eq!(base.tatami_route, crate::model::TatamiRoute::OneWay, "one way by default");
            let runs = fill(&shape, &base, 0.0, 1.0, false, 1.0, None, None);
            // rows in the frame: their order along the row normal never turns back
            let a = angle.to_radians();
            let along: Vec<f64> = runs.iter().flatten().filter(|x| x.1 == 0).map(|x| x.0.rotate(a).y).collect();
            let back = along.windows(2).filter(|w| w[1] < w[0] - 0.41).count();
            let fwd = along.windows(2).filter(|w| w[1] > w[0] + 0.41).count();
            assert!(back == 0 || fwd == 0, "{angle}°: one direction only ({fwd} forward, {back} back)");
            // and on screen: from the top down (vertical rows: left to right)
            let first = runs.iter().flatten().find(|x| x.1 == 0).unwrap().0;
            let last = runs.iter().flatten().rev().find(|x| x.1 == 0).unwrap().0;
            if angle == 90.0 {
                assert!(first.x < 8.0 && last.x > 32.0, "{angle}°: {first:?} → {last:?}");
            } else {
                assert!(first.y < 12.0 && last.y > 28.0, "{angle}°: {first:?} → {last:?}");
            }
        }
        let one = rows_in_order(&FillParams { underlay: false, row_spacing: 0.4, ..Default::default() });
        assert!(one.windows(2).all(|w| w[1] > w[0]), "top to bottom, row after row, wherever the needle comes in");
        // Ink/Stitch's route stays a setting away: it turns back somewhere
        let ink = rows_in_order(&FillParams { underlay: false, row_spacing: 0.4, tatami_route: crate::model::TatamiRoute::InkStitch, ..Default::default() });
        assert!(ink.windows(2).any(|w| w[1] < w[0]) && ink.windows(2).any(|w| w[1] > w[0]), "Ink/Stitch: two halves");
        // the underlay goes one way as well
        let ul = fill(&shape, &FillParams { underlay: true, row_spacing: 0.4, ..Default::default() }, 0.0, 1.0, false, 1.0, None, None);
        let xs: Vec<f64> = ul.iter().flatten().filter(|x| x.1 & flags::UNDERLAY != 0 && x.1 & flags::TRAVEL == 0).map(|x| x.0.x).collect();
        let (fwd, back) = (xs.windows(2).filter(|w| w[1] > w[0] + 1.0).count(), xs.windows(2).filter(|w| w[1] < w[0] - 1.0).count());
        assert!(fwd == 0 || back == 0, "underlay one way: {fwd} {back}");
    }

    #[test]
    fn center_out_starts_in_the_middle() {
        let sq = SubPath::polyline(&[pt(0.0, 0.0), pt(30.0, 0.0), pt(30.0, 40.0), pt(0.0, 40.0)], true);
        let p = FillParams { row_spacing: 0.4, underlay: false, center_out: true, ..Default::default() };
        let runs = fill(std::slice::from_ref(&sq), &p, 0.0, 1.0, false, 1.0, None, None);
        let sewn: Vec<Point> = runs.iter().flatten().filter(|s| s.1 & flags::TRAVEL == 0).map(|s| s.0).collect();
        // the first rows in the middle, the last at an edge
        assert!((sewn[0].y - 20.0).abs() < 1.0, "first {:?}", sewn[0]);
        let last = sewn[sewn.len() - 1];
        assert!(last.y < 1.0 || last.y > 39.0, "last {last:?}");
        // the first half goes one way, then the other half from the middle again
        let i = sewn.iter().position(|q| q.y < 1.0 || q.y > 39.0).unwrap();
        let after = sewn[i..].iter().position(|q| (q.y - 20.0).abs() < 1.0).map(|k| k + i);
        assert!(after.is_some(), "back to the middle for the other half");
        // all rows still there: the same stitches as from the top, give or take
        let plain = fill(std::slice::from_ref(&sq), &FillParams { center_out: false, ..p.clone() }, 0.0, 1.0, false, 1.0, None, None);
        let n = |r: &Vec<Run>| r.iter().flatten().filter(|s| s.1 & flags::TRAVEL == 0).count() as f64;
        assert!((n(&runs) / n(&plain) - 1.0).abs() < 0.05, "{} vs {}", n(&runs), n(&plain));
        assert!(crossings(&runs, &fill_rings(std::slice::from_ref(&sq))) == 0);
    }

    #[test]
    fn edge_run_goes_round_before_the_fill() {
        let sq = SubPath::polyline(&[pt(0.0, 0.0), pt(30.0, 0.0), pt(30.0, 20.0), pt(0.0, 20.0)], true);
        let p = FillParams { underlay: true, underlay_edge: true, underlay_cross: true, ..Default::default() };
        let runs = fill(std::slice::from_ref(&sq), &p, 0.0, 1.0, false, 1.0, None, None);
        let ul: Vec<Point> = runs.iter().flatten().take_while(|s| s.1 & flags::UNDERLAY != 0).map(|s| s.0).collect();
        // first an outline just inside the edge, all round
        let near_edge = ul.iter().take(20).all(|q| dist_to_boundary(&fill_rings(std::slice::from_ref(&sq)), *q) < 0.6);
        assert!(near_edge, "edge run first");
        assert!(ul.len() > 60, "then the tatami passes");
        // the cross-hatch: underlay stitches at two directions
        let dirs: Vec<f64> = ul.windows(2).filter(|w| w[0].dist(w[1]) > 1.0).map(|w| (w[1] - w[0]).y.atan2((w[1] - w[0]).x).to_degrees().rem_euclid(180.0)).collect();
        let near = |a: f64| dirs.iter().filter(|d| (**d - a).abs() < 8.0).count();
        assert!(near(45.0) > 5 && near(135.0) > 5, "45: {} 135: {}", near(45.0), near(135.0));
    }

    #[test]
    fn blended_colours_travel_off_the_earlier_ones() {
        let (shape, rings) = ring_shape();
        for method in [FillMethod::Tatami, FillMethod::Flow] {
            for l in 0..2u32 {
                let g = GradientParams { from: [5.0, 20.0], to: [35.0, 20.0], layer: l, group: "g".into(), ..Default::default() };
                let p = FillParams { method, row_spacing: 0.4, underlay: false, angle: 30.0, gradient: Some(g), ..Default::default() };
                let runs = fill(&shape, &p, 0.0, 1.0, false, 1.0, None, None);
                assert!(crossings(&runs, &rings) <= 8, "{method:?} L{l}: {}", crossings(&runs, &rings));
                // the first colour can always travel hidden under the later one
                if l == 0 {
                    assert!(runs.len() <= 2, "{method:?} L0: {} runs", runs.len());
                }
            }
        }
    }
}

#[cfg(test)]
mod ink_param_tests {
    use super::*;
    use crate::model::FillMethod as M;

    fn sq(s: f64) -> Vec<SubPath> {
        vec![SubPath::polyline(&[pt(0.0, 0.0), pt(s, 0.0), pt(s, s), pt(0.0, s)], true)]
    }
    fn sewn(runs: &[Run]) -> usize {
        runs.iter().flatten().filter(|x| x.1 & flags::TRAVEL == 0).count()
    }

    #[test]
    fn running_fills_repeat_and_bean() {
        let p = FillParams { method: M::Contour, row_spacing: 1.0, underlay: false, ..Default::default() };
        let once = sewn(&fill(&sq(20.0), &p, 0.0, 1.0, false, 1.0, None, None));
        let twice = sewn(&fill(&sq(20.0), &FillParams { repeats: 2, ..p.clone() }, 0.0, 1.0, false, 1.0, None, None));
        let bean = sewn(&fill(&sq(20.0), &FillParams { bean_repeats: 2, ..p.clone() }, 0.0, 1.0, false, 1.0, None, None));
        assert!(twice as f64 > once as f64 * 1.8, "{once} {twice}");
        assert!(bean as f64 > once as f64 * 2.5, "{once} {bean}");
    }

    /// Turning of a sewn path about its centre: > 0 clockwise on screen (y down).
    fn turning(runs: &[Run]) -> f64 {
        let pts: Vec<Point> = runs.iter().flatten().filter(|x| x.1 & flags::TRAVEL == 0).map(|x| x.0).collect();
        let c = pts.iter().fold(pt(0.0, 0.0), |a, q| a + *q) * (1.0 / pts.len() as f64);
        pts.windows(2).map(|w| (w[0] - c).cross(w[1] - w[0])).sum()
    }

    #[test]
    fn contour_clockwise_means_clockwise_on_screen() {
        for method in [M::Contour, M::Spiral] {
            let p = FillParams { method, row_spacing: 1.0, underlay: false, ..Default::default() };
            // Ink/Stitch's default: clockwise
            assert!(p.clockwise);
            let cw = turning(&fill(&sq(20.0), &p, 0.0, 1.0, false, 1.0, None, None));
            let ccw = turning(&fill(&sq(20.0), &FillParams { clockwise: false, ..p.clone() }, 0.0, 1.0, false, 1.0, None, None));
            assert!(cw > 0.0 && ccw < 0.0, "{method:?}: {cw} {ccw}");
        }
    }

    #[test]
    fn contour_and_spiral_keep_long_stitches() {
        // Ink/Stitch's contour default is 4 mm: not capped at 3
        for method in [M::Contour, M::Spiral] {
            let p = FillParams { method, row_spacing: 1.0, underlay: false, max_stitch_length: 4.0, ..Default::default() };
            let runs = fill(&sq(20.0), &p, 0.0, 1.0, false, 1.0, None, None);
            let longest = runs.iter().flat_map(|r| r.windows(2).map(|w| w[0].0.dist(w[1].0))).fold(0.0, f64::max);
            // (Ink/Stitch's stitch length carries a 1e-6 mm rounding correction)
            assert!(longest > 3.5 && longest < 4.0 + 1e-5, "{method:?}: {longest}");
        }
    }

    #[test]
    fn a_flow_fill_without_a_usable_field_follows_the_shape() {
        let fields = [
            crate::model::FlowField::default(),
            crate::model::FlowField { origin: [0.0, 0.0], cell: 1.0, cols: 2, rows: 2, angles: vec![f32::NAN; 4] },
            crate::model::FlowField { origin: [0.0, 0.0], cell: 0.0, cols: 2, rows: 2, angles: vec![0.0; 4] },
            crate::model::FlowField { origin: [0.0, 0.0], cell: 1.0, cols: 5, rows: 5, angles: vec![0.0; 3] },
        ];
        for field in fields {
            let t = std::time::Instant::now();
            let p = FillParams { method: M::Flow, flow: Some(field.clone()), underlay: false, ..Default::default() };
            let runs = fill(&sq(20.0), &p, 0.0, 1.0, false, 1.0, None, None);
            assert!(sewn(&runs) > 100, "{field:?}: falls back to the curved field");
            assert!(t.elapsed().as_secs_f64() < 20.0);
            // the streamline tracer itself returns at once
            let rings = fill_rings(&sq(20.0));
            assert!(super::super::inkfills::flow(&rings, &field, 0.5, 2.5, 2.5, None, 0).is_empty());
        }
    }

    #[test]
    fn a_double_spiral_ends_near_its_start() {
        let p = FillParams { method: M::Spiral, row_spacing: 1.0, underlay: false, contour_double: true, ..Default::default() };
        let runs = fill(&sq(20.0), &p, 0.0, 1.0, false, 1.0, None, None);
        let pts: Vec<Point> = runs.iter().flatten().map(|x| x.0).collect();
        let (a, b) = (pts[0], pts[pts.len() - 1]);
        let rings = fill_rings(&sq(20.0));
        assert!(dist_to_boundary(&rings, a) < 1.5 && dist_to_boundary(&rings, b) < 2.5, "{a:?} {b:?}");
    }

    #[test]
    fn tatami_skip_last_and_percent_pull() {
        let p = FillParams { row_spacing: 0.5, underlay: false, ..Default::default() };
        let all = sewn(&fill(&sq(20.0), &p, 0.0, 1.0, false, 1.0, None, None));
        let skip = sewn(&fill(&sq(20.0), &FillParams { skip_last: true, ..p.clone() }, 0.0, 1.0, false, 1.0, None, None));
        assert!(skip < all, "{skip} {all}");
        // 10 % of the row each side: rows reach 2 mm beyond a 20 mm square
        let wide = fill(&sq(20.0), &FillParams { pull_comp_pct: 0.1, ..p.clone() }, 0.0, 1.0, false, 1.0, None, None);
        let maxx = wide.iter().flatten().map(|x| x.0.x).fold(f64::MIN, f64::max);
        assert!((maxx - 22.0).abs() < 0.3, "{maxx}");
    }

    #[test]
    fn underlay_angle_list() {
        let p = FillParams { row_spacing: 0.5, underlay: true, underlay_angles: vec![30.0, 90.0, 150.0], ..Default::default() };
        let runs = fill(&sq(20.0), &p, 0.0, 1.0, false, 1.0, None, None);
        let dirs: Vec<f64> = runs.iter().flatten().collect::<Vec<_>>().windows(2).filter(|w| w[0].1 & flags::UNDERLAY != 0 && w[1].1 & flags::UNDERLAY != 0 && w[0].0.dist(w[1].0) > 1.5).map(|w| (w[1].0 - w[0].0).y.atan2((w[1].0 - w[0].0).x).to_degrees().rem_euclid(180.0)).collect();
        // three directions (on screen: angle a → rows at −a)
        for a in [150.0, 90.0, 30.0] {
            assert!(dirs.iter().any(|d| (d - a).abs() < 6.0), "{a}: {:?}", &dirs[..dirs.len().min(12)]);
        }
    }

#[cfg(test)]
mod random_length_tests {
    use super::*;

    #[test]
    fn random_lengths_break_the_tatami_grid() {
        let sq = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(30.0, 0.0), pt(30.0, 30.0), pt(0.0, 30.0)], true)];
        let lens = |p: &FillParams| -> Vec<f64> {
            let runs = fill(&sq, p, 0.0, 1.0, false, 1.0, None, None);
            runs.iter().flat_map(|r| r.windows(2).filter(|w| w[0].1 == 0 && w[1].1 == 0 && (w[0].0.y - w[1].0.y).abs() < 1e-6).map(|w| w[0].0.dist(w[1].0)).collect::<Vec<_>>()).filter(|d| *d > 1.0).collect()
        };
        let base = FillParams { underlay: false, angle: 0.0, max_stitch_length: 3.0, ..Default::default() };
        let even = lens(&base);
        let full = even.iter().filter(|d| (**d - 3.0).abs() < 1e-6).count();
        assert!(full as f64 > even.len() as f64 * 0.6, "a plain tatami is mostly full stitches");
        let rnd = lens(&FillParams { random_length: 20.0, ..base.clone() });
        let full_r = rnd.iter().filter(|d| (**d - 3.0).abs() < 1e-6).count();
        assert!((full_r as f64) < rnd.len() as f64 * 0.1, "random: hardly any exactly 3 mm ({full_r} of {})", rnd.len());
        let big: Vec<&f64> = rnd.iter().filter(|d| **d > 3.6 + 1e-6).collect();
        assert!(big.is_empty(), "{big:?}");
    }
}
}

#[cfg(test)]
mod gap_fill_tests {
    use super::*;

    #[test]
    fn gap_rows_repeat_the_last_row_of_a_section_before_travelling() {
        // a U: two arms, sewn as separate sections
        let u = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(30.0, 0.0), pt(30.0, 30.0), pt(20.0, 30.0), pt(20.0, 10.0), pt(10.0, 10.0), pt(10.0, 30.0), pt(0.0, 30.0)], true)];
        let base = FillParams { underlay: false, angle: 0.0, row_spacing: 0.5, ..Default::default() };
        let n = |p: &FillParams| fill(&u, p, 0.0, 1.0, false, 1.0, None, None).iter().map(|r| r.len()).sum::<usize>();
        let plain = n(&base);
        let gaps = n(&FillParams { gap_fill_rows: 3, ..base.clone() });
        assert!(gaps > plain, "extra rows: {plain} → {gaps}");
        // Ink/Stitch fills a gap wherever its stitch path travels on after
        // more than three rows, which its walk also does inside a square
        // (Ink/Stitch 3.1: 372 → 407 stitches on this one with 4 rows)
        let sq = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(20.0, 0.0), pt(20.0, 20.0), pt(0.0, 20.0)], true)];
        let m = |p: &FillParams| fill(&sq, p, 0.0, 1.0, false, 1.0, None, None).iter().map(|r| r.len()).sum::<usize>();
        let ink = FillParams { tatami_route: crate::model::TatamiRoute::InkStitch, ..base.clone() };
        let (a, b) = (m(&ink), m(&FillParams { gap_fill_rows: 4, ..ink.clone() }));
        assert!(b > a && b < a + a / 5, "square: {a} → {b}");
    }
}

#[cfg(test)]
mod meander_option_tests {
    use super::*;

    fn sq(s: f64) -> Vec<SubPath> {
        vec![SubPath::polyline(&[pt(0.0, 0.0), pt(s, 0.0), pt(s, s), pt(0.0, s)], true)]
    }
    fn pts(p: &FillParams) -> Vec<Point> {
        fill(&sq(30.0), p, 0.0, 1.0, false, 1.0, None, None).into_iter().flatten().filter(|x| x.1 == 0).map(|x| x.0).collect()
    }

    #[test]
    fn clip_keeps_an_expanded_meander_inside_the_shape() {
        let base = FillParams { method: FillMethod::Meander, underlay: false, meander_tile: None, expand: 2.0, smoothness: 0.0, ..Default::default() };
        let out = |v: &[Point]| v.iter().filter(|p| p.x < -0.05 || p.y < -0.05 || p.x > 30.05 || p.y > 30.05).count();
        assert!(out(&pts(&base)) > 0, "expand lets the meander out");
        assert_eq!(out(&pts(&FillParams { meander_clip: true, ..base })), 0, "clip keeps it in");
    }

    #[test]
    fn zigzag_meander_has_more_points_and_aspect_changes_the_pattern() {
        let base = FillParams { method: FillMethod::Meander, underlay: false, meander_tile: None, ..Default::default() };
        let plain = pts(&base);
        let zz = pts(&FillParams { meander_zigzag: 1.0, meander_zigzag_width: 2.0, ..base.clone() });
        assert!(zz.len() > plain.len(), "{} vs {}", zz.len(), plain.len());
        let tall = pts(&FillParams { meander_aspect: 2.0, ..base.clone() });
        assert_ne!(tall, plain);
    }
}

#[cfg(test)]
mod user_start_tests {
    use super::*;
    use crate::geom::pt;
    use crate::model::{Fabric, FillMethod, FillParams, SubPath};

    fn sq() -> Vec<SubPath> {
        vec![SubPath::polyline(&[pt(10.0, 20.0), pt(40.0, 20.0), pt(40.0, 50.0), pt(10.0, 50.0)], true)]
    }

    #[test]
    fn a_user_start_in_the_shape_is_the_first_stitch_and_the_rows_begin_at_their_own_end() {
        let f = Fabric::Cotton.profile();
        let (s, e) = (pt(25.0, 35.0), pt(12.0, 22.0));
        for method in [FillMethod::Tatami, FillMethod::Hilbert, FillMethod::Stipple] {
            let p = FillParams { method, underlay: true, underlay_auto: false, ..FillParams::default() };
            let runs = fill_on_ends(&sq(), &p, &f, Some(s), Some(e), true);
            let all: Vec<(Point, u8)> = runs.into_iter().flatten().collect();
            assert!(all[0].0.dist(s) < 1e-6, "{method:?}: first stitch at S");
            assert!(all.last().unwrap().0.dist(e) < 0.3, "{method:?}: last stitch at E");
        }
        // the same start as the engine's hint only: as before
        let p = FillParams { method: FillMethod::Tatami, ..FillParams::default() };
        assert_eq!(fill_on_ends(&sq(), &p, &f, Some(s), None, false), fill_on(&sq(), &p, &f, Some(s), None));
    }

    // NOVAstitch (module 0, contract rev 2261, item 3)
    fn flat(runs: Vec<Run>) -> Vec<(Point, u8)> {
        runs.into_iter().flatten().collect()
    }

    #[test]
    fn with_the_users_s_the_underlay_ends_where_the_rows_begin() {
        let f = Fabric::Cotton.profile();
        let p = FillParams { method: FillMethod::Tatami, underlay: true, underlay_auto: false, ..FillParams::default() };
        for s in [pt(25.0, 35.0), pt(11.0, 21.0), pt(10.0, 35.0), pt(39.0, 49.0)] {
            let all = flat(fill_on_ends(&sq(), &p, &f, Some(s), Some(pt(38.0, 48.0)), true));
            assert!(all[0].0.dist(s) < 1e-6, "{s:?}: first stitch at S");
            let lu = all.iter().rposition(|q| q.1 & flags::UNDERLAY != 0).expect("an underlay");
            let k = (lu + 1..all.len()).find(|&k| all[k].1 == 0).expect("rows");
            // straight on: no way back under the fill between the underlay and the rows (at most
            // one stitch and a row step of thread)
            let way: f64 = all[lu..=k].windows(2).map(|w| w[0].0.dist(w[1].0)).sum();
            assert!(way <= p.max_stitch_length + 1.0, "{s:?}: {way} mm from the underlay's end {:?} to the rows {:?}", all[lu].0, all[k].0);
            // the underlay is all before the rows
            assert!(all[k..].iter().all(|q| q.1 & flags::UNDERLAY == 0));
        }
    }

    #[test]
    fn an_e_on_the_drawn_outline_of_a_grown_fill_ends_on_its_sewn_edge() {
        let f = Fabric::Cotton.profile();
        let p = FillParams { method: FillMethod::Tatami, underlay: true, underlay_auto: false, expand: 0.4, ..FillParams::default() };
        // E on the top side of the drawn square
        let e = pt(32.0, 50.0);
        let all = flat(fill_on_ends(&sq(), &p, &f, Some(pt(12.0, 22.0)), Some(e), true));
        let last = all.last().unwrap().0;
        let lc = all.iter().rposition(|q| q.1 == 0).unwrap();
        // on the sewn edge by E: after the last row no step back in towards the drawn outline
        assert!(all[lc..].iter().all(|q| q.0.y >= all[lc].0.y - 1e-9), "{:?}", &all[lc..]);
        assert!(last.y >= 50.0 + 0.1 && last.dist(e) < 0.4 + 0.1, "{last:?} by {e:?}");
        // an E inside the drawn outline: as before, exactly there
        let inner = pt(32.0, 48.0);
        let all = flat(fill_on_ends(&sq(), &p, &f, Some(pt(12.0, 22.0)), Some(inner), true));
        assert!(all.last().unwrap().0.dist(inner) < 0.3);
    }

    #[test]
    fn with_s_and_e_the_travel_stays_in_the_shape_and_nothing_is_cut() {
        let f = Fabric::Cotton.profile();
        let rings = fill_rings(&sq());
        for expand in [0.0, 0.4] {
            let p = FillParams { method: FillMethod::Tatami, underlay: true, underlay_auto: false, expand, ..FillParams::default() };
            for (s, e) in [(pt(25.0, 35.0), pt(12.0, 22.0)), (pt(10.0, 20.0), pt(40.0, 50.0)), (pt(40.0, 35.0), pt(10.0, 35.0))] {
                let all = flat(fill_on_ends(&sq(), &p, &f, Some(s), Some(e), true));
                assert!(all.iter().all(|q| q.1 & (flags::TRIM | flags::JUMP) == 0), "{s:?} {e:?}: a cut");
                for w in all.windows(2) {
                    if w[1].1 & flags::TRAVEL != 0 {
                        for t in [0.25, 0.5, 0.75] {
                            let q = w[0].0.lerp(w[1].0, t);
                            assert!(point_in_rings(q, &rings) || dist_to_boundary(&rings, q) <= expand + 0.1, "{s:?} {e:?}: travel out at {q:?}");
                        }
                    }
                }
            }
        }
    }

    // NOVAstitch (module 0, contract rev 2294): the way in from the user's S runs inside the shape,
    // under the rows (b, rectangles «com'è»: 17.9 mm along the top edge, in sight)
    #[test]
    fn the_way_in_from_the_users_s_runs_under_the_rows_not_along_the_edge() {
        let f = Fabric::Pique.profile();
        let p = FillParams {
            method: FillMethod::Tatami,
            row_spacing: 0.25,
            underlay: true,
            underlay_auto: false,
            underlay_angle: 90.0,
            underlay_spacing: 0.75,
            underlay_inset: 0.0,
            travel_length: 2.5,
            expand: 0.4,
            ..FillParams::default()
        };
        // b's two rectangles: the second «com'è» (S by the top edge), the first in the reverse order (S
        // by the bottom edge, rev 2302: the way ran on the inset outline and was taken as near the edge)
        let second = vec![SubPath::polyline(&[pt(43.1, 60.29), pt(80.73, 60.29), pt(80.73, 80.6), pt(43.1, 80.6)], true)];
        let first = vec![SubPath::polyline(&[pt(27.99, 29.3), pt(60.55, 29.3), pt(60.55, 58.07), pt(27.99, 58.07)], true)];
        for (rect, s) in [(&second, pt(60.55, 60.59)), (&second, pt(43.4, 70.0)), (&second, pt(62.0, 80.3)), (&second, pt(60.0, 70.0)), (&first, pt(43.1, 57.77)), (&first, pt(28.29, 40.0))] {
            let drawn = fill_rings(rect);
            let all: Vec<(Point, u8)> = fill_on_ends(rect, &p, &f, Some(s), None, true).into_iter().flatten().collect();
            assert!(all[0].0.dist(s) < 1e-6, "{s:?}: first stitch at S");
            let k = all.iter().position(|q| q.1 & flags::TRAVEL == 0).expect("stitches");
            // the way in (its travel stitches), less than the fills' cover margin (1 mm) inside the drawn
            // outline: only its ends, from S in and out to where the sewing begins
            let mut near = 0.0;
            for w in all[..k].windows(2) {
                let n = ((w[0].0.dist(w[1].0) / 0.1).ceil() as usize).max(1);
                for j in 0..n {
                    let q = w[0].0.lerp(w[1].0, (j as f64 + 0.5) / n as f64);
                    if !point_in_rings(q, &drawn) || dist_to_boundary(&drawn, q) < 1.0 - 1e-6 {
                        near += w[0].0.dist(w[1].0) / n as f64;
                    }
                }
            }
            assert!(near <= 3.0, "{s:?}: {near:.2} mm of the way in near the edge, to {:?}", all[k - 1].0);
        }
    }

    // NOVAstitch (module 0, contract rev 1951, 2294): the way in keeps the design's own cover margin
    // (`nova.optimizer.fillMargin`), not always 1 mm
    #[test]
    fn the_way_in_keeps_the_designs_cover_margin() {
        let p = FillParams {
            method: FillMethod::Tatami,
            row_spacing: 0.25,
            underlay: true,
            underlay_auto: false,
            underlay_angle: 90.0,
            underlay_spacing: 0.75,
            underlay_inset: 0.0,
            travel_length: 2.5,
            expand: 0.4,
            ..FillParams::default()
        };
        let rect = vec![SubPath::polyline(&[pt(43.1, 60.29), pt(80.73, 60.29), pt(80.73, 80.6), pt(43.1, 80.6)], true)];
        let drawn = fill_rings(&rect);
        // mm of the way in nearer the drawn outline than `margin`
        let near = |margin: f64, s: Point| -> f64 {
            let f = crate::model::FabricProfile { cover_margin: margin, ..Fabric::Pique.profile() };
            let all: Vec<(Point, u8)> = fill_on_ends(&rect, &p, &f, Some(s), None, true).into_iter().flatten().collect();
            let k = all.iter().position(|q| q.1 & flags::TRAVEL == 0).expect("stitches");
            let mut l = 0.0;
            for w in all[..k].windows(2) {
                let n = ((w[0].0.dist(w[1].0) / 0.1).ceil() as usize).max(1);
                for j in 0..n {
                    let q = w[0].0.lerp(w[1].0, (j as f64 + 0.5) / n as f64);
                    if !point_in_rings(q, &drawn) || dist_to_boundary(&drawn, q) < margin - 1e-6 {
                        l += w[0].0.dist(w[1].0) / n as f64;
                    }
                }
            }
            l
        };
        for s in [pt(60.55, 60.59), pt(43.4, 70.0), pt(62.0, 80.3)] {
            // with a margin of 2 mm only the way's ends, from S in and out to the sewing, lie nearer
            let two = near(2.0, s);
            assert!(two <= 5.0, "{s:?}: {two:.2} mm of the way in within 2 mm of the edge");
        }
        // the profile's own margin is 1 mm, as before
        assert_eq!(Fabric::Pique.profile().cover_margin, crate::model::COVER_MARGIN_BASE);
    }
}

/// NOVAstitch (module 0, board B96): the rows of a tatami are counted, one more each, whatever the row distance.
#[cfg(test)]
mod row_number_tests {
    use super::*;

    /// The needle points inside a row of a 24 mm wide shape, as a phase of the stitch length, row by row (its
    /// number from the first, the rows too short to tell left out).
    fn phases(runs: &[Run], angle: f64, len: f64) -> Vec<(usize, f64)> {
        let mut rows: Vec<(f64, Vec<f64>)> = Vec::new();
        for q in runs.iter().flatten().filter(|q| q.1 & (flags::TRAVEL | flags::UNDERLAY) == 0) {
            let q = q.0.rotate(angle.to_radians());
            match rows.iter_mut().find(|(y, _)| (y - q.y).abs() < 1e-4) {
                Some((_, xs)) => xs.push(q.x),
                None => rows.push((q.y, vec![q.x])),
            }
        }
        rows.sort_by(|a, b| a.0.total_cmp(&b.0));
        rows.into_iter()
            .enumerate()
            .filter_map(|(i, (_, mut xs))| {
                xs.sort_by(f64::total_cmp);
                xs.dedup_by(|a, b| (*a - *b).abs() < 1e-6);
                // the grid is where most points are (the others: the row's ends, the steps between rows)
                let near = |a: f64, b: f64| (a / len - b / len + 0.5).rem_euclid(1.0) - 0.5;
                let most = xs.iter().max_by_key(|a| xs.iter().filter(|b| near(**a, **b).abs() < 0.005).count())?;
                (xs.len() >= 6).then(|| (i, (most / len).rem_euclid(1.0)))
            })
            .collect()
    }

    /// How many rows do not go on one step of `n` from the row before.
    fn breaks(ph: &[(usize, f64)], n: f64) -> usize {
        ph.windows(2)
            .filter(|w| {
                let d = (w[1].1 - w[0].1 - (w[1].0 - w[0].0) as f64 / n).rem_euclid(1.0);
                d.min(1.0 - d) > 0.02
            })
            .count()
    }

    fn square(at: f64) -> Vec<SubPath> {
        vec![SubPath::polyline(&[pt(at, at), pt(at + 24.0, at), pt(at + 24.0, at + 24.0), pt(at, at + 24.0)], true)]
    }

    #[test]
    fn every_row_goes_one_step_on() {
        let mut bad = Vec::new();
        let mut n = 0;
        for at in [100.0, -12.0, 3.7] {
            for spacing in [0.25, 0.3, 0.35, 0.38, 0.4, 0.45] {
                for angle in [0.0, 30.0, 45.0, 90.0] {
                    for (what, more) in [("staggers", None), ("offsets", Some(vec![0.0, 0.25, 0.5, 0.75]))] {
                        let mut p = FillParams { underlay: false, angle, row_spacing: spacing, max_stitch_length: 3.0, staggers: 4, ..Default::default() };
                        if let Some(o) = more {
                            p.offset_pattern = o;
                        }
                        let ph = phases(&fill(&square(at), &p, 0.0, 1.0, false, 1.0, None, None), angle, 3.0);
                        assert!(ph.len() > 30, "{} rows", ph.len());
                        n += 1;
                        let b = breaks(&ph, 4.0);
                        if b > 0 {
                            bad.push(format!("{what}, at {at}, {spacing} mm, {angle}°: {b} of {} rows", ph.len()));
                        }
                    }
                }
            }
        }
        assert!(bad.is_empty(), "{} of {n}\n{}", bad.len(), bad[..bad.len().min(12)].join("\n"));
    }

    /// With a density that changes along the fill the rows are counted too (the number was the distance from 0).
    #[test]
    fn every_row_of_a_density_ramp_goes_one_step_on() {
        for end in [0.8, 1.6] {
            let p = FillParams { underlay: false, angle: 0.0, row_spacing: 0.4, end_row_spacing: end, max_stitch_length: 3.0, staggers: 4, ..Default::default() };
            let ph = phases(&fill(&square(100.0), &p, 0.0, 1.0, false, 1.0, None, None), 0.0, 3.0);
            assert!(ph.len() > 15 && breaks(&ph, 4.0) == 0, "to {end} mm: {} breaks of {}", breaks(&ph, 4.0), ph.len());
        }
    }

    /// The rows two colours of a blended gradient share.
    #[test]
    fn every_row_of_a_blend_goes_one_step_on() {
        use crate::model::{GradientMix, GradientParams, GradientStop};
        let mut bad = Vec::new();
        // (100.2 and 99.8: at 0.4 mm the lines, that begin at the shape's edge, lie halfway between two multiples)
        for (at, angle) in [(100.0, 0.0), (100.2, 0.0), (99.8, 0.0), (3.7, 0.0), (-12.0, 0.0), (100.2, 30.0), (-12.0, 45.0)] {
            for spacing in [0.3, 0.35, 0.4, 0.45] {
                let stop = |pos: f64| GradientStop { pos, ..Default::default() };
                let g = GradientParams { mix: GradientMix::Blend, from: [at, at - 100.0], to: [at, at - 90.0], stops: vec![stop(0.0), stop(1.0)], layer: 1, ..Default::default() };
                let p = FillParams { underlay: false, angle, row_spacing: spacing, max_stitch_length: 3.0, staggers: 4, gradient: Some(g), ..Default::default() };
                let ph = phases(&fill(&square(at), &p, 0.0, 1.0, false, 1.0, None, None), angle, 3.0);
                let b = breaks(&ph, 4.0);
                if ph.len() < 30 || b > 0 {
                    bad.push(format!("at {at}, {spacing} mm: {angle}°: {b} of {} rows", ph.len()));
                }
            }
        }
        assert!(bad.is_empty(), "{}", bad.join("\n"));
    }

    /// The extra rows sewn into a gap go on counting from the last row of the section.
    #[test]
    fn gap_rows_go_one_step_on() {
        let u = vec![SubPath::polyline(&[pt(100.0, 100.0), pt(160.0, 100.0), pt(160.0, 124.0), pt(135.0, 124.0), pt(135.0, 110.0), pt(125.0, 110.0), pt(125.0, 124.0), pt(100.0, 124.0)], true)];
        for route in [crate::model::TatamiRoute::default(), crate::model::TatamiRoute::InkStitch] {
            for spacing in [0.35, 0.4] {
                let p = FillParams { underlay: false, angle: 0.0, row_spacing: spacing, max_stitch_length: 3.0, staggers: 4, gap_fill_rows: 4, tatami_route: route, ..Default::default() };
                // the rows alone, without the points of the way between two sections
                let on_row = |y: f64| ((y / spacing).rem_euclid(1.0) - 0.5).abs() < 1e-3;
                let runs: Vec<Run> = fill(&u, &p, 0.0, 1.0, false, 1.0, None, None).into_iter().map(|r| r.into_iter().filter(|q| on_row(q.0.y)).collect()).collect();
                let ph = phases(&runs, 0.0, 3.0);
                assert!(ph.len() > 40 && breaks(&ph, 4.0) == 0, "{route:?}, {spacing} mm: {} breaks of {}", breaks(&ph, 4.0), ph.len());
            }
        }
    }
}
