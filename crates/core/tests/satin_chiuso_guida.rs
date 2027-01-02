//! NOVAstitch (module 0, B37, found by v): on a satin drawn as one closed line, a slanted direction guide that
//! crosses the point where the line closes cut one rail just after its start and the other just before its end:
//! the section between them took a sliver of one rail and the whole other one, and the stitches went across the
//! whole shape. A circle of radius 14 mm, width 4 mm, guides slanted by 30°, the first 2.5° from the closing point.

use filum_core::geom::{pt, Point};
use filum_core::*;

fn ring(first_deg: f64) -> (Vec<SubPath>, SatinParams) {
    let r = 14.0;
    let nodes: Vec<Point> = (0..96).map(|k| {
        let a = (k as f64) * std::f64::consts::TAU / 96.0;
        pt(r * a.cos(), r * a.sin())
    }).collect();
    let paths = vec![SubPath::polyline(&nodes, true)];
    let guides: Vec<[[f64; 2]; 2]> = (0..18)
        .map(|k| {
            let a = (first_deg + 20.0 * k as f64).to_radians();
            let (c, n) = (pt(r * a.cos(), r * a.sin()), pt(a.cos(), a.sin()));
            // across the ring, turned 30° towards the line's direction
            let t = pt(-a.sin(), a.cos());
            let d = n * 30f64.to_radians().cos() + t * 30f64.to_radians().sin();
            let (p, q) = (c - d * 2.5, c + d * 2.5);
            [[p.x, p.y], [q.x, q.y]]
        })
        .collect();
    let p = SatinParams { width: 4.0, guides, ..Default::default() };
    (paths, p)
}

fn longest(paths: &[SubPath], p: &SatinParams) -> f64 {
    let runs = stitches::satin::satin(paths, p, 0.0, 1.0);
    runs.iter().flat_map(|r| r.windows(2).map(|w| w[0].0.dist(w[1].0))).fold(0.0, f64::max)
}

#[test]
fn a_guide_across_the_closing_point_keeps_the_stitches_in_the_ring() {
    // the guide 2.5° from the closing point crosses it (slanted by 30°, 5 mm long); one away from it does not
    for first in [2.5, -2.5, 10.0] {
        let (paths, p) = ring(first);
        let l = longest(&paths, &p);
        // a stitch across a 4 mm ring with guides at 30° is at most about 4 / cos 30° plus the rails' bend
        assert!(l < 7.0, "first guide at {first}°: a stitch {l:.1} mm long (the ring is 4 mm wide)");
    }
}
