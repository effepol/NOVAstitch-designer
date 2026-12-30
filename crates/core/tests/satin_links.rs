//! NOVAstitch (module 0, contract rev 1887 «Il satin parte dove arriva il
//! collegamento»): a satin reached by a join starts where the link arrives
//! and ends where the next one leaves; every other object comes out
//! identical stitch by stitch.
//!
//! The fingerprints in `satin_links.prints` were written on the code before
//! the change (`SATIN_LINKS_WRITE=1 cargo test --test satin_links`) and are
//! never rewritten: each object is compared on its own, and only the objects
//! that touch a join into or out of a satin are left out of the comparison.

use filum_core::geom::pt;
use filum_core::*;
use std::collections::BTreeMap;

fn obj(id: &str, paths: Vec<SubPath>, stitch: StitchParams) -> Object {
    Object {
        id: id.into(),
        name: id.into(),
        thread: "a".into(),
        visible: true,
        locked: false,
        paths,
        stitch,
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

fn line(pts: &[(f64, f64)]) -> SubPath {
    SubPath::polyline(&pts.iter().map(|&(x, y)| pt(x, y)).collect::<Vec<_>>(), false)
}

/// A running stitch along `pts`.
fn run(id: &str, pts: &[(f64, f64)]) -> Object {
    obj(id, vec![line(pts)], StitchParams::Running(RunningParams::default()))
}

/// A straight satin column 4 mm wide, from (x0, y) to (x1, y).
fn column(id: &str, x0: f64, x1: f64, y: f64) -> Object {
    obj(id, vec![line(&[(x0, y - 2.0), (x1, y - 2.0)]), line(&[(x0, y + 2.0), (x1, y + 2.0)])], StitchParams::Satin(SatinParams::default()))
}

/// A vertical satin column 4 mm wide, from (x, y0) to (x, y1).
fn vcolumn(id: &str, x: f64, y0: f64, y1: f64) -> Object {
    obj(id, vec![line(&[(x - 2.0, y0), (x - 2.0, y1)]), line(&[(x + 2.0, y0), (x + 2.0, y1)])], StitchParams::Satin(SatinParams::default()))
}

fn square(id: &str, x: f64, y: f64, s: f64) -> Object {
    let sq = SubPath::polyline(&[pt(x, y), pt(x + s, y), pt(x + s, y + s), pt(x, y + s)], true);
    obj(id, vec![sq], StitchParams::Fill(FillParams::default()))
}

fn joined(mut o: Object) -> Object {
    o.link = Some(ObjectLink::Join);
    o
}

fn doc(name: &str, objects: Vec<Object>) -> Document {
    let mut d = Document::default();
    d.name = name.into();
    d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }];
    d.objects = objects;
    d
}

/// The made-up designs: satins with and without joins, and joins between other objects.
fn made_up() -> Vec<Document> {
    let mut with_s = column("s", 0.0, 30.0, 0.0);
    with_s.start = Some([15.0, 0.0]);
    let mut foam = column("foam", 0.0, 30.0, 20.0);
    if let StitchParams::Satin(p) = &mut foam.stitch {
        p.foam = Some(Default::default());
    }
    vec![
        // a satin alone; after a jump; after a trim; two satins one after the other
        doc("satin-alone", vec![column("s", 0.0, 30.0, 0.0)]),
        doc("satin-after-jump", vec![{ let mut r = run("r", &[(-20.0, 0.0), (-5.0, 0.0)]); r.link = Some(ObjectLink::Jump); r }, column("s", 0.0, 30.0, 0.0)]),
        doc("satin-after-trim", vec![{ let mut r = run("r", &[(-20.0, 0.0), (-5.0, 0.0)]); r.trim_after = true; r }, column("s", 0.0, 30.0, 0.0)]),
        doc("satins-in-a-row", vec![column("a", 0.0, 30.0, 0.0), vcolumn("b", 35.0, 0.0, 30.0), column("c", 40.0, 70.0, 30.0)]),
        // joins between objects that are not satins
        doc("join-run-fill", vec![joined(run("r", &[(-20.0, 0.0), (0.0, 0.0)])), square("f", 2.0, -10.0, 20.0), run("t", &[(30.0, 0.0), (50.0, 0.0)])]),
        doc("join-fill-run", vec![joined(square("f", 0.0, 0.0, 20.0)), run("r", &[(25.0, 10.0), (45.0, 10.0)])]),
        // a satin reached by a join, as module k's links: a link, the column, a link, then a fill
        doc("link-satin-link", vec![joined(run("l1", &[(-20.0, 0.0), (0.0, 0.0)])), joined(column("s", 0.0, 30.0, 0.0)), run("l2", &[(30.0, 0.0), (50.0, 0.0)]), square("f", 60.0, -10.0, 20.0)]),
        // the user's S on a joined satin: the S wins; foam: as it is
        doc("join-satin-with-s", vec![joined(run("l1", &[(-20.0, 0.0), (0.0, 0.0)])), with_s, run("t", &[(40.0, 0.0), (60.0, 0.0)])]),
        doc("join-satin-foam", vec![joined(run("l1", &[(-20.0, 20.0), (0.0, 20.0)])), foam, run("t", &[(40.0, 20.0), (60.0, 20.0)])]),
    ]
}

/// The designs of the repository: schema/examples, the built-in lesson and the test suite's drawings.
fn samples() -> Vec<(String, Document)> {
    let root = concat!(env!("CARGO_MANIFEST_DIR"), "/../..");
    let mut files: Vec<String> = Vec::new();
    for dir in ["schema/examples", "ui/src/nova/lessons/builtin/satin-largo", "crates/core/tests/suite/src"] {
        let mut names: Vec<String> = std::fs::read_dir(format!("{root}/{dir}"))
            .unwrap()
            .filter_map(|e| e.ok().map(|e| e.file_name().to_string_lossy().into_owned()))
            .filter(|n| n.ends_with(".nsd") || n.ends_with(".filum") || n.ends_with(".svg"))
            .collect();
        names.sort();
        files.extend(names.into_iter().map(|n| format!("{dir}/{n}")));
    }
    files
        .into_iter()
        .map(|f| {
            let bytes = std::fs::read(format!("{root}/{f}")).unwrap();
            let d = io::import(&bytes, Some(&f)).unwrap_or_else(|e| panic!("{f}: {e}"));
            (f, d)
        })
        .collect()
}

/// Is object `i` a satin, or does a join take it into or out of one? Those are
/// left out of the comparison: the change is meant for them.
fn touches_joined_satin(d: &Document, i: usize) -> bool {
    let sewn: Vec<usize> = (0..d.objects.len()).filter(|&j| d.objects[j].visible).collect();
    let Some(k) = sewn.iter().position(|&j| j == i) else { return false };
    let is_satin = |j: usize| matches!(d.objects[j].stitch, StitchParams::Satin(_));
    let joins = |j: usize| d.objects[j].link == Some(ObjectLink::Join);
    let prev = k.checked_sub(1).map(|x| sewn[x]);
    let next = sewn.get(k + 1).copied();
    // a satin reached by a join, or leaving by one
    (is_satin(i) && (prev.is_some_and(joins) || joins(i)))
        // an object joined into a satin (its join stitches end on the satin)
        || (joins(i) && next.is_some_and(is_satin))
        // an object a satin joins into (it starts where the satin ends)
        || prev.is_some_and(|p| joins(p) && is_satin(p))
}

/// Each object's stitches (position to 1/1000 mm and flags), as a hash, in sewing order.
fn prints(d: &Document) -> BTreeMap<usize, (u64, usize)> {
    // the connections' thresholds of the code the prints were written on (Filum's: trim
    // over 3 mm, sewn through up to 2 mm); contract rev 1891 changed them, not the satins
    let mut d = d.clone();
    d.machine.trim_distance = 3.0;
    d.machine.sew_through = 2.0;
    let d = &d;
    let plan = Engine::new().plan(d);
    let mut by: BTreeMap<usize, Vec<&Stitch>> = BTreeMap::new();
    for s in &plan.stitches {
        if s.object != u32::MAX {
            by.entry(s.object as usize).or_default().push(s);
        }
    }
    by.into_iter()
        .map(|(o, ss)| {
            // FNV-1a over the stitches
            let mut h: u64 = 0xcbf2_9ce4_8422_2325;
            for s in &ss {
                for v in [(s.x * 1000.0).round() as i64 as u64, (s.y * 1000.0).round() as i64 as u64, s.flags as u64] {
                    for b in v.to_le_bytes() {
                        h ^= b as u64;
                        h = h.wrapping_mul(0x0100_0000_01b3);
                    }
                }
            }
            (o, (h, ss.len()))
        })
        .collect()
}

fn all_designs() -> Vec<(String, Document)> {
    let mut v = samples();
    v.extend(made_up().into_iter().map(|d| (format!("made-up/{}", d.name), d)));
    v
}

const PRINTS: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/satin_links.prints");

#[test]
fn objects_not_touching_a_joined_satin_are_identical_stitch_by_stitch() {
    let designs = all_designs();
    if std::env::var("SATIN_LINKS_WRITE").is_ok() {
        let mut out = String::from("# design\tobject id\tstitches\thash (written before the change, never rewritten)\n");
        for (name, d) in &designs {
            for (o, (h, n)) in prints(d) {
                out.push_str(&format!("{name}\t{}\t{n}\t{h:016x}\n", d.objects[o].id));
            }
        }
        std::fs::write(PRINTS, out).unwrap();
        return;
    }
    let saved = std::fs::read_to_string(PRINTS).expect("satin_links.prints");
    let mut want: BTreeMap<(String, String), (usize, String)> = BTreeMap::new();
    for l in saved.lines().filter(|l| !l.starts_with('#')) {
        let f: Vec<&str> = l.split('\t').collect();
        want.insert((f[0].into(), f[1].into()), (f[2].parse().unwrap(), f[3].into()));
    }
    let (mut compared, mut left_out) = (0, 0);
    let mut bad = Vec::new();
    for (name, d) in &designs {
        for (o, (h, n)) in prints(d) {
            let id = &d.objects[o].id;
            if touches_joined_satin(d, o) {
                left_out += 1;
                continue;
            }
            compared += 1;
            match want.get(&(name.clone(), id.clone())) {
                Some((wn, wh)) if *wn == n && *wh == format!("{h:016x}") => {}
                w => bad.push(format!("{name} / {id}: {n} stitches {h:016x}, before {w:?}")),
            }
        }
    }
    assert!(bad.is_empty(), "objects changed:\n{}", bad.join("\n"));
    assert!(compared > 100, "only {compared} objects compared");
    eprintln!("{compared} objects identical, {left_out} touching a joined satin left out");
}

/// The stitches of object `o` (by its id), in sewing order.
fn of<'a>(plan: &'a StitchPlan, d: &Document, id: &str) -> Vec<&'a Stitch> {
    let o = d.objects.iter().position(|x| x.id == id).unwrap() as u32;
    plan.stitches.iter().filter(|s| s.object == o).collect()
}

/// Straight stitches sewn by the joins between objects (mm): what the planner adds
/// from where one object ends to where the next one starts.
fn join_mm(plan: &StitchPlan) -> f64 {
    plan.links.iter().filter(|c| c.kind == ConnectionKind::Sew).map(|c| ((c.end[0] - c.start[0]).powi(2) + (c.end[1] - c.start[1]).powi(2)).sqrt()).sum()
}

fn at(s: &Stitch, x: f64, y: f64) -> bool {
    (s.x - x).abs() < 1e-6 && (s.y - y).abs() < 1e-6
}

/// The connection into object `to` (its index): sewn, from where to where.
fn into(plan: &StitchPlan, to: u32) -> &Connection {
    plan.links.iter().find(|c| c.to == to).unwrap()
}

/// A join of length zero at (x, y): the two objects meet there, nothing sewn between them.
fn meet(c: &Connection, x: f64, y: f64) -> bool {
    c.kind == ConnectionKind::Sew && c.start == c.end && (c.start[0] - x).abs() < 1e-6 && (c.start[1] - y).abs() < 1e-6
}

#[test]
fn a_joined_satin_starts_where_the_link_arrives_and_ends_where_the_next_leaves() {
    let d = made_up().into_iter().find(|d| d.name == "link-satin-link").unwrap();
    let plan = Engine::new().plan(&d);
    let (l1, s) = (of(&plan, &d, "l1"), of(&plan, &d, "s"));
    // the link arrives at the centre of the column's head (0, 0) and the satin starts
    // there (the same point is sewn once: the link's last stitch)
    assert!(at(l1.last().unwrap(), 0.0, 0.0), "l1 ends at {:?}", l1.last());
    assert!(meet(into(&plan, 1), 0.0, 0.0), "into the satin: {:?}", into(&plan, 1));
    // the next link leaves from the other head (30, 0): the satin ends on its last row there
    let last = s.last().unwrap();
    assert!((last.x - 30.0).abs() < 1e-6 && last.y.abs() < 1e-6, "satin ends at {last:?}");
    assert!(join_mm(&plan) < 1e-6, "joins: {} mm", join_mm(&plan));
    // the column is all there: underlay, then a cover from one head to the other
    assert!(s.iter().any(|x| x.flags & flags::UNDERLAY != 0));
    let xs: Vec<f64> = s.iter().filter(|x| x.flags == 0).map(|x| x.x).collect();
    assert!(xs.iter().cloned().fold(f64::INFINITY, f64::min) < 1.0 && xs.iter().cloned().fold(0.0, f64::max) > 29.0);
}

#[test]
fn entry_and_exit_on_the_same_head_the_cover_comes_back() {
    // the link arrives at the left head and the next one leaves from it too
    let d = doc("same-head", vec![joined(run("l1", &[(-20.0, 0.0), (0.0, 0.0)])), joined(column("s", 0.0, 30.0, 0.0)), run("l2", &[(0.0, 0.5), (-20.0, 10.0)])]);
    let plan = Engine::new().plan(&d);
    let s = of(&plan, &d, "s");
    assert!(meet(into(&plan, 1), 0.0, 0.0), "into the satin: {:?}", into(&plan, 1));
    assert!(at(s.last().unwrap(), 0.0, 0.5), "ends at {:?}", s.last());
    // the cover runs from the far head back: its first stitches near x = 30, its last near x = 0
    let cover: Vec<&&Stitch> = s.iter().filter(|x| x.flags == 0).collect();
    assert!(cover[0].x > 28.0 && cover[cover.len() - 2].x < 2.0, "cover from {} to {}", cover[0].x, cover[cover.len() - 2].x);
    // the way back to the far head runs under the column (travel), not over it
    assert!(s.iter().filter(|x| x.flags & flags::TRAVEL != 0).all(|x| x.y.abs() <= 2.0));
    let joins: f64 = join_mm(&plan);
    assert!(joins < 1e-6, "join stitches: {joins} mm");
}

#[test]
fn a_link_arriving_in_the_middle_of_the_column_starts_it_there() {
    let d = doc("middle", vec![joined(run("l1", &[(15.0, -20.0), (15.0, 0.0)])), joined(column("s", 0.0, 30.0, 0.0)), run("l2", &[(30.0, 0.0), (50.0, 0.0)])]);
    let plan = Engine::new().plan(&d);
    let s = of(&plan, &d, "s");
    assert!(meet(into(&plan, 1), 15.0, 0.0), "into the satin: {:?}", into(&plan, 1));
    assert!(at(s.last().unwrap(), 30.0, 0.0), "ends at {:?}", s.last());
    assert!(join_mm(&plan) < 1e-6);
}

#[test]
fn a_join_that_is_not_sewn_through_leaves_the_satin_as_it_was() {
    // a trim, a stop or another thread after the link: the join does not sew
    // through, and the satin comes out as with no link at all
    let cases: Vec<(&str, fn(&mut Object))> = vec![
        ("trim", |o| o.trim_after = true),
        ("stop", |o| o.stop_after = true),
        ("another thread", |o| o.thread = "b".into()),
    ];
    let satin = |d: &Document| -> Vec<(i64, i64, u8)> {
        let plan = Engine::new().plan(d);
        of(&plan, d, "s").iter().map(|s| ((s.x * 1000.0).round() as i64, (s.y * 1000.0).round() as i64, s.flags)).collect()
    };
    for (what, change) in cases {
        let mut d = doc(what, vec![run("l1", &[(-20.0, 0.0), (0.0, 0.0)]), column("s", 0.0, 30.0, 0.0), run("l2", &[(30.0, 0.0), (50.0, 0.0)])]);
        d.threads.push(Thread { id: "b".into(), name: "Navy".into(), color: "#1f2a56".into(), brand: String::new(), code: String::new(), weight: None, yarn: None });
        change(&mut d.objects[0]);
        let without = satin(&d);
        d.objects[0].link = Some(ObjectLink::Join);
        assert_eq!(satin(&d), without, "{what}: the satin changed");
    }
}

/// The connection into the satin "s" of `d` and the satin's stitches.
fn satin_after(d: &Document) -> (Connection, Vec<Stitch>) {
    let plan = Engine::new().plan(d);
    let i = d.objects.iter().position(|o| o.id == "s").unwrap() as u32;
    (into(&plan, i).clone(), of(&plan, d, "s").into_iter().copied().collect())
}

#[test]
fn a_satin_a_join_only_leaves_ends_where_the_next_starts_when_the_way_in_costs_nothing() {
    // the object before it (no join) ends inside the column, nearer its right head; sewn
    // through up to 20 mm. Turned to end at the next link (right head), the satin starts
    // at the left head: the way there is longer but lies under the column, no trim
    let mut r0 = run("r0", &[(16.0, -10.0), (16.0, 0.0)]);
    r0.min_jump = Some(20.0);
    let d = doc("turned", vec![r0, joined(column("s", 0.0, 30.0, 0.0)), run("l2", &[(30.0, 0.0), (50.0, 0.0)])]);
    let (c, s) = satin_after(&d);
    assert!(c.kind == ConnectionKind::Sew && !c.visible, "way in: {c:?}");
    assert!(c.end[0] < 1.0, "starts at the left head: {c:?}");
    assert!(at(s.last().unwrap(), 30.0, 0.0), "ends where l2 starts: {:?}", s.last());
    assert!(!s.iter().any(|x| x.flags & flags::TRAVEL != 0), "no way back under the column");
}

#[test]
fn a_satin_a_join_only_leaves_keeps_its_start_when_turning_would_add_a_trim() {
    // the object before it ends just past the right head: turned, the satin would start at
    // the left head, 31 mm away (a trim). It keeps its start at the right head, and the
    // cover comes back to the next link there
    let d = doc("kept", vec![run("r0", &[(40.0, 8.0), (31.0, 1.0)]), joined(column("s", 0.0, 30.0, 0.0)), run("l2", &[(30.0, 0.0), (50.0, 0.0)])]);
    let (c, s) = satin_after(&d);
    assert!(c.kind == ConnectionKind::Sew, "way in: {c:?}");
    assert!(c.end[0] > 29.0, "starts at the right head: {c:?}");
    assert!(at(s.last().unwrap(), 30.0, 0.0), "ends where l2 starts: {:?}", s.last());
    let cover: Vec<&Stitch> = s.iter().filter(|x| x.flags == 0).collect();
    assert!(cover[0].x < 2.0, "the cover comes back from the left head: {}", cover[0].x);
}

#[test]
fn a_forced_lock_before_a_join_still_sews_it_through() {
    // contract rev 1891 (2a revisited): the link locked by force, then joined: the join sews
    // through, and the satin starts where the link arrives
    let mut l1 = joined(run("l1", &[(-20.0, 0.0), (0.0, 0.0)]));
    l1.force_lock = true;
    let d = doc("forced-join", vec![l1, joined(column("s", 0.0, 30.0, 0.0)), run("l2", &[(30.0, 0.0), (50.0, 0.0)])]);
    let plan = Engine::new().plan(&d);
    let c = into(&plan, 1);
    assert!(c.kind == ConnectionKind::Sew && c.manual, "into the satin: {c:?}");
    assert!(!plan.stitches.iter().any(|s| s.flags & (flags::TRIM | flags::JUMP) != 0 && s.object <= 1 && s != &plan.stitches[0]), "no trim or jump between them");
}

/// Distance from `q` to the segment a-b.
fn to_segment(q: (f64, f64), a: &Stitch, b: &Stitch) -> f64 {
    let (ax, ay, bx, by) = (a.x, a.y, b.x, b.y);
    let (dx, dy) = (bx - ax, by - ay);
    let l2 = dx * dx + dy * dy;
    let t = if l2 > 1e-12 { (((q.0 - ax) * dx + (q.1 - ay) * dy) / l2).clamp(0.0, 1.0) } else { 0.0 };
    ((ax + dx * t - q.0).powi(2) + (ay + dy * t - q.1).powi(2)).sqrt()
}

#[test]
fn a_joined_satin_ends_on_its_last_row_a_step_from_the_next_link() {
    // the next link starts 0.15 mm past the column's last row (on its edge): the satin's last
    // stitch goes back along that row to the point of it nearest the link, not across the
    // column; the step to the link is the 0.15 mm left (or none, when the planner drops a
    // stitch that short)
    let d = doc("last-row", vec![joined(run("l1", &[(-20.0, 0.0), (0.0, 0.0)])), joined(column("s", 0.0, 30.0, 0.0)), run("l2", &[(30.15, 0.0), (50.0, 0.0)])]);
    let plan = Engine::new().plan(&d);
    let s = of(&plan, &d, "s");
    let cover: Vec<&&Stitch> = s.iter().filter(|x| x.flags == 0).collect();
    let n = cover.len();
    let last = cover[n - 1];
    // on the last row: the line of the last cover stitch (from one rail to the other)
    assert!(to_segment((last.x, last.y), cover[n - 3], cover[n - 2]) < 1e-6, "last stitch {last:?} off the last row {:?} {:?}", cover[n - 3], cover[n - 2]);
    assert!((last.x - 30.0).abs() < 1e-6 && last.y.abs() < 1e-6, "at the point nearest the link: {last:?}");
    // the step to the link: at most 0.2 mm, or dropped
    let c = into(&plan, 2);
    let step = ((c.end[0] - c.start[0]).powi(2) + (c.end[1] - c.start[1]).powi(2)).sqrt();
    assert!(c.kind == ConnectionKind::Sew && step <= 0.2 + 1e-9, "step to the link: {step} mm ({c:?})");
}
