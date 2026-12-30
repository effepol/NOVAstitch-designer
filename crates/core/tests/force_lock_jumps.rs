//! NOVAstitch (contract rev 1891, «salti dopo la fermatura obbligata»): after an object
//! locked by force (Ink/Stitch's force_lock_stitches, on the last object of every letter
//! of Ink/Stitch's fonts) the way to the next object follows the rule of the connections
//! nobody chose: a long one is trimmed, with no second lock; a short covered one is sewn.
//! A jump, a join, a trim, a stop or a colour change chosen by hand stay as they were.

use filum_core::geom::pt;
use filum_core::*;

fn run(id: &str, pts: &[(f64, f64)]) -> Object {
    Object {
        id: id.into(),
        name: id.into(),
        thread: "a".into(),
        visible: true,
        locked: false,
        paths: vec![SubPath::polyline(&pts.iter().map(|&(x, y)| pt(x, y)).collect::<Vec<_>>(), false)],
        stitch: StitchParams::Running(RunningParams::default()),
        trim_after: false,
        stop_after: false,
        ties: Default::default(),
        force_lock: false,
        min_stitch: None,
        min_jump: None,
        clone: None,
        lock: None,
        color_sort_index: None, lettering: None, sewn_for: None,
        patterns: vec![],
        start: None,
        end: None,
        link: None,
        span: None, along: None,
        visit_of: None,
    }
}

/// Two running stitches on a line, `gap` mm apart; the first locked by force.
fn two(gap: f64, link: Option<ObjectLink>) -> Document {
    let mut a = run("a", &[(0.0, 0.0), (20.0, 0.0)]);
    a.force_lock = true;
    a.link = link;
    let b = run("b", &[(20.0 + gap, 0.0), (40.0 + gap, 0.0)]);
    let mut d = Document::default();
    d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
    d.objects = vec![a, b];
    d
}

/// The stitches flagged `f` before the second object's last stitch (the design's own
/// end, its last lock and trim, left out).
fn count(plan: &StitchPlan, f: u8) -> usize {
    let end = plan.stitches.iter().rposition(|x| x.object == 1 && x.flags == 0).unwrap();
    plan.stitches[..end].iter().filter(|s| s.flags & f != 0).count()
}

/// The groups of lock stitches (consecutive TIE stitches) between the two objects:
/// from the first object's last plain stitch to the second object's first plain stitch.
fn locks_between(plan: &StitchPlan) -> usize {
    let s = &plan.stitches;
    let end_a = s.iter().rposition(|x| x.object == 0 && x.flags == 0).unwrap();
    let start_b = s.iter().position(|x| x.object == 1 && x.flags == 0).unwrap();
    let mut groups = 0;
    let mut inside = false;
    for x in &s[end_a + 1..start_b] {
        let tie = x.flags & flags::TIE != 0;
        if tie && !inside {
            groups += 1;
        }
        inside = tie;
    }
    groups
}

#[test]
fn a_long_way_after_a_forced_lock_is_trimmed_with_one_lock() {
    let plan = Engine::new().plan(&two(30.0, None));
    assert_eq!(count(&plan, flags::TRIM), 1, "one trim");
    assert_eq!(locks_between(&plan), 1, "one lock before the trim, not two");
    let c = &plan.links[0];
    assert!(c.kind == ConnectionKind::Trim && !c.manual, "{c:?}");
}

#[test]
fn a_short_way_after_a_forced_lock_is_sewn() {
    let plan = Engine::new().plan(&two(2.0, None));
    assert_eq!(count(&plan, flags::TRIM), 0, "no trim");
    assert_eq!(count(&plan, flags::JUMP), 1, "only the first stitch of the design is a jump");
    assert!(plan.links[0].kind == ConnectionKind::Sew, "{:?}", plan.links[0]);
}

#[test]
fn a_jump_chosen_by_hand_after_a_forced_lock_is_not_trimmed() {
    let plan = Engine::new().plan(&two(30.0, Some(ObjectLink::Jump)));
    assert_eq!(count(&plan, flags::TRIM), 0, "no trim");
    assert!(plan.links[0].kind == ConnectionKind::Jump, "{:?}", plan.links[0]);
}

#[test]
fn a_trim_chosen_by_hand_after_a_forced_lock_stays() {
    let mut d = two(2.0, None);
    d.objects[0].trim_after = true;
    let plan = Engine::new().plan(&d);
    assert_eq!(count(&plan, flags::TRIM), 1);
    assert!(plan.links[0].kind == ConnectionKind::Trim && plan.links[0].manual, "{:?}", plan.links[0]);
}

#[test]
fn a_join_after_a_forced_lock_sews_through_whatever_the_distance() {
    let plan = Engine::new().plan(&two(30.0, Some(ObjectLink::Join)));
    assert_eq!(count(&plan, flags::TRIM), 0);
    assert_eq!(count(&plan, flags::JUMP), 1, "only the first stitch of the design is a jump");
    assert!(plan.links[0].kind == ConnectionKind::Sew && plan.links[0].manual, "{:?}", plan.links[0]);
}
