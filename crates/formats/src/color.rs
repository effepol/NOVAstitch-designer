//! Colour matching: sRGB -> CIE L*a*b* (D65), ΔE76 for reports, and CIEDE2000
//! (the difference as the eye sees it) for picking thread-table entries.
//! pystitch's red-mean distance stays available for comparison.

/// Converts an 8-bit sRGB colour to CIE L*a*b* (D65 white point).
pub fn srgb_to_lab(rgb: [u8; 3]) -> [f64; 3] {
    fn lin(c: u8) -> f64 {
        let c = c as f64 / 255.0;
        if c <= 0.04045 {
            c / 12.92
        } else {
            ((c + 0.055) / 1.055).powf(2.4)
        }
    }
    let (r, g, b) = (lin(rgb[0]), lin(rgb[1]), lin(rgb[2]));
    let x = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b;
    let y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
    let z = 0.0193339 * r + 0.1191920 * g + 0.9503041 * b;
    // D65 reference white.
    let (xn, yn, zn) = (0.95047, 1.0, 1.08883);
    fn f(t: f64) -> f64 {
        const D: f64 = 6.0 / 29.0;
        if t > D * D * D {
            t.cbrt()
        } else {
            t / (3.0 * D * D) + 4.0 / 29.0
        }
    }
    let (fx, fy, fz) = (f(x / xn), f(y / yn), f(z / zn));
    [116.0 * fy - 16.0, 500.0 * (fx - fy), 200.0 * (fy - fz)]
}

/// CIE76 colour difference (Euclidean distance in L*a*b*).
pub fn delta_e76(a: [u8; 3], b: [u8; 3]) -> f64 {
    let la = srgb_to_lab(a);
    let lb = srgb_to_lab(b);
    ((la[0] - lb[0]).powi(2) + (la[1] - lb[1]).powi(2) + (la[2] - lb[2]).powi(2)).sqrt()
}

/// pystitch's `color_distance_red_mean` (compuphase.com/cmetric.htm): the
/// weighted RGB distance Ink/Stitch matches thread-table colours with.
pub fn red_mean_distance(a: [u8; 3], b: [u8; 3]) -> i64 {
    let (r1, g1, b1) = (a[0] as i64, a[1] as i64, a[2] as i64);
    let (r2, g2, b2) = (b[0] as i64, b[1] as i64, b[2] as i64);
    // int(round((r1 + r2) / 2)): Python rounds halves to even
    let sum = r1 + r2;
    let red_mean = if sum % 2 == 0 { sum / 2 } else if (sum / 2) % 2 == 0 { sum / 2 } else { sum / 2 + 1 };
    let (r, g, bb) = (r1 - r2, g1 - g2, b1 - b2);
    (((512 + red_mean) * r * r) >> 8) + 4 * g * g + (((767 - red_mean) * bb * bb) >> 8)
}

/// CIEDE2000 colour difference (Sharma, Wu, Dalal 2005), kL = kC = kH = 1.
/// Unlike an RGB distance it weighs hue and lightness as the eye does: a
/// brown is not matched to a grey or an olive of similar RGB distance.
pub fn delta_e2000(a: [u8; 3], b: [u8; 3]) -> f64 {
    delta_e2000_lab(srgb_to_lab(a), srgb_to_lab(b))
}

/// CIEDE2000 on L*a*b* values.
pub fn delta_e2000_lab([l1, a1, b1]: [f64; 3], [l2, a2, b2]: [f64; 3]) -> f64 {
    let c1 = (a1 * a1 + b1 * b1).sqrt();
    let c2 = (a2 * a2 + b2 * b2).sqrt();
    let cm = (c1 + c2) / 2.0;
    let cm7 = cm.powi(7);
    let g = 0.5 * (1.0 - (cm7 / (cm7 + 25f64.powi(7))).sqrt());
    let (a1p, a2p) = ((1.0 + g) * a1, (1.0 + g) * a2);
    let (c1p, c2p) = ((a1p * a1p + b1 * b1).sqrt(), (a2p * a2p + b2 * b2).sqrt());
    let hue = |bb: f64, ap: f64| {
        if bb == 0.0 && ap == 0.0 {
            0.0
        } else {
            let h = bb.atan2(ap).to_degrees();
            if h < 0.0 { h + 360.0 } else { h }
        }
    };
    let (h1p, h2p) = (hue(b1, a1p), hue(b2, a2p));
    let dlp = l2 - l1;
    let dcp = c2p - c1p;
    let dhp = if c1p * c2p == 0.0 {
        0.0
    } else {
        let d = h2p - h1p;
        if d > 180.0 { d - 360.0 } else if d < -180.0 { d + 360.0 } else { d }
    };
    let dhh = 2.0 * (c1p * c2p).sqrt() * (dhp.to_radians() / 2.0).sin();
    let lmp = (l1 + l2) / 2.0;
    let cmp = (c1p + c2p) / 2.0;
    let hmp = if c1p * c2p == 0.0 {
        h1p + h2p
    } else if (h1p - h2p).abs() <= 180.0 {
        (h1p + h2p) / 2.0
    } else if h1p + h2p < 360.0 {
        (h1p + h2p + 360.0) / 2.0
    } else {
        (h1p + h2p - 360.0) / 2.0
    };
    let t = 1.0 - 0.17 * (hmp - 30.0).to_radians().cos() + 0.24 * (2.0 * hmp).to_radians().cos()
        + 0.32 * (3.0 * hmp + 6.0).to_radians().cos()
        - 0.20 * (4.0 * hmp - 63.0).to_radians().cos();
    let dtheta = 30.0 * (-((hmp - 275.0) / 25.0).powi(2)).exp();
    let cmp7 = cmp.powi(7);
    let rc = 2.0 * (cmp7 / (cmp7 + 25f64.powi(7))).sqrt();
    let sl = 1.0 + 0.015 * (lmp - 50.0).powi(2) / (20.0 + (lmp - 50.0).powi(2)).sqrt();
    let sc = 1.0 + 0.045 * cmp;
    let sh = 1.0 + 0.015 * cmp * t;
    let rt = -(2.0 * dtheta).to_radians().sin() * rc;
    ((dlp / sl).powi(2) + (dcp / sc).powi(2) + (dhh / sh).powi(2) + rt * (dcp / sc) * (dhh / sh)).sqrt()
}

/// Index of the nearest colour among the `Some` slots, by CIEDE2000 (the
/// difference as the eye sees it). Until 0.7 this used pystitch's red-mean
/// RGB distance, which turned browns into greys and olives (Y33).
/// Ties resolve to the later slot, as before.
pub fn nearest_index(rgb: [u8; 3], slots: &[Option<[u8; 3]>]) -> Option<usize> {
    let mut best: Option<(usize, f64)> = None;
    for (i, s) in slots.iter().enumerate() {
        if let Some(c) = s {
            let d = delta_e2000(rgb, *c);
            if best.is_none_or(|(_, bd)| d <= bd) {
                best = Some((i, d));
            }
        }
    }
    best.map(|(i, _)| i)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn de2000_sharma_reference() {
        // Sharma, Wu, Dalal (2005), test data pairs 1, 7, 17, 25, 34.
        let cases = [
            ([50.0, 2.6772, -79.7751], [50.0, 0.0, -82.7485], 2.0425),
            ([50.0, 0.0, 0.0], [50.0, -1.0, 2.0], 2.3669),
            ([50.0, 2.5, 0.0], [73.0, 25.0, -18.0], 27.1492),
            ([60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644),
            ([22.7233, 20.0904, -46.6940], [23.0331, 14.9730, -42.5619], 2.0373),
        ];
        for (a, b, want) in cases {
            let got = delta_e2000_lab(a, b);
            assert!((got - want).abs() < 1e-4, "{a:?} {b:?}: {got} != {want}");
        }
    }

    #[test]
    fn de2000_basics() {
        assert!(delta_e2000([10, 20, 30], [10, 20, 30]).abs() < 1e-9);
        let d1 = delta_e2000([255, 0, 0], [0, 0, 255]);
        let d2 = delta_e2000([0, 0, 255], [255, 0, 0]);
        assert!((d1 - d2).abs() < 1e-9);
        // white vs black: the full lightness range
        assert!((delta_e2000([255, 255, 255], [0, 0, 0]) - 100.0).abs() < 0.1);
    }

    #[test]
    fn brown_stays_brown() {
        // Y33: #6d4a33 (brown) must not go to a grey or an olive.
        let grey = Some([0x80, 0x80, 0x80]);
        let olive = Some([0x6a, 0x6a, 0x2a]);
        let brown = Some([0x7a, 0x4a, 0x2a]);
        assert_eq!(nearest_index([0x6d, 0x4a, 0x33], &[grey, olive, brown]), Some(2));
    }

    #[test]
    fn lab_reference_values() {
        let w = srgb_to_lab([255, 255, 255]);
        assert!((w[0] - 100.0).abs() < 0.01 && w[1].abs() < 0.01 && w[2].abs() < 0.01);
        let k = srgb_to_lab([0, 0, 0]);
        assert!(k[0].abs() < 1e-9);
        let r = srgb_to_lab([255, 0, 0]);
        assert!(
            (r[0] - 53.24).abs() < 0.05 && (r[1] - 80.09).abs() < 0.1 && (r[2] - 67.20).abs() < 0.1
        );
    }

    #[test]
    fn nearest_picks_exact_and_skips_none() {
        let slots = [None, Some([0, 0, 0]), Some([255, 0, 0]), Some([0, 0, 255])];
        assert_eq!(nearest_index([250, 10, 10], &slots), Some(2));
        assert_eq!(nearest_index([0, 0, 0], &slots), Some(1));
        assert_eq!(nearest_index([1, 2, 3], &[None, None]), None);
        assert!(delta_e76([10, 20, 30], [10, 20, 30]) == 0.0);
    }
}
