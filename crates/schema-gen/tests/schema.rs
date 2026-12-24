//! The generated part of the public schema: up to date with the Rust types,
//! the fill parameters checked by hand, and the feature kept out of every
//! normal build (contract test a.17).

use std::path::PathBuf;
use std::process::Command;

fn root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..")
}

#[test]
fn the_committed_schema_is_up_to_date() {
    let committed = std::fs::read_to_string(root().join(nova_schema_gen::CORE_PATH)).expect("schema/core.schema.json is committed");
    assert!(
        committed == nova_schema_gen::core_schema_text(),
        "schema/core.schema.json is not what the Rust types give: run `cargo run -p nova-schema-gen` and commit it"
    );
}

/// FillParams is read with `remote = "Self"` (older documents' `clockwise`):
/// its schema is checked by hand against what serde really writes and reads.
#[test]
fn fill_params_by_hand() {
    let schema = nova_schema_gen::core_schema();
    let fill = &schema["$defs"]["FillParams"];
    let props = fill["properties"].as_object().expect("FillParams has properties");
    // every key serde writes for the defaults is described
    let written = serde_json::to_value(filum_core::FillParams::default()).unwrap();
    for key in written.as_object().unwrap().keys() {
        assert!(props.contains_key(key), "FillParams writes `{key}` but the schema does not describe it");
    }
    // every described key is one serde reads (a document with it alone reads back with it)
    for key in props.keys() {
        let mut v = written.clone();
        if v.get(key).is_none() {
            continue; // optional, skipped when empty
        }
        v.as_object_mut().unwrap().retain(|k, _| k == key);
        let back: filum_core::FillParams = serde_json::from_value(v).unwrap_or_else(|e| panic!("FillParams with only `{key}`: {e}"));
        let back = serde_json::to_value(back).unwrap();
        assert_eq!(back.get(key), written.get(key), "`{key}` is read back as written");
    }
    // nothing is required: every field has a default (serde `default` on the struct)
    assert!(fill.get("required").is_none(), "FillParams requires nothing: {:?}", fill.get("required"));
    // contourClockwise is the name written today; the old `clockwise` is read flipped and stays allowed
    assert_eq!(props["contourClockwise"]["type"], "boolean");
    assert!(!props.contains_key("clockwise"));
    assert_ne!(fill.get("additionalProperties"), Some(&serde_json::Value::Bool(false)), "old keys (clockwise) stay allowed");
    let old: filum_core::FillParams = serde_json::from_value(serde_json::json!({ "clockwise": true })).unwrap();
    assert!(!old.clockwise, "an old `clockwise: true` reads as counter-clockwise");
    // the fill is the "fill" variant of StitchParams, tagged by `type`
    let variants = schema["$defs"]["StitchParams"]["oneOf"].as_array().expect("StitchParams is oneOf");
    let tags: Vec<&str> = variants.iter().filter_map(|v| v["properties"]["type"]["const"].as_str()).collect();
    assert_eq!(tags, ["none", "running", "satin", "fill", "applique", "layered3d", "manual"]);
}

/// The hoop's fields left out when they are the default say that default (SPEC §15: a preset's
/// fingerprint leaves out what is as the schema's default).
#[test]
fn the_hoops_defaults_are_in_the_schema() {
    let schema = nova_schema_gen::core_schema();
    let hoop = &schema["$defs"]["Hoop"]["properties"];
    let d = filum_core::model::Hoop::default();
    assert_eq!(hoop["shape"]["default"], serde_json::to_value(d.shape).unwrap());
    assert_eq!(hoop["cornerRadius"]["default"], serde_json::json!(d.corner_radius));
}

/// A value the schema accepts, the simplest one: only what is required, to try a field on.
fn simplest(root: &serde_json::Value, s: &serde_json::Value) -> serde_json::Value {
    use serde_json::{json, Value};
    if let Some(r) = s["$ref"].as_str() {
        return simplest(root, &root["$defs"][r.trim_start_matches("#/$defs/")]);
    }
    if let Some(c) = s.get("const") {
        return c.clone();
    }
    if let Some(e) = s["enum"].as_array() {
        return e[0].clone();
    }
    let mut out = match s["type"].as_str().or_else(|| s["type"][0].as_str()) {
        Some("string") => json!("#102030"),
        Some("number" | "integer") => json!(1),
        Some("boolean") => json!(true),
        Some("array") => {
            let n = s["minItems"].as_u64().unwrap_or(0) as usize;
            Value::Array((0..n).map(|i| simplest(root, s["prefixItems"].get(i).unwrap_or(&s["items"]))).collect())
        }
        _ => json!({}),
    };
    if let Some(o) = out.as_object_mut() {
        for k in s["required"].as_array().into_iter().flatten().filter_map(|k| k.as_str()) {
            o.insert(k.into(), simplest(root, &s["properties"][k]));
        }
    }
    if let Some(v) = s["oneOf"].as_array().or_else(|| s["anyOf"].as_array()) {
        let first = simplest(root, &v[0]);
        match (out.as_object_mut(), first) {
            (Some(o), Value::Object(f)) => o.extend(f),
            (_, f) => return f,
        }
    }
    out
}

/// Board B105, SPEC §15: the schema is the list of the defaults. Every field that is not required
/// says one, and it is what the engine reads when the field is absent. A field that can be null
/// reads the same absent and null.
#[test]
fn every_optional_field_says_the_default_the_engine_reads() {
    use filum_core::model::*;
    use serde_json::Value;
    type Read = fn(Value) -> Result<String, String>;
    macro_rules! readers {
        ($($t:ident,)*) => {
            vec![$((stringify!($t), (|v| serde_json::from_value::<$t>(v).map(|x| format!("{x:?}")).map_err(|e| e.to_string())) as Read)),*]
        };
    }
    let readers = readers![
        Document,
        Along,
        AppliqueParams,
        CloneLink,
        DensityRamp,
        DesignOptions,
        FillParams,
        FlowField,
        FoamOptions,
        FreePoint,
        GradientMesh,
        GradientParams,
        GradientStop,
        Hoop,
        Layered3dParams,
        LockOverride,
        MachineSettings,
        ManualParams,
        MeshNode,
        MotifParams,
        Node,
        Object,
        RippleParams,
        RunningParams,
        SatinParams,
        SecondRail,
        Span,
        StemParams,
        StitchPattern,
        SubPath,
        TartanParams,
        Thread,
        ThreadSource,
        ZigzagParams,
    ];
    let schema = nova_schema_gen::core_schema();
    let mut objects: Vec<(&str, &Value)> = vec![("Document", &schema)];
    objects.extend(schema["$defs"].as_object().unwrap().iter().filter(|(_, d)| d.get("properties").is_some()).map(|(n, d)| (n.as_str(), d)));
    let (mut tried, mut nullable, mut bad) = (0, 0, Vec::new());
    for (name, d) in objects {
        let Some((_, read)) = readers.iter().find(|(n, _)| *n == name) else {
            bad.push(format!("{name}: not in this test's list"));
            continue;
        };
        let required: Vec<&str> = d["required"].as_array().into_iter().flatten().filter_map(|k| k.as_str()).collect();
        let bare = simplest(&schema, d);
        let absent = match read(bare.clone()) {
            Ok(a) => a,
            Err(e) => {
                bad.push(format!("{name}: {bare} is not read: {e}"));
                continue;
            }
        };
        for (key, field) in d["properties"].as_object().unwrap() {
            if required.contains(&key.as_str()) {
                continue;
            }
            let Some(default) = field.get("default") else {
                bad.push(format!("{name}.{key}: no default in the schema"));
                continue;
            };
            tried += 1;
            let with = |v: Value| {
                let mut o = bare.clone();
                o[key.as_str()] = v;
                read(o)
            };
            if with(default.clone()).as_ref() != Ok(&absent) {
                bad.push(format!("{name}.{key}: the schema's default {default} is not what the engine reads when it is absent"));
            }
            let null = serde_json::json!("null");
            if field["type"].as_array().is_some_and(|t| t.contains(&null)) || field["anyOf"].as_array().is_some_and(|a| a.iter().any(|x| x["type"] == null)) {
                nullable += 1;
                if with(Value::Null).as_ref() != Ok(&absent) {
                    bad.push(format!("{name}.{key}: absent and null are not the same"));
                }
            }
        }
    }
    assert!(bad.is_empty(), "{}", bad.join("\n"));
    assert!(tried > 300 && nullable >= 62, "only {tried} fields tried, {nullable} that can be null");
    eprintln!("{tried} fields tried, {nullable} that can be null");
}

/// a.17: without the feature, crates/core builds as before: no normal build
/// turns the `schema` feature on, so schemars (and its derives) stay out of
/// the engine, the command line and the WebAssembly engine.
#[test]
fn a17_the_schema_feature_stays_out_of_normal_builds() {
    let cargo = std::env::var("CARGO").unwrap_or_else(|_| "cargo".into());
    // the features of filum-core in a build: lines `filum-core feature "…"`
    let core_features = |args: &[&str]| {
        let out = Command::new(&cargo)
            .current_dir(root())
            .args(["tree", "-e", "features", "-i", "filum-core", "--prefix", "none"])
            .args(args)
            .output()
            .unwrap();
        assert!(out.status.success(), "cargo tree {args:?}: {}", String::from_utf8_lossy(&out.stderr));
        String::from_utf8_lossy(&out.stdout).lines().filter(|l| l.starts_with("filum-core feature")).map(String::from).collect::<Vec<_>>()
    };
    for pkg in ["filum-core", "filum-cli", "filum-wasm"] {
        let f = core_features(&["-p", pkg]);
        assert!(f.iter().any(|l| l.contains("\"default\"")), "{pkg} builds filum-core: {f:?}");
        assert!(!f.iter().any(|l| l.contains("\"schema\"")), "a.17 {pkg} builds filum-core without the schema feature: {f:?}");
    }
    // filum-core's own normal dependencies: no schemars
    let out = Command::new(&cargo).current_dir(root()).args(["tree", "-p", "filum-core", "-e", "normal", "--prefix", "none"]).output().unwrap();
    assert!(!String::from_utf8_lossy(&out.stdout).contains("schemars"), "a.17 schemars is not a dependency of filum-core without the feature");
    // the generator turns it on: the checks above can fail
    assert!(core_features(&["-p", "nova-schema-gen"]).iter().any(|l| l.contains("\"schema\"")));
}
