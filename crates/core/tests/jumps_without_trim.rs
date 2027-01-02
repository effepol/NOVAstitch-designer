//! NOVAstitch (contract rev 1906 / 1907, decided by the human decision-maker): the jump without a trim between
//! shapes, as an option of the engine. A connection nobody chose between two objects, that the engine
//! would trim (in view over «Sew through up to», or over the trim distance), becomes a jump without a
//! trim when it is at most `jumpUpTo` long. A short jump (up to `jumpLockOver`) has no lock stitches,
//! a longer one is locked before and after (as the link «Jump» chosen by hand). Within one shape: no.
//! The values come from module r's backward calculation on GRAND / HOTEL / DE LA / MILAN; both are 0
//! (off) by default, and then the plan is the same as before.

use filum_core::*;

/// Two lines on one thread, `gap` mm apart, in view (nothing covers the way); `machine`: the
/// design's machine settings, as saved.
fn design(gap: f64, machine: &str) -> Document {
    let x = 20.0 + gap;
    let line = |id: &str, a: f64, b: f64| {
        format!(r#"{{"id":"{id}","name":"{id}","thread":"a","visible":true,"locked":false,"paths":[{{"nodes":[{{"p":[{a},0],"kind":"corner"}},{{"p":[{b},0],"kind":"corner"}}],"closed":false}}],"stitch":{{"type":"running"}}}}"#)
    };
    let json = format!(
        r#"{{"version":1,"name":"t","threads":[{{"id":"a","name":"Red","color":"","brand":"","code":""}}],{machine}"objects":[{},{}]}}"#,
        line("1", 0.0, 20.0),
        line("2", x, x + 20.0)
    );
    serde_json::from_str(&json).unwrap_or_else(|e| panic!("{e}: {json}"))
}

fn machine(jump_up_to: f64, jump_lock_over: f64) -> String {
    format!(r#""machine":{{"jumpUpTo":{jump_up_to},"jumpLockOver":{jump_lock_over},"ties":true,"minStitch":0.3,"maxStitch":12.1,"spm":800,"trimSeconds":6,"colorChangeSeconds":12}},"#)
}

/// What happens between the two lines: (trims, jumps, lock stitches), the design's own end left out.
fn between(d: &Document) -> (usize, usize, usize) {
    let plan = Engine::new().plan(d);
    let end1 = plan.stitches.iter().rposition(|s| s.object == 0 && s.flags == 0).unwrap();
    let start2 = plan.stitches.iter().position(|s| s.object == 1 && s.flags & flags::TIE == 0 && s.flags & flags::COMMANDS == 0).unwrap();
    // the ties around the way: those of line 1's end and of line 2's start
    let lo = plan.stitches[..=end1].iter().rposition(|s| s.object == 0 && s.flags & flags::TIE == 0 && s.flags & flags::COMMANDS == 0).unwrap();
    let way = &plan.stitches[lo..=start2];
    let n = |f: u8| way.iter().filter(|s| s.flags & f != 0).count();
    (n(flags::TRIM), n(flags::JUMP), n(flags::TIE))
}

fn connection(d: &Document) -> Connection {
    Engine::new().plan(d).links.iter().find(|c| c.from == 0 && c.to == 1).unwrap().clone()
}

#[test]
fn off_by_default_the_plan_is_the_same_as_before() {
    let d = design(6.0, "");
    assert_eq!((d.machine.jump_up_to, d.machine.jump_lock_over), (0.0, 0.0));
    let (trims, _, _) = between(&d);
    assert_eq!(trims, 1, "6 mm in view: trimmed, as before");
    // and the same stitches as a design that says 0 explicitly
    assert_eq!(Engine::new().plan(&d).stitches, Engine::new().plan(&design(6.0, &machine(0.0, 0.0))).stitches);
}

#[test]
fn off_nothing_new_is_written_in_a_saved_design() {
    let back = serde_json::to_value(&design(6.0, "").machine).unwrap();
    assert!(back.get("jumpUpTo").is_none() && back.get("jumpLockOver").is_none(), "{back}");
    let on = serde_json::to_value(&design(6.0, &machine(10.0, 2.0)).machine).unwrap();
    assert_eq!((on["jumpUpTo"].as_f64(), on["jumpLockOver"].as_f64()), (Some(10.0), Some(2.0)));
}

#[test]
fn up_to_jump_up_to_a_connection_in_view_is_a_jump_not_a_trim() {
    let d = design(6.0, &machine(10.0, 0.0));
    let (trims, jumps, ties) = between(&d);
    assert_eq!(trims, 0, "no trim");
    assert!(jumps >= 1, "a jump");
    assert!(ties > 0, "longer than jumpLockOver (0): locked");
    let c = connection(&d);
    assert_eq!((c.kind, c.manual), (ConnectionKind::Jump, false));
}

#[test]
fn over_the_trim_distance_too_up_to_jump_up_to() {
    // r's value from GRAND / HOTEL / DE LA / MILAN may be over the trim distance
    let d = design(12.0, &machine(14.0, 0.0));
    assert_eq!(between(&d).0, 0, "12 mm, jumpUpTo 14: a jump");
}

#[test]
fn over_jump_up_to_it_is_trimmed_as_before() {
    let d = design(12.0, &machine(10.0, 0.0));
    let (trims, _, _) = between(&d);
    assert_eq!(trims, 1);
    assert_eq!(connection(&d).kind, ConnectionKind::Trim);
}

#[test]
fn a_short_jump_has_no_locks_a_long_one_is_locked() {
    let short = design(6.0, &machine(10.0, 7.0));
    assert_eq!(between(&short), (0, 1, 0), "6 mm, jumpLockOver 7: a jump without lock stitches");
    let long = design(9.0, &machine(10.0, 7.0));
    let (trims, jumps, ties) = between(&long);
    assert_eq!((trims, jumps.min(1)), (0, 1));
    assert!(ties > 0, "9 mm, over jumpLockOver 7: locked before and after");
}

#[test]
fn up_to_sew_through_and_when_covered_it_is_still_sewn() {
    assert_eq!(between(&design(2.5, &machine(10.0, 7.0))), (0, 0, 0), "2.5 mm: sewn through");
}

#[test]
fn within_one_shape_it_is_still_trimmed() {
    // one running object with two lines 6 mm apart: the way inside a shape is not a jump
    let node = |x: f64| format!(r#"{{"p":[{x},0],"kind":"corner"}}"#);
    let path = |a: f64, b: f64| format!(r#"{{"nodes":[{},{}],"closed":false}}"#, node(a), node(b));
    let json = format!(
        r#"{{"version":1,"name":"t","threads":[{{"id":"a","name":"Red","color":"","brand":"","code":""}}],{}"objects":[{{"id":"1","name":"1","thread":"a","visible":true,"locked":false,"paths":[{},{}],"stitch":{{"type":"running"}}}}]}}"#,
        machine(10.0, 7.0),
        path(0.0, 20.0),
        path(26.0, 46.0)
    );
    let d: Document = serde_json::from_str(&json).unwrap();
    let plan = Engine::new().plan(&d);
    let last = plan.stitches.iter().rposition(|s| s.flags == 0).unwrap();
    assert_eq!(plan.stitches[..last].iter().filter(|s| s.flags & flags::TRIM != 0).count(), 1, "within one shape: trimmed");
}

#[test]
fn an_objects_own_minimum_jump_does_not_turn_it_off() {
    // Filum writes "minJump": 3 in every object of a lettering (GRAND / HOTEL / DE LA / MILAN).
    let mut d = design(6.0, &machine(10.0, 0.0));
    for o in d.objects.iter_mut() {
        o.min_jump = Some(3.0);
    }
    assert_eq!(between(&d).0, 0, "a jump, not a trim");
    assert_eq!(between(&d).1, 1);
    let mut off = design(6.0, "");
    for o in off.objects.iter_mut() {
        o.min_jump = Some(3.0);
    }
    assert_eq!(between(&off).0, 1, "off, the object's minimum jump still trims");
}
