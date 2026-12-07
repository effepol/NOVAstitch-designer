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
        color_sort_index: None,
        hidden: None,
        patterns: vec![],
        start: None,
        end: None,
        link: None,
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
    d.threads = vec![Thread { id: "a".into(), name: "Red".into(), color: "#c8102e".into(), brand: String::new(), code: String::new(), weight: None }];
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
