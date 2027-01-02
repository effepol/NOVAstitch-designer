//! NOVAstitch (module n): stitch varieties of the tatami rows and of the
//! split satin stitches.
//!
//! A variety replaces Filum's even stitch with a sequence of lengths (e.g.
//! 4–2–4–2 mm) and its regular stagger with a sequence of shifts from row to
//! row (e.g. 0, ⅓, ⅔ of the sequence); or with random lengths and shifts
//! inside a range, repeatable with the object's seed. Which wins, for lengths
//! and shifts each: the random range, then the sequence, then Filum's value.
//! Fields absent: no variety, Filum's own code sews (the same stitches as
//! before).
//!
//! Declared from `fill.rs` (`#[path]`), so `stitches/mod.rs` is not touched.

use crate::prng::Stream;

/// Shortest length a variety sews (mm): smaller values are raised to it.
const MIN_LEN: f64 = 0.1;
/// More needle points than this on one line: something is wrong, stop there.
const MAX_POINTS: usize = 100_000;

// ---- narrow satins (the human decision-maker, 04/12): a satin stitch up to the variety's longest
// length is no longer left whole when the column is wider than 2 mm

/// Satin columns this wide or narrower are never split by a variety (mm).
pub(crate) const SATIN_MIN_WIDTH: f64 = 2.0;
/// A stitch runs a little slanted across the column (the spacing): it may be this much
/// longer than the column is wide and still count as that width (mm).
pub(crate) const SATIN_WIDTH_TOLERANCE: f64 = 0.1;
/// In a narrow satin no piece is shorter than this (mm).
pub(crate) const NARROW_MIN_PIECE: f64 = 0.5;

#[derive(Debug, Clone, PartialEq)]
pub(crate) enum Lengths {
    /// Filum's even stitch.
    Fixed(f64),
    /// Used in turn.
    Pattern(Vec<f64>),
    /// Random between the two (mm).
    Range(f64, f64),
}

#[derive(Debug, Clone, PartialEq)]
pub(crate) enum Shifts {
    /// Filum's stagger: row `k` starts `(k / n) mod 1` of a period on.
    Stagger(u32),
    /// Row `k` starts `pattern[k mod len]` of a period on.
    Pattern(Vec<f64>),
    /// Random share of a period between the two.
    Range(f64, f64),
}

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Variety {
    pub lengths: Lengths,
    pub shifts: Shifts,
    pub seed: u32,
}

/// A sequence of lengths: positive finite values, at least [`MIN_LEN`].
fn lengths_of(v: &[f64]) -> Option<Vec<f64>> {
    let v: Vec<f64> = v.iter().filter(|x| x.is_finite() && **x > 0.0).map(|x| x.max(MIN_LEN)).collect();
    (!v.is_empty()).then_some(v)
}

/// A sequence of shifts: finite values.
fn shifts_of(v: &[f64]) -> Option<Vec<f64>> {
    let v: Vec<f64> = v.iter().copied().filter(|x| x.is_finite()).collect();
    (!v.is_empty()).then_some(v)
}

/// A range in order, both ends finite and not below `min`.
fn range_of(r: Option<[f64; 2]>, min: f64) -> Option<(f64, f64)> {
    let [a, b] = r?;
    if !a.is_finite() || !b.is_finite() {
        return None;
    }
    let (a, b) = (a.min(b).max(min), a.max(b).max(min));
    Some((a, b))
}

impl Variety {
    /// The variety of an object's fields, or `None` when it has none (Filum's
    /// stitches). `base_len` and `staggers` are Filum's values, used for what
    /// the variety leaves out.
    pub fn new(length_pattern: &[f64], offset_pattern: &[f64], length_range: Option<[f64; 2]>, offset_range: Option<[f64; 2]>, base_len: f64, staggers: u32, seed: u32) -> Option<Variety> {
        let lengths = match (range_of(length_range, MIN_LEN), lengths_of(length_pattern)) {
            (Some((a, b)), _) => Some(Lengths::Range(a, b)),
            (None, Some(p)) => Some(Lengths::Pattern(p)),
            _ => None,
        };
        let shifts = match (range_of(offset_range, f64::NEG_INFINITY), shifts_of(offset_pattern)) {
            (Some((a, b)), _) => Some(Shifts::Range(a, b)),
            (None, Some(p)) => Some(Shifts::Pattern(p)),
            _ => None,
        };
        if lengths.is_none() && shifts.is_none() {
            return None;
        }
        let base = if base_len.is_finite() && base_len > 0.0 { base_len.max(MIN_LEN) } else { 3.0 };
        Some(Variety { lengths: lengths.unwrap_or(Lengths::Fixed(base)), shifts: shifts.unwrap_or(Shifts::Stagger(staggers.max(1))), seed })
    }

    /// The length the shifts are a share of (mm): the whole sequence, the
    /// middle of the range, or the even stitch.
    pub fn period(&self) -> f64 {
        match &self.lengths {
            Lengths::Fixed(l) => *l,
            Lengths::Pattern(p) => p.iter().sum(),
            Lengths::Range(a, b) => (a + b) / 2.0,
        }
    }

    /// The longest stitch the variety makes (mm): satin stitches up to this stay whole.
    pub fn longest(&self) -> f64 {
        match &self.lengths {
            Lengths::Fixed(l) => *l,
            Lengths::Pattern(p) => p.iter().copied().fold(0.0, f64::max),
            Lengths::Range(_, b) => *b,
        }
    }

    /// The variety for a satin stitch `d` mm long, up to its longest length (a narrow
    /// satin): every length (and the random range) scaled by `d` ÷ period, never enlarged,
    /// and only the first two shifts of the sequence. The satin then splits it once.
    pub fn narrow(&self, d: f64) -> Variety {
        let f = (d / self.period()).clamp(0.0, 1.0);
        let lengths = match &self.lengths {
            Lengths::Fixed(l) => Lengths::Fixed((l * f).max(MIN_LEN)),
            Lengths::Pattern(p) => Lengths::Pattern(p.iter().map(|l| (l * f).max(MIN_LEN)).collect()),
            Lengths::Range(a, b) => Lengths::Range((a * f).max(MIN_LEN), (b * f).max(MIN_LEN)),
        };
        let shifts = match &self.shifts {
            Shifts::Pattern(p) => Shifts::Pattern(p.iter().take(2).copied().collect()),
            Shifts::Stagger(n) if *n > 1 => Shifts::Pattern(vec![0.0, 1.0 / *n as f64]),
            Shifts::Stagger(_) => Shifts::Pattern(vec![0.0]),
            Shifts::Range(a, b) => Shifts::Range(*a, *b),
        };
        Variety { lengths, shifts, seed: self.seed }
    }

    /// Row (or satin stitch) `row`'s shift, as a share of the period.
    fn shift(&self, row: i64) -> f64 {
        match &self.shifts {
            Shifts::Stagger(n) => (row as f64 / *n as f64).rem_euclid(1.0),
            Shifts::Pattern(p) => p[row.rem_euclid(p.len() as i64) as usize],
            Shifts::Range(a, b) => a + (b - a) * crate::prng::uniform(self.seed, 0x7A71_E7A0, row as u64),
        }
    }

    /// Needle points of line `row` between `x0` and `x1` (positions along the
    /// line, ascending), leaving out those within `gap` of either end. The
    /// points lie on a grid that is the same for every line with the same
    /// shift, so the pattern lines up across a fill however its rows are cut.
    pub fn points(&self, row: i64, x0: f64, x1: f64, gap: f64) -> Vec<f64> {
        let mut out = Vec::new();
        if !(x1 > x0) || !x0.is_finite() || !x1.is_finite() {
            return out;
        }
        let period = self.period();
        let shift = self.shift(row) * period;
        let k0 = ((x0 - shift) / period).floor();
        let mut x = shift + k0 * period;
        let (lo, hi) = (x0 + gap, x1 - gap);
        let keep = |x: f64, out: &mut Vec<f64>| {
            if x > lo && x < hi {
                out.push(x);
            }
        };
        match &self.lengths {
            Lengths::Fixed(_) | Lengths::Pattern(_) => {
                let steps: Vec<f64> = match &self.lengths {
                    Lengths::Fixed(l) => vec![*l],
                    Lengths::Pattern(p) => p.clone(),
                    Lengths::Range(..) => unreachable!(),
                };
                let mut i = 0usize;
                while x < hi && out.len() < MAX_POINTS {
                    keep(x, &mut out);
                    x += steps[i % steps.len()];
                    i += 1;
                }
            }
            Lengths::Range(a, b) => {
                // a random walk from the grid point before the line: the same
                // row and grid point always give the same lengths
                let stream = (row as u64).wrapping_mul(0x9E37_79B9_7F4A_7C15) ^ (k0 as i64 as u64).wrapping_mul(0xC2B2_AE3D_27D4_EB4F) ^ 0x7A71_E7A1;
                let mut rng = Stream::new(self.seed, stream);
                while x < hi && out.len() < MAX_POINTS {
                    keep(x, &mut out);
                    x += a + (b - a) * rng.next();
                }
            }
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn gaps(v: &[f64]) -> Vec<f64> {
        v.windows(2).map(|w| w[1] - w[0]).collect()
    }

    #[test]
    fn nothing_set_is_no_variety() {
        assert_eq!(Variety::new(&[], &[], None, None, 3.0, 4, 1), None);
        // values that cannot be sewn count as absent
        assert_eq!(Variety::new(&[0.0, -1.0, f64::NAN], &[f64::INFINITY], Some([f64::NAN, 2.0]), None, 3.0, 4, 1), None);
    }

    #[test]
    fn a_pattern_alternates_and_repeats_on_a_grid() {
        let v = Variety::new(&[4.0, 2.0], &[], None, None, 3.0, 1, 1).unwrap();
        let p = v.points(0, 0.5, 30.0, 0.25);
        let g = gaps(&p);
        for w in g.windows(2) {
            assert!((w[0] + w[1] - 6.0).abs() < 1e-9 && (w[0] - 4.0).abs().min((w[0] - 2.0).abs()) < 1e-9, "{g:?}");
        }
        // the same points from another start: the grid does not move
        let q = v.points(0, 3.0, 30.0, 0.25);
        assert!(q.iter().all(|x| p.iter().any(|y| (x - y).abs() < 1e-9)));
    }

    #[test]
    fn shifts_are_a_share_of_the_period() {
        let v = Variety::new(&[4.0, 2.0], &[0.0, 1.0 / 3.0, 2.0 / 3.0], None, None, 3.0, 1, 1).unwrap();
        for row in 0..6 {
            let p = v.points(row, 0.0, 40.0, 0.25);
            let s = (row % 3) as f64 * 2.0;
            assert!(p.iter().all(|x| ((x - s).rem_euclid(6.0) - 0.0).abs() < 1e-6 || ((x - s).rem_euclid(6.0) - 4.0).abs() < 1e-6), "row {row}: {p:?}");
        }
    }

    #[test]
    fn a_range_is_random_inside_and_repeatable() {
        let v = Variety::new(&[], &[], Some([4.5, 2.5]), Some([0.0, 1.0]), 3.0, 4, 7).unwrap();
        let p = v.points(3, 0.0, 50.0, 0.25);
        assert!(gaps(&p).iter().all(|g| (2.5 - 1e-9..=4.5 + 1e-9).contains(g)));
        assert_eq!(p, v.points(3, 0.0, 50.0, 0.25));
        let w = Variety { seed: 8, ..v.clone() };
        assert_ne!(p, w.points(3, 0.0, 50.0, 0.25));
    }

    #[test]
    fn the_range_wins_over_the_pattern() {
        let v = Variety::new(&[4.0, 2.0], &[0.0, 0.5], Some([2.5, 4.5]), Some([0.0, 1.0]), 3.0, 4, 1).unwrap();
        assert_eq!(v.lengths, Lengths::Range(2.5, 4.5));
        assert_eq!(v.shifts, Shifts::Range(0.0, 1.0));
    }

    /// n.1: the plan of a test file, as a fingerprint (FNV-1a of every
    /// stitch, coordinates to 1e-6 mm).
    fn fingerprint(file: &str) -> (usize, u64) {
        let text = std::fs::read_to_string(format!("{}/../../schema/examples/{file}", env!("CARGO_MANIFEST_DIR"))).unwrap();
        let doc: crate::model::Document = serde_json::from_str(&text).unwrap();
        let plan = crate::assemble::Engine::new().plan(&doc);
        let mut h: u64 = 0xcbf2_9ce4_8422_2325;
        for s in &plan.stitches {
            for v in [(s.x * 1e6).round() as i64 as u64, (s.y * 1e6).round() as i64 as u64, s.flags as u64, s.object as u64] {
                for b in v.to_le_bytes() {
                    h = (h ^ b as u64).wrapping_mul(0x100_0000_01b3);
                }
            }
        }
        (plan.stitches.len(), h)
    }

    #[test]
    fn n1_old_files_sew_as_before() {
        // taken on main before module n (26/11): tatami and satin of the test files
        let text = std::fs::read_to_string(format!("{}/../../schema/examples/completo.nsd", env!("CARGO_MANIFEST_DIR"))).unwrap();
        assert!(text.contains("\"tatami\"") && text.contains("\"satin\""));
        // NOVAstitch (module 0, contract rev 2050): the test files have «Remove hidden stitching» on, now read
        // and ignored: every fill is sewn whole, so the fingerprints were taken again
        // (before: 12550 stitches, 17125093263148416306 and 10481459970429607690)
        // and again for board B96: the tatami's rows are counted, none repeats or skips a step of the stagger
        // (before: 16849 stitches, 11429416334760522257 and 3669271835438036783)
        assert_eq!(fingerprint("Stemma.filum"), (16852, 6072665854464664526));
        assert_eq!(fingerprint("Stemma.nsd"), (16852, 11124410600752202704));
        assert_eq!(fingerprint("completo.nsd"), (16852, 11124410600752202704));
    }

    // ---- tatami (n.2–n.6) ----

    use crate::model::{FillParams, SubPath};
    use crate::plan::flags;

    fn square(s: f64) -> Vec<SubPath> {
        vec![SubPath::polyline(&[crate::geom::pt(0.0, 0.0), crate::geom::pt(s, 0.0), crate::geom::pt(s, s), crate::geom::pt(0.0, s)], true)]
    }

    fn tatami(p: &FillParams) -> Vec<Vec<f64>> {
        tatami_on(&square(12.0), p)
    }

    /// The top rows of a tatami at angle 0: the x of every needle point, row by row (ascending y).
    fn tatami_on(paths: &[SubPath], p: &FillParams) -> Vec<Vec<f64>> {
        let p = FillParams { underlay: false, angle: 0.0, ..p.clone() };
        let runs = super::super::fill_on(paths, &p, &crate::model::Fabric::Cotton.profile(), None, None);
        let mut rows: Vec<(f64, Vec<f64>)> = Vec::new();
        for r in &runs {
            for &(q, f) in r {
                if f & (flags::UNDERLAY | flags::TRAVEL) != 0 {
                    continue;
                }
                match rows.iter_mut().find(|(y, _)| (y - q.y).abs() < 1e-6) {
                    Some((_, xs)) => xs.push(q.x),
                    None => rows.push((q.y, vec![q.x])),
                }
            }
        }
        rows.sort_by(|a, b| a.0.total_cmp(&b.0));
        rows.into_iter()
            .map(|(_, mut xs)| {
                xs.sort_by(f64::total_cmp);
                xs.dedup_by(|a, b| (*a - *b).abs() < 1e-9);
                xs
            })
            .filter(|xs| xs.len() > 3)
            .collect()
    }

    /// The stitches inside a row: all but the first and the last.
    fn inner(xs: &[f64]) -> Vec<f64> {
        let g = gaps(xs);
        g[1..g.len() - 1].to_vec()
    }

    fn lungo_corto() -> FillParams {
        FillParams { length_pattern: vec![4.0, 2.0], ..Default::default() }
    }

    #[test]
    fn n2_tatami_length_pattern_alternates() {
        let rows = tatami(&lungo_corto());
        assert!(rows.len() > 20);
        for xs in &rows {
            let g = inner(xs);
            for (i, w) in g.windows(2).enumerate() {
                let ok = ((w[0] - 4.0).abs() < 0.05 && (w[1] - 2.0).abs() < 0.05) || ((w[0] - 2.0).abs() < 0.05 && (w[1] - 4.0).abs() < 0.05);
                assert!(ok, "stitch {i} of {g:?}");
            }
        }
    }

    /// The row's shift on a 4–2 grid (0, 2 or 4 mm), if every inner point is on it.
    fn shift_of(xs: &[f64]) -> Option<f64> {
        [0.0, 2.0, 4.0].into_iter().find(|s| {
            xs[1..xs.len() - 1].iter().all(|x| {
                let m = (x - s).rem_euclid(6.0);
                m.min(6.0 - m) < 0.05 || (m - 4.0).abs() < 0.05
            })
        })
    }

    #[test]
    fn n3_tatami_offset_pattern_shifts_each_row() {
        let rows = tatami(&FillParams { offset_pattern: vec![0.0, 0.333333, 0.666667], ..lungo_corto() });
        let shifts: Vec<f64> = rows.iter().map(|xs| shift_of(xs).unwrap_or_else(|| panic!("{xs:?}"))).collect();
        // row k is (k mod 3) × 2 mm on: from row to row 2 mm more
        for w in shifts.windows(2) {
            assert!(((w[1] - w[0]).rem_euclid(6.0) - 2.0).abs() < 1e-6, "{shifts:?}");
        }
    }

    fn all_inner(rows: &[Vec<f64>]) -> Vec<f64> {
        rows.iter().flat_map(|xs| inner(xs)).collect()
    }

    #[test]
    fn n4_tatami_length_range_is_random_and_repeatable() {
        let p = FillParams { length_range: Some([2.5, 4.5]), seed: 3, ..Default::default() };
        let a = tatami(&p);
        let g = all_inner(&a);
        assert!(g.len() > 50 && g.iter().all(|l| (2.5 - 1e-6..=4.5 + 1e-6).contains(l)), "{g:?}");
        // not even: several lengths
        assert!(g.iter().any(|l| (l - g[0]).abs() > 0.2));
        assert_eq!(a, tatami(&p), "same seed, same stitches");
        assert_ne!(a, tatami(&FillParams { seed: 4, ..p }), "another seed, other stitches");
    }

    #[test]
    fn n5_tatami_offset_range_is_inside_and_repeatable() {
        // even 3 mm stitches: a row's shift is its first inner point modulo 3
        let p = FillParams { max_stitch_length: 3.0, offset_range: Some([0.2, 0.5]), seed: 5, ..Default::default() };
        let a = tatami(&p);
        for xs in &a {
            let s = xs[1].rem_euclid(3.0) / 3.0;
            assert!((0.2 - 1e-6..=0.5 + 1e-6).contains(&s), "{s} {xs:?}");
        }
        let firsts: Vec<f64> = a.iter().map(|xs| xs[1]).collect();
        assert!(firsts.iter().any(|x| (x - firsts[0]).abs() > 0.05), "the shifts vary");
        assert_eq!(a, tatami(&p));
        assert_ne!(a, tatami(&FillParams { seed: 6, ..p }));
    }

    #[test]
    fn n6_the_range_wins_over_the_sequence() {
        let both = FillParams { length_range: Some([2.5, 4.5]), offset_range: Some([0.0, 1.0]), offset_pattern: vec![0.0, 0.5], seed: 2, ..lungo_corto() };
        let only = FillParams { length_pattern: vec![], offset_pattern: vec![], ..both.clone() };
        assert_eq!(tatami(&both), tatami(&only));
    }

    #[test]
    fn the_underlay_keeps_filum_s_stitches() {
        let under = |p: &FillParams| -> Vec<crate::geom::Point> {
            let p = FillParams { underlay: true, ..p.clone() };
            super::super::fill_on(&square(12.0), &p, &crate::model::Fabric::Cotton.profile(), None, None).iter().flatten().filter(|x| x.1 & flags::UNDERLAY != 0).map(|x| x.0).collect()
        };
        assert_eq!(under(&lungo_corto()), under(&FillParams::default()));
    }

    #[test]
    fn n12_tatami_fields_round_trip_and_stay_out_when_absent() {
        let json = r#"{"lengthPattern":[4.0,2.0],"offsetPattern":[0.0,0.333333,0.666667],"lengthRange":[2.5,4.5],"offsetRange":[0.0,1.0]}"#;
        let p: FillParams = serde_json::from_str(json).unwrap();
        assert_eq!(p.offset_pattern, vec![0.0, 0.333333, 0.666667]);
        let back = serde_json::to_value(&p).unwrap();
        for k in ["lengthPattern", "offsetPattern", "lengthRange", "offsetRange"] {
            assert_eq!(back[k], serde_json::from_str::<serde_json::Value>(json).unwrap()[k], "{k}");
        }
        let plain = serde_json::to_value(FillParams::default()).unwrap();
        for k in ["lengthPattern", "offsetPattern", "lengthRange", "offsetRange"] {
            assert!(plain.get(k).is_none(), "{k} written when absent");
        }
    }

    // ---- satin (n.7–n.12) ----

    use crate::geom::{pt, Point};
    use crate::model::SatinParams;

    fn line(a: Point, b: Point) -> SubPath {
        SubPath::polyline(&[a, b], false)
    }

    /// Two rails along x, `w` apart, 20 mm long.
    fn rails(w: f64) -> Vec<SubPath> {
        vec![line(pt(0.0, 0.0), pt(20.0, 0.0)), line(pt(0.0, w), pt(20.0, w))]
    }

    fn satin_base() -> SatinParams {
        SatinParams { center_walk: false, short_stitch_inset: 0.0, pull_comp: 0.0, ..Default::default() }
    }

    fn sewn(paths: &[SubPath], p: &SatinParams) -> Vec<(Point, u8)> {
        super::super::super::satin::satin(paths, p, 0.0, 1.0).into_iter().flatten().collect()
    }

    /// The cover's stitches from rail to rail, as their points (rails at y 0 and `w`).
    fn rail_stitches(paths: &[SubPath], p: &SatinParams, w: f64) -> Vec<Vec<Point>> {
        let top: Vec<Point> = sewn(paths, p).into_iter().filter(|x| x.1 == 0).map(|x| x.0).collect();
        let on_rail = |q: &Point| q.y.abs() < 0.05 || (q.y - w).abs() < 0.05;
        let mut out = Vec::new();
        let mut cur: Vec<Point> = Vec::new();
        for q in top {
            cur.push(q);
            if on_rail(&q) {
                if cur.len() > 1 {
                    out.push(cur.clone());
                }
                cur = vec![q];
            }
        }
        out
    }

    fn pieces(st: &[Point]) -> Vec<f64> {
        st.windows(2).map(|w| w[0].dist(w[1])).collect()
    }

    #[test]
    fn n7_satin_split_length_pattern() {
        let p = SatinParams { split_length_pattern: vec![4.0, 2.0], ..satin_base() };
        let st = rail_stitches(&rails(10.0), &p, 10.0);
        assert!(st.len() > 40);
        for s in &st {
            let g = pieces(s);
            assert!(g.len() >= 3, "a 10 mm stitch is split: {g:?}");
            assert!(g.iter().all(|l| *l <= 4.0 + 0.05), "{g:?}");
            for l in &g[1..g.len() - 1] {
                assert!((l - 4.0).abs() < 0.05 || (l - 2.0).abs() < 0.05, "{g:?}");
            }
        }
        // narrower than 4 mm (decision of 04/12): split once, scaled; 2 mm and less: whole
        for s in rail_stitches(&rails(3.5), &p, 3.5) {
            assert!(s.len() <= 3, "{s:?}");
        }
        for s in rail_stitches(&rails(2.0), &p, 2.0) {
            assert_eq!(s.len(), 2, "{s:?}");
        }
    }

    /// A stitch's split points as distances from its end on the first rail (y 0).
    fn from_rail0(s: &[Point]) -> Vec<f64> {
        let a = if s[0].y.abs() < 0.05 { s[0] } else { *s.last().unwrap() };
        s[1..s.len() - 1].iter().map(|q| q.dist(a)).collect()
    }

    #[test]
    fn n8_satin_offsets_and_random() {
        let p = SatinParams { split_length_pattern: vec![4.0, 2.0], split_offset_pattern: vec![0.0, 0.333333, 0.666667], ..satin_base() };
        let st = rail_stitches(&rails(14.0), &p, 14.0);
        let shifts: Vec<f64> = st
            .iter()
            .map(|s| {
                let d = from_rail0(s);
                [0.0, 2.0, 4.0]
                    .into_iter()
                    .find(|sh| d.iter().all(|x| {
                        let m = (x - sh).rem_euclid(6.0);
                        m.min(6.0 - m) < 0.05 || (m - 4.0).abs() < 0.05
                    }))
                    .unwrap_or_else(|| panic!("{d:?}"))
            })
            .collect();
        // stitch k is (k mod 3) × 2 mm on
        for w in shifts.windows(2) {
            assert!(((w[1] - w[0]).rem_euclid(6.0) - 2.0).abs() < 1e-6, "{shifts:?}");
        }
        // random lengths: inside the range, repeatable with the seed
        let r = SatinParams { split_length_range: Some([2.5, 4.5]), random_seed: 3, ..satin_base() };
        let a = rail_stitches(&rails(14.0), &r, 14.0);
        let inner: Vec<f64> = a.iter().flat_map(|s| { let g = pieces(s); g[1..g.len() - 1].to_vec() }).collect();
        assert!(inner.len() > 40 && inner.iter().all(|l| (2.5 - 1e-6..=4.5 + 1e-6).contains(l)), "{inner:?}");
        assert_eq!(a, rail_stitches(&rails(14.0), &r, 14.0));
        assert_ne!(a, rail_stitches(&rails(14.0), &SatinParams { random_seed: 4, ..r.clone() }, 14.0));
        // random shifts: inside the range (even 3 mm pieces)
        let o = SatinParams { max_stitch_length: 3.0, split_offset_range: Some([0.2, 0.5]), random_seed: 5, ..satin_base() };
        let b = rail_stitches(&rails(14.0), &o, 14.0);
        for s in &b {
            let sh = from_rail0(s).into_iter().fold(f64::INFINITY, f64::min).rem_euclid(3.0) / 3.0;
            assert!((0.2 - 1e-6..=0.5 + 1e-6).contains(&sh), "{sh}");
        }
        assert_eq!(b, rail_stitches(&rails(14.0), &o, 14.0));
        assert_ne!(b, rail_stitches(&rails(14.0), &SatinParams { random_seed: 6, ..o.clone() }, 14.0));
    }

    /// Bisatin checks on a column 8 mm wide (rails, or a centre line).
    fn check_bisatin(paths: &[SubPath], p: &SatinParams, y0: f64) {
        let p = SatinParams { bisatin: true, ..p.clone() };
        let runs = super::super::super::satin::satin(paths, &p, 0.0, 1.0);
        assert_eq!(runs.len(), 1, "one run: no trim, no jump");
        let all: Vec<(Point, u8)> = runs.into_iter().flatten().collect();
        assert!(all.iter().all(|x| x.1 & (flags::JUMP | flags::TRIM) == 0));
        let top: Vec<(usize, Point)> = all.iter().enumerate().filter(|x| x.1 .1 == 0).map(|(i, x)| (i, x.0)).collect();
        // every cover stitch across half the width
        let across: Vec<f64> = top.windows(2).filter(|w| w[1].0 == w[0].0 + 1).map(|w| (w[1].1.y - w[0].1.y).abs()).filter(|d| *d > 1.0).collect();
        assert!(across.len() > 60 && across.iter().all(|d| (d - 4.0).abs() < 0.1), "{across:?}");
        // the first column on one half, then the second on the other, sewn back
        let first_half = |q: Point| (q.y - y0) < 4.0 + 0.05;
        let k = top.iter().position(|x| !first_half(x.1)).unwrap();
        let (a, b) = (&top[..k], &top[k..]);
        assert!(a.iter().all(|x| first_half(x.1)) && b.iter().all(|x| (x.1.y - y0) > 4.0 - 0.05));
        assert!(a.first().unwrap().1.x < a.last().unwrap().1.x, "first: start to end");
        assert!(b.first().unwrap().1.x > b.last().unwrap().1.x, "second: end to start");
        // the second begins near where the first ended
        let end_a = a.last().unwrap().0;
        let start_b = all[end_a + 1..].iter().find(|x| x.1 & flags::TRAVEL == 0).unwrap().0;
        assert!(all[end_a].0.dist(start_b) < 5.0, "{:?} {:?}", all[end_a].0, start_b);
        // underlay in each column
        let under: Vec<Point> = all.iter().filter(|x| x.1 & flags::UNDERLAY != 0).map(|x| x.0).collect();
        assert!(under.iter().any(|q| (q.y - y0 - 2.0).abs() < 0.3) && under.iter().any(|q| (q.y - y0 - 6.0).abs() < 0.3), "{under:?}");
    }

    #[test]
    fn n9_bisatin_two_half_columns() {
        let p = SatinParams { center_walk: true, ..satin_base() };
        check_bisatin(&rails(8.0), &p, 0.0);
        // a centre line with a width
        check_bisatin(&[line(pt(0.0, 4.0), pt(20.0, 4.0))], &SatinParams { width: 8.0, ..p.clone() }, 0.0);
    }

    #[test]
    fn n10_bisatin_keeps_the_sequence_in_both_columns() {
        let p = SatinParams { bisatin: true, split_length_pattern: vec![4.0, 2.0], ..satin_base() };
        let top: Vec<Point> = sewn(&rails(16.0), &p).into_iter().filter(|x| x.1 == 0).map(|x| x.0).collect();
        let on = |q: &Point| [0.0, 8.0, 16.0].iter().any(|y| (q.y - y).abs() < 0.05);
        let mut split = [0usize; 2];
        let mut cur = vec![top[0]];
        for q in &top[1..] {
            cur.push(*q);
            if on(q) {
                let g = pieces(&cur);
                for l in &g[1..g.len().saturating_sub(1)] {
                    assert!((l - 4.0).abs() < 0.05 || (l - 2.0).abs() < 0.05, "{g:?}");
                }
                if g.len() >= 3 {
                    split[(cur[1].y > 8.0) as usize] += 1;
                }
                cur = vec![*q];
            }
        }
        assert!(split[0] > 20 && split[1] > 20, "{split:?}");
    }

    #[test]
    fn n12_satin_fields_round_trip_and_stay_out_when_absent() {
        let json = r#"{"splitLengthPattern":[4.0,2.0],"splitOffsetPattern":[0.0,0.5],"splitLengthRange":[2.5,4.5],"splitOffsetRange":[0.0,1.0],"bisatin":true}"#;
        let p: SatinParams = serde_json::from_str(json).unwrap();
        assert!(p.bisatin);
        let back = serde_json::to_value(&p).unwrap();
        let want: serde_json::Value = serde_json::from_str(json).unwrap();
        for k in ["splitLengthPattern", "splitOffsetPattern", "splitLengthRange", "splitOffsetRange", "bisatin"] {
            assert_eq!(back[k], want[k], "{k}");
        }
        let plain = serde_json::to_value(SatinParams::default()).unwrap();
        for k in ["splitLengthPattern", "splitOffsetPattern", "splitLengthRange", "splitOffsetRange", "bisatin"] {
            assert!(plain.get(k).is_none(), "{k} written when absent");
        }
    }

    // ---- the library's tatami varieties (the human decision-maker, 01/12): one length, a shift per row

    /// The top rows of a 30×30 mm tatami at angle 0: (row number, inner needle points).
    fn numbered_rows(p: &FillParams) -> Vec<(i64, Vec<f64>)> {
        let fabric = crate::model::Fabric::Cotton.profile();
        let p = FillParams { underlay: false, angle: 0.0, ..p.clone() };
        let spacing = (p.row_spacing * fabric.density_scale).max(0.1);
        let runs = super::super::fill_on(&square(30.0), &p, &fabric, None, None);
        let mut rows: Vec<(f64, Vec<f64>)> = Vec::new();
        for &(q, f) in runs.iter().flatten() {
            if f & (flags::UNDERLAY | flags::TRAVEL) != 0 {
                continue;
            }
            match rows.iter_mut().find(|(y, _)| (y - q.y).abs() < 1e-6) {
                Some((_, xs)) => xs.push(q.x),
                None => rows.push((q.y, vec![q.x])),
            }
        }
        rows.into_iter()
            .filter(|(_, xs)| xs.len() > 3)
            .map(|(y, mut xs)| {
                xs.sort_by(f64::total_cmp);
                xs.dedup_by(|a, b| (*a - *b).abs() < 1e-9);
                ((y / spacing).round() as i64, xs[1..xs.len() - 1].to_vec())
            })
            .collect()
    }

    fn library(id: &str) -> serde_json::Value {
        let text = std::fs::read_to_string(format!("{}/../../ui/src/nova/varieties/library/{id}.json", env!("CARGO_MANIFEST_DIR"))).unwrap();
        serde_json::from_str(&text).unwrap()
    }

    #[test]
    fn library_tatami_rows_fall_on_their_shift() {
        for id in ["piatto", "multicolonna", "rotante", "zigzag", "mattoni"] {
            let v = library(id);
            assert_eq!(v["type"], "tatami", "{id}");
            let p: FillParams = serde_json::from_value(v["values"].clone()).unwrap();
            let len = p.max_stitch_length;
            let shifts = p.offset_pattern.clone();
            assert!(p.length_pattern.is_empty() && len > 0.0 && !shifts.is_empty(), "{id}: one length and the shifts");
            let rows = numbered_rows(&p);
            assert!(rows.len() > 2 * shifts.len(), "{id}: {} rows", rows.len());
            for (k, xs) in &rows {
                // row k's needle points at shift[k mod n] × length, on a grid of the length (100 % = 0 %)
                let want = shifts[k.rem_euclid(shifts.len() as i64) as usize] * len;
                for x in xs {
                    let m = (x - want).rem_euclid(len);
                    assert!(m.min(len - m) < 0.01, "{id}: row {k}, point {x}, shift {want}");
                }
                assert!(gaps(xs).iter().all(|g| (g - len).abs() < 0.01), "{id}: row {k}, even stitches of {len} mm");
            }
        }
    }

    #[test]
    fn multicolonna_lines_all_rows_up() {
        let p: FillParams = serde_json::from_value(library("multicolonna")["values"].clone()).unwrap();
        let rows = numbered_rows(&p);
        let first = rows[0].1[0].rem_euclid(p.max_stitch_length);
        for (_, xs) in &rows {
            for x in xs {
                let m = (x - first).rem_euclid(p.max_stitch_length);
                assert!(m.min(p.max_stitch_length - m) < 0.01, "every row on the same columns");
            }
        }
    }

    // ---- narrow satins (decision of 04/12): every variety of the satin, column widths 2.0–4.0 and 6.0 mm

    /// The satin varieties of the tests: Lungo-corto, Casuale, a user's sequence, a shift alone.
    fn satin_varieties() -> Vec<(&'static str, SatinParams)> {
        vec![
            ("lungo-corto", SatinParams { split_length_pattern: vec![4.0, 2.0], split_offset_pattern: vec![0.0, 0.333333, 0.666667], ..satin_base() }),
            ("casuale", SatinParams { split_length_range: Some([2.5, 4.5]), split_offset_range: Some([0.0, 1.0]), random_seed: 1, ..satin_base() }),
            ("sequenza utente", SatinParams { split_length_pattern: vec![3.0, 1.0], split_offset_pattern: vec![0.0, 0.5], ..satin_base() }),
            ("solo spostamento", SatinParams { max_stitch_length: 3.0, split_offset_pattern: vec![0.0, 0.5], ..satin_base() }),
        ]
    }

    /// The cover of a satin `w` wide as a fingerprint (count, FNV-1a of the points to 1e-6 mm).
    fn satin_fingerprint(p: &SatinParams, w: f64) -> (usize, u64) {
        let top: Vec<Point> = sewn(&rails(w), p).into_iter().filter(|x| x.1 == 0).map(|x| x.0).collect();
        let mut h: u64 = 0xcbf2_9ce4_8422_2325;
        for q in &top {
            for v in [(q.x * 1e6).round() as i64 as u64, (q.y * 1e6).round() as i64 as u64] {
                for b in v.to_le_bytes() {
                    h = (h ^ b as u64).wrapping_mul(0x100_0000_01b3);
                }
            }
        }
        (top.len(), h)
    }

    /// The longest length of each test variety (mm).
    fn longest_of(name: &str) -> f64 {
        match name {
            "lungo-corto" => 4.0,
            "casuale" => 4.5,
            _ => 3.0,
        }
    }

    #[test]
    fn narrow_satin_six_mm_sews_as_before() {
        // taken on main faa704b before the change (04/12)
        let want = [(237, 18098896689934353016u64), (253, 11362395049309858976), (355, 11574968187368672676), (254, 1575790292361183028)];
        for ((name, p), w) in satin_varieties().into_iter().zip(want) {
            assert_eq!(satin_fingerprint(&p, 6.0), w, "{name}: 6 mm as before");
        }
    }

    #[test]
    fn narrow_satin_two_mm_stays_whole() {
        for (name, p) in satin_varieties() {
            for s in rail_stitches(&rails(2.0), &p, 2.0) {
                assert_eq!(s.len(), 2, "{name}: a 2.0 mm column is never split");
            }
            // the width, not the stitch with its compensation: 2.0 mm with 0.4 mm of compensation stays whole
            let comp = SatinParams { pull_comp: 0.4, ..p.clone() };
            let top: Vec<Point> = sewn(&rails(2.0), &comp).into_iter().filter(|x| x.1 == 0).map(|x| x.0).collect();
            // the stitches reach 0.2 mm past each rail: no needle point in between
            assert!(top.iter().all(|q| q.y < -0.15 || q.y > 2.15), "{name}: no split point inside a 2.0 mm column with compensation");
            // …and 2.5 mm with the same compensation is split
            let top: Vec<Point> = sewn(&rails(2.5), &comp).into_iter().filter(|x| x.1 == 0).map(|x| x.0).collect();
            assert!(top.iter().any(|q| q.y > 0.3 && q.y < 2.2), "{name}: a 2.5 mm column with compensation is split");
        }
    }

    #[test]
    fn narrow_satin_splits_once_with_the_first_two_shifts() {
        for w in [2.5, 3.0, 4.0] {
            for (name, p) in satin_varieties() {
                let st = rail_stitches(&rails(w), &p, w);
                let mut split = 0;
                for s in &st {
                    let d = s[0].dist(*s.last().unwrap());
                    if s.len() > 2 {
                        split += 1;
                    }
                    if d > longest_of(name) + 1e-9 {
                        continue; // above the longest length: as before
                    }
                    let g = pieces(s);
                    assert!(g.len() <= 2, "{name} {w} mm: at most one split ({g:?})");
                    assert!(g.iter().all(|l| *l >= 0.5 - 1e-6), "{name} {w} mm: no piece under 0.5 mm ({g:?})");
                }
                assert!(split * 4 >= st.len(), "{name} {w} mm: the variety works ({split} of {} split)", st.len());
            }
        }
        // Lungo-corto on 3 mm: long-short, short-long in turn (the first two shifts), every stitch split
        let (_, lc) = &satin_varieties()[0];
        let st = rail_stitches(&rails(3.0), lc, 3.0);
        let mut last: Option<bool> = None;
        for s in &st {
            let d = s[0].dist(*s.last().unwrap());
            let from_rail0 = if s[0].y.abs() < 0.05 { s.clone() } else { s.iter().rev().copied().collect() };
            let g = pieces(&from_rail0);
            assert_eq!(g.len(), 2, "every stitch split: {g:?}");
            let long_first = g[0] > g[1];
            let (l, sh) = if long_first { (g[0], g[1]) } else { (g[1], g[0]) };
            assert!((l - d * 4.0 / 6.0).abs() < 0.06 && (sh - d * 2.0 / 6.0).abs() < 0.06, "4:2 scaled to the stitch: {g:?}");
            if let Some(prev) = last {
                assert_ne!(prev, long_first, "long-short and short-long in turn");
            }
            last = Some(long_first);
        }
    }
}
