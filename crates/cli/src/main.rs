//! `novastitch` command line (NOVAstitch Designer; Filum's `filum` command, renamed): batch conversion, stats, auto-digitizing and
//! order optimisation using the same engine as the editor.
//!
//! ```text
//! novastitch convert design.svg design.pes        # Ink/Stitch SVG → PES
//! novastitch convert logo.dst logo.svg        # machine file → Ink/Stitch SVG (projects: .filum and .nsd are written only by the editor)
//! novastitch info design.svg                       # stitch count, colours, time, thread
//! novastitch digitize photo.png out.dst --colors 6 --width 90
//! novastitch optimize in.svg out.svg               # fewer colour changes & jumps
//! novastitch mcp                                  # the assistant's server, started by an assistant app
//! novastitch font crea --sorgente font.ttf --uscita cartella   # an embroidery font (module k's Font Creator, with Node)
//! ```

use std::io::Write;
use std::path::Path;
use std::process::ExitCode;

mod font_crea;

use filum_core::{io, optimize, Document, Engine};

// NOVAstitch module p (05/12): `novastitch mcp`, the server an assistant app starts
mod mcp;

/// `println!` that stops quietly when the reader goes away (`novastitch formats | head`)
/// instead of panicking on the closed pipe.
macro_rules! out {
    ($($arg:tt)*) => {
        if let Err(e) = writeln!(std::io::stdout(), $($arg)*) {
            if e.kind() == std::io::ErrorKind::BrokenPipe {
                std::process::exit(0);
            }
            return Err(e.to_string());
        }
    };
}

fn ext(p: &str) -> String {
    Path::new(p).extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase()
}

/// NOVAstitch (module 0, contract rev 1951, 2294): a design, its fills' cover margin
/// (`nova.optimizer.fillMargin`, in a .nsd) given to the engine.
fn load_into(engine: &mut Engine, path: &str) -> Result<Document, String> {
    let bytes = std::fs::read(path).map_err(|e| format!("{path}: {e}"))?;
    engine.set_cover_margin(filum_core::model::fill_margin_of(std::str::from_utf8(&bytes).unwrap_or("")));
    io::import(&bytes, Some(path))
}

fn save(doc: &Document, engine: &mut Engine, path: &str) -> Result<(), String> {
    let bytes = io::export(doc, engine, &ext(path))?;
    std::fs::write(path, bytes).map_err(|e| format!("{path}: {e}"))
}

/// NOVAstitch (module a, test a.12): projects are written only by the editor.
/// A .filum or .nsd written through the Rust engine would lose every field the
/// engine does not know (nova, groups, letterings, reference pictures).
fn refuse_project(path: &str) -> Result<(), String> {
    match ext(path).as_str() {
        "filum" | "nsd" => Err(format!(
            "{path}: the command line does not write projects (.filum, .nsd); open and save them in NOVAstitch Designer, which keeps every field"
        )),
        _ => Ok(()),
    }
}

fn flag(args: &[String], name: &str) -> Option<String> {
    args.iter().position(|a| a == name).and_then(|i| args.get(i + 1)).cloned()
}

fn info(doc: &Document, engine: &mut Engine) -> Result<(), String> {
    let plan = engine.plan(doc);
    let m = &doc.machine;
    let s = plan.stats(m.spm, m.trim_seconds, m.color_change_seconds);
    out!("Design      {}", doc.name);
    out!("Objects     {}", doc.objects.len());
    out!("Size        {:.1} × {:.1} mm", s.width, s.height);
    out!("Stitches    {}", s.stitches);
    out!("Colours     {} ({} changes)", plan.threads.len(), s.color_changes);
    out!("Trims       {}   Jumps {}", s.trims, s.jumps);
    out!("Thread      {:.1} m top + {:.1} m bobbin", s.thread_m, s.bobbin_m);
    out!("Run time    {}m {:02}s @ {} spm", (s.seconds / 60.0) as u32, (s.seconds % 60.0) as u32, m.spm);
    for (i, t) in plan.threads.iter().enumerate() {
        out!(
            "  {:>2}. {:<20} {}  {:>6} st  {:.1} m",
            i + 1,
            t.name,
            t.color,
            s.stitches_per_color.get(i).unwrap_or(&0),
            s.thread_per_color_m.get(i).unwrap_or(&0.0)
        );
    }
    Ok(())
}

fn run(args: Vec<String>) -> Result<(), String> {
    let mut engine = Engine::new();
    // before anything is read: a refused command writes no file
    if let (Some("convert" | "optimize" | "digitize"), Some(out)) = (args.first().map(String::as_str), args.get(2)) {
        refuse_project(out)?;
    }
    match args.first().map(String::as_str) {
        Some("convert") if args.len() >= 3 => {
            let doc = load_into(&mut engine, &args[1])?;
            save(&doc, &mut engine, &args[2])?;
            out!("wrote {}", args[2]);
        }
        Some("info") if args.len() >= 2 => {
            let doc = load_into(&mut engine, &args[1])?;
            info(&doc, &mut engine)?;
        }
        Some("optimize") if args.len() >= 3 => {
            let mut doc = load_into(&mut engine, &args[1])?;
            let r = optimize::optimize_order(&doc, &mut engine);
            optimize::apply_order(&mut doc, &r.order);
            out!(
                "colour changes {} → {}, travel {:.0} → {:.0} mm",
                r.color_changes_before, r.color_changes_after, r.travel_before_mm, r.travel_after_mm
            );
            save(&doc, &mut engine, &args[2])?;
        }
        Some("digitize") if args.len() >= 3 => {
            let bytes = std::fs::read(&args[1]).map_err(|e| e.to_string())?;
            let mut opts = filum_core::digitize::DigitizeOptions::default();
            if let Some(c) = flag(&args, "--colors") {
                opts.colors = c.parse().map_err(|_| "--colors expects a number")?;
            }
            if let Some(w) = flag(&args, "--width") {
                opts.width_mm = w.parse().map_err(|_| "--width expects mm")?;
            }
            let r = filum_core::digitize::digitize_image(&bytes, &opts)?;
            let mut doc = Document { name: "Digitized".into(), threads: r.threads, objects: r.objects, ..Document::default() };
            let b = doc.bounds();
            doc.hoop.width = (b.max_x + 10.0).ceil().max(50.0);
            doc.hoop.height = (b.max_y + 10.0).ceil().max(50.0);
            save(&doc, &mut engine, &args[2])?;
            info(&doc, &mut engine)?;
        }
        Some("mcp") => mcp::run()?,
        Some("formats") => {
            for f in io::formats() {
                out!(
                    "{:<12} {:<28} {}{}",
                    f.extension,
                    f.name,
                    if f.can_read { "read " } else { "     " },
                    if f.can_write { "write" } else { "" }
                );
            }
        }
        _ => {
            eprintln!(
                "novastitch {} (NOVAstitch Designer)\n\nUSAGE:\n  novastitch convert <in> <out>\n  novastitch info <file>\n  novastitch optimize <in> <out>\n  novastitch digitize <image> <out> [--colors N] [--width MM]\n  novastitch formats\n  novastitch mcp          the assistant's server (see COMMAND-LINE.md)\n  {}",
                env!("CARGO_PKG_VERSION"),
                font_crea::USAGE
            );
            return Err(String::new());
        }
    }
    Ok(())
}

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    // NOVAstitch (module t): the only command that runs Node; the others never start it
    if args.first().map(String::as_str) == Some("font") && args.get(1).map(String::as_str) == Some("crea") {
        return font_crea::run(&args[2..]);
    }
    match run(args) {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            if !e.is_empty() {
                eprintln!("error: {e}");
            }
            ExitCode::FAILURE
        }
    }
}
