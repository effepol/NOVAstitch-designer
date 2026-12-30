//! NOVAstitch (module 0, B16, B24–B26): an object's end lock goes back along its own stitches only. A satin
//! serif of a letter (0.3 mm long, 0.12 mm wide) sewn after the line of its letter: its stitches all lie
//! within 0.5 mm of the lock point, and the half stitch (the machine's lock) took its direction from the
//! line's stitch 1.4 mm away: two lock stitches 1.4 mm out of the column. The back and forth went along the
//! line too.

use filum_core::geom::{pt, Point};
use filum_core::*;

fn obj(id: &str, paths: Vec<SubPath>, stitch: StitchParams) -> Object {
    let json = serde_json::json!({ "id": id, "name": id, "thread": "a", "paths": [] });
    let mut o: Object = serde_json::from_value(json).unwrap();
    o.paths = paths;
    o.stitch = stitch;
    o
}

fn plan(lock: LockStyle, serif: Object) -> StitchPlan {
    // the letter's line ends 1.4 mm from where the serif ends, joined to it
    let mut line = obj("line", vec![SubPath::polyline(&[pt(-1.4, 6.0), pt(-1.4, 0.0), pt(0.0, 0.0)], false)], StitchParams::Running(RunningParams::default()));
    line.link = Some(ObjectLink::Join);
    let mut d = Document::default();
    d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
    d.machine.lock_end = lock;
    d.objects = vec![line, serif];
    Engine::new().plan(&d)
}

#[test]
fn the_end_lock_of_a_short_object_stays_on_its_own_stitches() {
    let mut serif = obj("serif", vec![SubPath::polyline(&[pt(0.0, -0.06), pt(0.3, -0.06)], false), SubPath::polyline(&[pt(0.0, 0.06), pt(0.3, 0.06)], false)], StitchParams::Satin(SatinParams::default()));
    serif.ties = Ties::End;
    let mut long = obj("long", vec![SubPath::polyline(&[pt(0.0, -1.0), pt(12.0, -1.0)], false), SubPath::polyline(&[pt(0.0, 1.0), pt(12.0, 1.0)], false)], StitchParams::Satin(SatinParams::default()));
    long.ties = Ties::End;
    for lock in [LockStyle::HalfStitch, LockStyle::BackForth] {
        for o in [&serif, &long] {
            let p = plan(lock, o.clone());
            let own: Vec<Point> = p.stitches.iter().filter(|s| s.object == 1 && s.is_stitch() && !s.is(flags::TIE)).map(|s| s.pos()).collect();
            let ties: Vec<Point> = p.stitches.iter().filter(|s| s.object == 1 && s.is(flags::TIE)).map(|s| s.pos()).collect();
            assert!(!own.is_empty() && !ties.is_empty(), "{lock:?} {}: sewn and locked", o.id);
            let (x0, x1) = own.iter().fold((f64::MAX, f64::MIN), |(a, b), q| (a.min(q.x), b.max(q.x)));
            let (y0, y1) = own.iter().fold((f64::MAX, f64::MIN), |(a, b), q| (a.min(q.y), b.max(q.y)));
            for t in &ties {
                assert!(t.x >= x0 - 1e-6 && t.x <= x1 + 1e-6 && t.y >= y0 - 1e-6 && t.y <= y1 + 1e-6, "{lock:?} {}: lock stitch {t:?} out of its stitches ({x0:.3}..{x1:.3}, {y0:.3}..{y1:.3})", o.id);
            }
        }
    }
}

/// A dot of a letter (02 ltr3: one stitch): its lock goes along what is sewn (its own stitches, else the
/// stitches before it, as before), never in a fixed direction where nothing is sewn.
#[test]
fn the_end_lock_of_a_dot_goes_along_the_stitches_before_it() {
    let mut dot = obj("dot", vec![SubPath::polyline(&[pt(0.0, 0.0), pt(0.01, 0.0)], false)], StitchParams::Running(RunningParams::default()));
    dot.ties = Ties::End;
    let p = plan(LockStyle::HalfStitch, dot);
    let ties: Vec<Point> = p.stitches.iter().filter(|s| s.object == 1 && s.is(flags::TIE)).map(|s| s.pos()).collect();
    assert!(!ties.is_empty(), "locked");
    // the line before goes from (-1.4, 0) to (0, 0), the dot to (0.01, 0): the lock lies on what is sewn
    for t in &ties {
        assert!(t.y.abs() < 1e-6 && t.x <= 0.01 + 1e-6 && t.x >= -1.4 - 1e-6, "lock stitch {t:?} off the stitches");
    }
}


/// The plan of a line and a dot joined after it (`link`) or not (a trim before the dot).
fn dot_plan(at: f64, len: f64, joined: bool) -> StitchPlan {
    let mut line = obj("line", vec![SubPath::polyline(&[pt(-1.4, 6.0), pt(-1.4, 0.0), pt(0.0, 0.0)], false)], StitchParams::Running(RunningParams::default()));
    if joined {
        line.link = Some(ObjectLink::Join);
    }
    let mut dot = obj("dot", vec![SubPath::polyline(&[pt(at, 0.0), pt(at + len, 0.0)], false)], StitchParams::Running(RunningParams::default()));
    dot.ties = Ties::End;
    let mut d = Document::default();
    d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
    d.machine.lock_end = LockStyle::HalfStitch;
    d.objects = vec![line, dot];
    Engine::new().plan(&d)
}

fn dot_ties(p: &StitchPlan) -> (Point, Vec<Point>) {
    let end = p.stitches.iter().filter(|s| s.object == 1 && s.is_stitch() && !s.is(flags::TIE)).map(|s| s.pos()).last().expect("sewn");
    (end, p.stitches.iter().filter(|s| s.object == 1 && s.is(flags::TIE)).map(|s| s.pos()).collect())
}

/// NOVAstitch (module 0, B28): a dot joined after a line (its own two stitches 0.03 or 0.2 mm apart, within the
/// machine's minimum stitch, 0.3 mm) was locked in its own hole: four needle drops in the same place. The lock goes
/// back along the stitches sewn just before it, the join from the line, 0.5 to 1.5 mm as the half stitch does.
#[test]
fn a_dot_is_not_locked_in_its_own_hole() {
    for len in [0.03, 0.2] {
        let (end, ties) = dot_ties(&dot_plan(3.0, len, true));
        assert!(!ties.is_empty(), "{len}: locked");
        let far = ties.iter().map(|t| t.dist(end)).fold(0.0, f64::max);
        assert!(far >= 0.5 - 1e-6, "{len}: the lock stays in the dot's hole (farthest {far:.3} mm) {ties:?}");
        // on the join sewn before it, from (0, 0) to the dot
        for t in &ties {
            assert!(t.y.abs() < 1e-6 && t.x <= 3.0 + len + 1e-6 && t.x >= -1e-6, "{len}: lock stitch {t:?} off the stitches");
        }
    }
}

/// A dot after a trim has nothing sewn next to it: its lock stays on its own stitches, never out into the fabric
/// towards the stitches of the object before the trim.
#[test]
fn a_dot_after_a_trim_does_not_lock_towards_the_object_before() {
    let p = dot_plan(20.0, 0.03, false);
    assert!(p.stitches.iter().any(|s| s.is(flags::TRIM)), "a trim before the dot");
    let (_, ties) = dot_ties(&p);
    assert!(!ties.is_empty(), "locked");
    for t in &ties {
        assert!(t.y.abs() < 1e-6 && t.x >= 20.0 - 1e-6 && t.x <= 20.03 + 1e-6, "lock stitch {t:?} out of the dot");
    }
}
