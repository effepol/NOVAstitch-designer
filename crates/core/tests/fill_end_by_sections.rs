//! NOVAstitch (rule 1922, rev 1952): a fill with its object's E is sewn by sections, as Ink/Stitch's
//! path: the road from S to E goes under rows not yet sewn, the rows cover it, the last row ends at E.
//! Without E, as before.

use filum_core::geom::{pt, Point};
use filum_core::model::{Fabric, FillMethod, FillParams, SubPath, TatamiRoute};
use filum_core::stitches::fill::fill_on_ends;

fn rect() -> Vec<SubPath> {
    vec![SubPath::polyline(&[pt(0.0, 0.0), pt(30.0, 0.0), pt(30.0, 20.0), pt(0.0, 20.0)], true)]
}
/// An L: two sections for the rows.
fn ell() -> Vec<SubPath> {
    vec![SubPath::polyline(&[pt(0.0, 0.0), pt(10.0, 0.0), pt(10.0, 20.0), pt(30.0, 20.0), pt(30.0, 30.0), pt(0.0, 30.0)], true)]
}

/// The stitches with S and E, as the engine sews an object with both (the user's start).
pub fn sew(paths: &[SubPath], p: &FillParams, s: Point, e: Option<Point>) -> Vec<(Point, u8)> {
    fill_on_ends(paths, p, &Fabric::Cotton.profile(), Some(s), e, true).into_iter().flatten().collect()
}

const TRAVEL: u8 = 128;
const UNDERLAY: u8 = 64;

/// How far the needle goes after the last stitch of a row (top, not travel) to the end.
pub fn tail(all: &[(Point, u8)]) -> f64 {
    let last = all.iter().rposition(|x| x.1 & (TRAVEL | UNDERLAY) == 0).unwrap();
    all[last..].windows(2).map(|w| w[0].0.dist(w[1].0)).sum()
}

/// The longest piece of travel (flag 128, or the road under the rows: any top step that is not
/// along a row) lying over rows already sewn (mm): rows in the row
/// frame (angle), a point is over sewn rows when sewn rows above and below it, close together, both
/// reach across it (a hair in from their ends).
pub fn over_sewn(all: &[(Point, u8)], angle: f64, spacing: f64) -> f64 {
    let a = angle.to_radians();
    let r = |p: Point| p.rotate(a);
    let mut rows: Vec<(f64, f64, f64)> = Vec::new();
    let (mut best, mut cur) = (0.0f64, 0.0f64);
    for w in all.windows(2) {
        let (p0, p1, f) = (r(w[0].0), r(w[1].0), w[1].1);
        if f & UNDERLAY != 0 {
            continue;
        }
        if f & TRAVEL == 0 && (p0.y - p1.y).abs() < 1e-6 {
            if (p0.x - p1.x).abs() > 1e-9 {
                rows.push((p0.y, p0.x.min(p1.x), p0.x.max(p1.x)));
            }
            cur = 0.0;
            continue;
        }
        let len = p0.dist(p1);
        let n = (len / 0.05).ceil().max(1.0) as usize;
        for k in 0..n {
            let q = p0 + (p1 - p0) * ((k as f64 + 0.5) / n as f64);
            let reach = |rw: &&(f64, f64, f64)| rw.1 + 0.2 < q.x && q.x < rw.2 - 0.2;
            let above = rows.iter().filter(reach).any(|rw| rw.0 <= q.y + 1e-9 && q.y - rw.0 <= 1.5 * spacing);
            let below = rows.iter().filter(reach).any(|rw| rw.0 >= q.y - 1e-9 && rw.0 - q.y <= 1.5 * spacing);
            if above && below {
                cur += len / n as f64;
                best = best.max(cur);
            } else {
                cur = 0.0;
            }
        }
    }
    best
}

/// S/E places: corners and middles of the sides.
fn rect_places() -> Vec<Point> {
    [(0.0, 0.0), (15.0, 0.0), (30.0, 0.0), (30.0, 10.0), (30.0, 20.0), (15.0, 20.0), (0.0, 20.0), (0.0, 10.0)].iter().map(|&(x, y)| pt(x, y)).collect()
}
fn ell_places() -> Vec<Point> {
    [(0.0, 0.0), (5.0, 0.0), (10.0, 0.0), (10.0, 10.0), (10.0, 20.0), (20.0, 20.0), (30.0, 20.0), (30.0, 25.0), (30.0, 30.0), (15.0, 30.0), (0.0, 30.0), (0.0, 15.0)]
        .iter()
        .map(|&(x, y)| pt(x, y))
        .collect()
}

fn params(angle: f64, route: TatamiRoute) -> FillParams {
    FillParams { method: FillMethod::Tatami, angle, tatami_route: route, ..FillParams::default() }
}

/// Every S and E pair on the sides and corners, rows at 0° and 45°: the last row ends within one
/// stitch of E, and no travel runs over sewn rows for more than 1 mm.
#[test]
fn with_e_the_last_row_ends_at_e_and_nothing_travels_over_sewn_rows() {
    let mut bad = Vec::new();
    for (name, shape, places) in [("rect", rect(), rect_places()), ("ell", ell(), ell_places())] {
        for angle in [0.0, 45.0] {
            let p = params(angle, TatamiRoute::OneWay);
            for &s in &places {
                for &e in &places {
                    if s.dist(e) < 1e-9 {
                        continue;
                    }
                    let all = sew(&shape, &p, s, Some(e));
                    let t = tail(&all);
                    let o = over_sewn(&all, angle, p.row_spacing);
                    if t > p.max_stitch_length || o > 1.0 {
                        bad.push(format!("{name} {angle}° S({}, {}) E({}, {}): tail {t:.2} over {o:.2}", s.x, s.y, e.x, e.y));
                    }
                    // the needle really ends at E
                    let last = all.last().unwrap().0;
                    assert!(last.dist(e) < 0.6, "{name} {angle}° S{s:?} E{e:?}: ends at {last:?}");
                }
            }
        }
    }
    assert!(bad.is_empty(), "{}", bad.join("\n"));
}

/// The case of S and E both on the starting side.
#[test]
fn s_and_e_on_the_same_side() {
    for angle in [0.0, 45.0] {
        let p = params(angle, TatamiRoute::OneWay);
        for (s, e) in [(pt(0.0, 0.0), pt(15.0, 0.0)), (pt(0.0, 0.0), pt(30.0, 0.0)), (pt(0.0, 0.0), pt(0.0, 20.0)), (pt(5.0, 0.0), pt(25.0, 0.0))] {
            let all = sew(&rect(), &p, s, Some(e));
            assert!(tail(&all) <= p.max_stitch_length, "{angle}° S{s:?} E{e:?}: tail {}", tail(&all));
            assert!(over_sewn(&all, angle, p.row_spacing) <= 1.0, "{angle}° S{s:?} E{e:?}");
        }
    }
}

/// A digest of the stitches (coordinates and flags, bit for bit).
fn digest(all: &[(Point, u8)]) -> u64 {
    let mut h: u64 = 0xcbf2_9ce4_8422_2325;
    for (p, f) in all {
        for v in [p.x.to_bits(), p.y.to_bits(), *f as u64] {
            h ^= v;
            h = h.wrapping_mul(0x0000_0100_0000_01b3);
        }
    }
    h
}

/// Fills without E are as before, bit for bit (digests taken from the engine before this change):
/// both routes, several angles, S given or not, one part or two islands.
/// NOVAstitch (module 0, contract rev 2261, item 3): rewritten when, with the user's S, the
/// underlay came to end where the rows begin; the fills without S are the same, bit for bit.
#[test]
fn without_e_the_fill_is_unchanged() {
    let islands = vec![
        SubPath::polyline(&[pt(0.0, 0.0), pt(12.0, 0.0), pt(12.0, 12.0), pt(0.0, 12.0)], true),
        SubPath::polyline(&[pt(20.0, 3.0), pt(34.0, 3.0), pt(34.0, 15.0), pt(20.0, 15.0)], true),
    ];
    let mut got = Vec::new();
    for (shape, places) in [(rect(), rect_places()), (ell(), ell_places()), (islands, vec![pt(0.0, 0.0), pt(34.0, 15.0)])] {
        for angle in [0.0, 30.0, 45.0, 90.0] {
            for route in [TatamiRoute::OneWay, TatamiRoute::InkStitch] {
                let p = params(angle, route);
                let mut h: u64 = 0;
                for &s in &places {
                    h = h.rotate_left(7) ^ digest(&sew(&shape, &p, s, None));
                }
                let none: Vec<(Point, u8)> = fill_on_ends(&shape, &p, &Fabric::Cotton.profile(), None, None, false).into_iter().flatten().collect();
                got.push(h.rotate_left(7) ^ digest(&none));
            }
        }
    }
    assert_eq!(got, BEFORE.to_vec());
}

#[rustfmt::skip]
const BEFORE: [u64; 24] = [
    0x92683b0a0edf2fab,
    0xea6f1a061951a6e8,
    0xbb71c7459252f2cb,
    0x94c5b0e9d537ba36,
    0x5ac2633ab10eb82d,
    0x0d2055cd29a430cb,
    0x962572e45635a0b6,
    0x56e06da65730bfcb,
    0x9f4662120d9974af,
    0xa0a9bafb4dad0c1c,
    0xee969992ae3fe3ac,
    0x78ccb25211f89e11,
    0x9d9851648dc650cf,
    0xe4495b1e93b08fe3,
    0x3971f2fa44973272,
    0xffae76d836f9e560,
    0x2dc3d931d095d881,
    0xbc4bad094cd45a69,
    0xece9ed7ac8711350,
    0x62d1922cab80e72d,
    0x36005c0755d2acb8,
    0x3902923108cda8a0,
    0xc4f0d5ff4534fbec,
    0x8d23550b9db45263,
];
