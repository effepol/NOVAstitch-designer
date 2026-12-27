//! What the centre lines of a shape are found with (convert.rs): the distance
//! transform, thinning and the line network; and the difference of two colours.
//! NOVAstitch: the digitizer of a picture, that these came with, is out.

pub mod strokes;

/// CIEDE2000 colour difference of two Lab colours.
pub fn delta_e(a: [f64; 3], b: [f64; 3]) -> f64 {
    let (l1, a1, b1) = (a[0], a[1], a[2]);
    let (l2, a2, b2) = (b[0], b[1], b[2]);
    let rad = std::f64::consts::PI / 180.0;
    // sqrt, not hypot: a software routine in WebAssembly (see Point::length)
    let c1 = (a1 * a1 + b1 * b1).sqrt();
    let c2 = (a2 * a2 + b2 * b2).sqrt();
    let cm = (c1 + c2) / 2.0;
    let g = 0.5 * (1.0 - (cm.powi(7) / (cm.powi(7) + 25f64.powi(7))).sqrt());
    let a1p = a1 * (1.0 + g);
    let a2p = a2 * (1.0 + g);
    let c1p = (a1p * a1p + b1 * b1).sqrt();
    let c2p = (a2p * a2p + b2 * b2).sqrt();
    let hue = |x: f64, y: f64| {
        if x == 0.0 && y == 0.0 {
            0.0
        } else {
            let t = y.atan2(x) / rad;
            if t < 0.0 { t + 360.0 } else { t }
        }
    };
    let h1p = hue(a1p, b1);
    let h2p = hue(a2p, b2);
    let dlp = l2 - l1;
    let dcp = c2p - c1p;
    let mut dhp = 0.0;
    if c1p * c2p != 0.0 {
        dhp = h2p - h1p;
        if dhp > 180.0 {
            dhp -= 360.0;
        } else if dhp < -180.0 {
            dhp += 360.0;
        }
    }
    let dhp_big = 2.0 * (c1p * c2p).sqrt() * (dhp * rad / 2.0).sin();
    let lpm = (l1 + l2) / 2.0;
    let cpm = (c1p + c2p) / 2.0;
    let mut hpm = h1p + h2p;
    if c1p * c2p != 0.0 {
        if (h1p - h2p).abs() > 180.0 {
            hpm += if h1p + h2p < 360.0 { 360.0 } else { -360.0 };
        }
        hpm /= 2.0;
    }
    let t = 1.0 - 0.17 * ((hpm - 30.0) * rad).cos() + 0.24 * (2.0 * hpm * rad).cos() + 0.32 * ((3.0 * hpm + 6.0) * rad).cos() - 0.2 * ((4.0 * hpm - 63.0) * rad).cos();
    let dtheta = 30.0 * (-((hpm - 275.0) / 25.0).powi(2)).exp();
    let rc = 2.0 * (cpm.powi(7) / (cpm.powi(7) + 25f64.powi(7))).sqrt();
    let sl = 1.0 + 0.015 * (lpm - 50.0).powi(2) / (20.0 + (lpm - 50.0).powi(2)).sqrt();
    let sc = 1.0 + 0.045 * cpm;
    let sh = 1.0 + 0.015 * cpm * t;
    let rt = -(2.0 * dtheta * rad).sin() * rc;
    ((dlp / sl).powi(2) + (dcp / sc).powi(2) + (dhp_big / sh).powi(2) + rt * (dcp / sc) * (dhp_big / sh)).sqrt()
}

/// 1-D squared distance transform (Felzenszwalb & Huttenlocher).
fn edt_1d(f: &[f64], d: &mut [f64], v: &mut [usize], z: &mut [f64]) {
    let n = f.len();
    if n == 0 {
        return;
    }
    let mut k = 0usize;
    v[0] = 0;
    z[0] = f64::NEG_INFINITY;
    z[1] = f64::INFINITY;
    for q in 1..n {
        let qf = q as f64;
        let mut s;
        loop {
            let pf = v[k] as f64;
            s = ((f[q] + qf * qf) - (f[v[k]] + pf * pf)) / (2.0 * (qf - pf));
            if s <= z[k] && k > 0 {
                k -= 1;
            } else {
                break;
            }
        }
        k += 1;
        v[k] = q;
        z[k] = s;
        z[k + 1] = f64::INFINITY;
    }
    k = 0;
    for q in 0..n {
        let qf = q as f64;
        while z[k + 1] < qf {
            k += 1;
        }
        let dq = qf - v[k] as f64;
        d[q] = dq * dq + f[v[k]];
    }
}

/// Squared distance (pixels) from every cell to the nearest cell outside the mask.
pub(crate) fn edt_sq(mask: &[bool], w: usize, h: usize) -> Vec<f64> {
    let mut g: Vec<f64> = mask.iter().map(|&m| if m { 1e20 } else { 0.0 }).collect();
    let n = w.max(h);
    let (mut f, mut d, mut v, mut z) = (vec![0f64; n], vec![0f64; n], vec![0usize; n], vec![0f64; n + 1]);
    for x in 0..w {
        for y in 0..h {
            f[y] = g[y * w + x];
        }
        edt_1d(&f[..h], &mut d[..h], &mut v, &mut z);
        for y in 0..h {
            g[y * w + x] = d[y];
        }
    }
    for y in 0..h {
        f[..w].copy_from_slice(&g[y * w..y * w + w]);
        edt_1d(&f[..w], &mut d[..w], &mut v, &mut z);
        g[y * w..y * w + w].copy_from_slice(&d[..w]);
    }
    g
}

/// Zhang–Suen thinning. The mask must have a false 1-cell border.
pub(crate) fn zhang_suen(mask: &[bool], w: usize, h: usize) -> Vec<bool> {
    let mut img = mask.to_vec();
    let mut fg: Vec<usize> = (0..w * h)
        .filter(|&i| img[i] && i % w > 0 && i % w + 1 < w && i / w > 0 && i / w + 1 < h)
        .collect();
    let mut del = Vec::new();
    loop {
        let mut changed = false;
        for step in 0..2 {
            del.clear();
            for &i in &fg {
                let p2 = img[i - w];
                let p3 = img[i - w + 1];
                let p4 = img[i + 1];
                let p5 = img[i + w + 1];
                let p6 = img[i + w];
                let p7 = img[i + w - 1];
                let p8 = img[i - 1];
                let p9 = img[i - w - 1];
                let nb = [p2, p3, p4, p5, p6, p7, p8, p9];
                let b = nb.iter().filter(|v| **v).count();
                if !(2..=6).contains(&b) {
                    continue;
                }
                let a = (0..8).filter(|&k| !nb[k] && nb[(k + 1) % 8]).count();
                if a != 1 {
                    continue;
                }
                let keep = if step == 0 { (p2 && p4 && p6) || (p4 && p6 && p8) } else { (p2 && p4 && p8) || (p2 && p6 && p8) };
                if !keep {
                    del.push(i);
                }
            }
            if !del.is_empty() {
                changed = true;
                for &i in &del {
                    img[i] = false;
                }
                fg.retain(|&i| img[i]);
            }
        }
        if !changed {
            break;
        }
    }
    img
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ciede2000_reference_pairs() {
        // Sharma et al. test data
        let d = delta_e([50.0, 2.6772, -79.7751], [50.0, 0.0, -82.7485]);
        assert!((d - 2.0425).abs() < 1e-3, "{d}");
        let d = delta_e([50.0, -1.3802, -84.2814], [50.0, 0.0, -82.7485]);
        assert!((d - 1.0).abs() < 1e-3, "{d}");
    }
}
