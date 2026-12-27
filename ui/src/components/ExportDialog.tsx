// Export: format, machine and frame, options; on the right what the machine
// will make of the file — checks against the machine's limits and the colour
// sequence as the machine shows it. One file, or several at once in a ZIP
// (Ink/Stitch zip.py: formats, thread list, pictures, repeats).

import { t, tData, tn } from "../nova/i18n/filum";
import "../nova/assistente/texts";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { exportTarget, exportZip, isPicture, PICTURE_SETTINGS, PNG_TARGETS, targetExtension, type PictureSettings } from "../lib/exportFiles";
import { PicturePreview, PictureOptionsPanel, RepeatOptions, StopPositionChoice, ZipFileList } from "./ExportExtras";
import { useEffect, useMemo, useState } from "react";
import { engine } from "../engine/client";
import { defaultDesignOptions, objectBounds, objectBoundsCached, unionBoxes } from "../lib/geometry";
import { cleanFileName, exportChecks, MACHINES, machineById, pickFrame, presetById, type CheckLevel, type OvalReach } from "../lib/machines";
import { inHoop, ovalNorm } from "../lib/materials";
import { useStore } from "../store";
import { chooseHoop } from "../nova/core/hoopChoice";
import { FLAG, type ExportOptions, type FormatInfo, type MachineColorInfo, type PlanData } from "../types";
import { Dialog, fmtTime, Num } from "./ui";
import { FrameButtons, MachineOptions } from "./MachineOptions";
import { NovaSlot } from "../nova/core/Slot";
import { cornerExportChecks } from "../nova/frame-creator/issues";
import { cutterOf, DEFAULT_CUT_OVER, uncutTrims } from "../lib/cuts";
import { safeSetItem } from "../lib/storage";

const FORMAT_HINT_EN: Record<string, string> = {
  pes: "Brother, Baby Lock",
  dst: "Tajima — every machine",
  jef: "Janome, Elna",
  exp: "Melco, Bernina",
  vp3: "Pfaff, Husqvarna Viking",
  xxx: "Singer, Compucon",
  pec: "Brother (stitches only)",
  u01: "Barudan",
  tbf: "Tajima, with colours",
  sew: "Janome (older machines)",
  gcode: "DIY machines (G-code)",
  csv: "Stitch list (spreadsheet)",
  txt: "Stitch list (text)",
  col: "Thread colours (text)",
  edr: "Thread colours (Embird)",
  inf: "Thread colours (Viking, Pfaff)",
  threadlist: "Thread list (Ink/Stitch)",
  png_realistic: "Realistic picture",
  png_simple: "Simple picture (lines)",
};
// NOVAstitch (04/12): no .FILUM among the files written (the program still opens .filum files)
const PROJECT = ["svg"];
const NOT_WRITTEN = ["filum"];
/** The saved default format, unless it is one no longer written (.filum): then PES. */
const writtenFormat = (f: string | null): string => (f && !NOT_WRITTEN.includes(f) ? f : "pes");
// files for people and software, not for the machine: what each one is for
const DATA_HINT_EN: Record<string, string> = {
  csv: "Every stitch and command as a spreadsheet — for checking or scripting, not for the machine.",
  txt: "Every stitch and command as plain text (Ink/Stitch's TXT) — for checking, not for the machine.",
  col: "Only the thread colours, one per colour block. Save it next to a file without colours (such as a DST) under the same name so software shows the right threads.",
  edr: "Only the thread colours, one per colour block (Embird). Save it next to a file without colours (such as a DST) under the same name so software shows the right threads.",
  inf: "Only the threads (colour, name, chart), one per colour block. Save it next to the stitch file under the same name for Viking and Pfaff software.",
  threadlist: "Ink/Stitch's thread list: design details and the thread of every colour block, as text for the operator. Threads ▸ Apply thread list reads it back onto a design (e.g. a DST).",
};
const DATA = Object.keys(DATA_HINT_EN);
const PICTURE_HINT_EN: Record<string, string> = {
  png_realistic: "The design as it will look sewn (Ink/Stitch PNG realistic) — for mock-ups, shops and customers.",
  png_simple: "Every stitch as a flat line in its thread colour (Ink/Stitch PNG simple) — clear for checking and for colouring sheets.",
};
/** I testi qui sopra, nella lingua corrente: "<prefix>.<formato>" del catalogo (le chiavi restano quelle inglesi). */
const shown = (prefix: string, en: Record<string, string>): Record<string, string> =>
  Object.defineProperties({}, Object.fromEntries(Object.keys(en).map((k) => [k, { get: () => t(`${prefix}.${k}`), enumerable: true }])));
const FORMAT_HINT = shown("filum.esportazione.formato", FORMAT_HINT_EN);
const DATA_HINT = shown("filum.esportazione.dati", DATA_HINT_EN);
const PICTURE_HINT = shown("filum.esportazione.immagine", PICTURE_HINT_EN);
/** Il nome di un formato, dal motore (crates/formats): tradotto se il catalogo ha quel nome inglese. */
const fmtName = (f: { extension: string; name: string }) => tData(`filum.esportazione.nome.${f.extension}`, f.name);
const loadJson = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key);
    return v ? { ...fallback, ...JSON.parse(v) } : fallback;
  } catch {
    return fallback;
  }
};
/** SEW stores at most 12 colours (pystitch). */
const SEW_MAX_COLOURS = 12;

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const doc = useStore((s) => s.doc);
  const plan = useStore((s) => s.plan);
  const stats = plan?.stats;
  // oval / round frames: how far the stitches reach, the design centred in the frame
  const reach = useMemo<OvalReach | undefined>(() => {
    if (!plan || !plan.flags.length) return undefined;
    const { coords, flags } = plan;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < flags.length; i++) {
      if (flags[i] & (FLAG.COLOR_CHANGE | FLAG.TRIM | FLAG.STOP | FLAG.END)) continue;
      const [x, y] = [coords[2 * i], coords[2 * i + 1]];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    return (w, h) => {
      let m = 0;
      for (let i = 0; i < flags.length; i++) {
        if (flags[i] & (FLAG.COLOR_CHANGE | FLAG.TRIM | FLAG.STOP | FLAG.END)) continue;
        m = Math.max(m, ovalNorm(cx, cy, w, h, coords[2 * i], coords[2 * i + 1]));
      }
      return m;
    };
  }, [plan]);
  const [formats, setFormats] = useState<FormatInfo[]>([]);
  const [fmt, setFmt] = useState(() => writtenFormat(localStorage.getItem("filum.format")));
  const [pesVersion, setPesVersion] = useState<1 | 6>(() => (localStorage.getItem("filum.pesVersion") === "1" ? 1 : 6)); // NOVAstitch P10: PES 6 by default, 1 only if chosen by hand
  // the design's machine and hoop (Design ▸ Machine): one value, changed here or there
  const machine = machineById(MACHINES.some((m) => m.id === doc.machine.profile) ? doc.machine.profile! : "doc");
  const sameHoop = (f: { width: number; height: number; shape?: string }) => doc.hoop.width === f.width && doc.hoop.height === f.height && (doc.hoop.shape ?? "rect") === (f.shape ?? "rect");
  const [name, setName] = useState(doc.name || "design");
  const [colours, setColours] = useState<MachineColorInfo[] | null>(null);
  // several files at once (Ink/Stitch ZIP export)
  const [zipMode, setZipMode] = useState(() => localStorage.getItem("filum.zip") === "1");
  const [zipTargets, setZipTargets] = useState<string[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem("filum.zipTargets") ?? "null");
      if (Array.isArray(v) && v.every((x) => typeof x === "string")) return v.filter((x) => !NOT_WRITTEN.includes(x));
    } catch {
      /* default */
    }
    return [writtenFormat(localStorage.getItem("filum.format")), "threadlist", "png_realistic"];
  });
  const [pics, setPics] = useState<PictureSettings>(() => loadJson("filum.pictures", PICTURE_SETTINGS));
  // repeats: next to each other with a 5 mm gap by default (Ink/Stitch: 100 mm)
  const [repeat, setRepeat] = useState<ExportOptions>(() => ({
    xRepeats: 1,
    yRepeats: 1,
    xSpacing: Math.ceil((stats?.width ?? 95) + 5),
    ySpacing: Math.ceil((stats?.height ?? 95) + 5),
  }));
  const toggleTarget = (t: string) => setZipTargets((v) => (v.includes(t) ? v.filter((x) => x !== t) : [...v, t]));
  useEffect(() => {
    engine.formats().then(setFormats);
  }, []);
  const isMachine = (f: string) => !PROJECT.includes(f) && !NOT_WRITTEN.includes(f) && !DATA.includes(f) && !isPicture(f);
  // the stitch file the checks and the colour sequence are about
  const checkFmt = zipMode ? (zipTargets.find(isMachine) ?? "") : fmt;
  const machineFormat = !!checkFmt && isMachine(checkFmt);
  const copies = (repeat.xRepeats ?? 1) * (repeat.yRepeats ?? 1);
  const opts = useMemo<ExportOptions>(() => ({ pesVersion, ...repeat }), [pesVersion, repeat]);
  // what the machine will show for each colour block
  useEffect(() => {
    let live = true;
    setColours(null);
    if (!stats?.stitches || !machineFormat) return;
    engine
      .machineColors(doc, checkFmt, { pesVersion })
      .then((c) => live && setColours(c))
      .catch(() => live && setColours([]));
    return () => {
      live = false;
    };
  }, [doc, checkFmt, pesVersion, stats?.stitches, machineFormat]);

  const box = unionBoxes(doc.objects.filter((o) => o.visible).map(objectBounds));
  const outsideHoop =
    !!box &&
    (box.x < -0.5 || box.y < -0.5 || box.x + box.w > doc.hoop.width + 0.5 || box.y + box.h > doc.hoop.height + 0.5 ||
      (doc.hoop.shape === "oval" && !!plan && (() => {
        const { coords, flags } = plan;
        for (let i = 0; i < flags.length; i++) if (!(flags[i] & (FLAG.COLOR_CHANGE | FLAG.TRIM | FLAG.STOP | FLAG.END)) && !inHoop(doc.hoop, coords[2 * i], coords[2 * i + 1], 0.5)) return true;
        return false;
      })()));
  // NOVAstitch (module q, B10): the hoop's rounded corners, by the rule of the Issues list
  const corners = useMemo(() => cornerExportChecks(doc, plan), [doc, plan]);
  const fileName = cleanFileName(name, machineFormat ? machine.fileNames : undefined);
  const distinct = useMemo(() => new Set((colours ?? []).map((c) => `${c.color}|${c.code}|${c.brand}`)).size, [colours]);
  // the plan as it goes into the file (long stitches split at the machine's
  // limit, repeats, frame out on stops): its numbers are the file's
  const [filePlan, setFilePlan] = useState<{ key: string; plan: PlanData } | null>(null);
  const fileKey = JSON.stringify(repeat);
  useEffect(() => {
    let live = true;
    if (!stats?.stitches) return;
    const t = setTimeout(() => {
      engine
        .exportPlan(doc, repeat)
        .then((p) => live && setFilePlan({ key: fileKey, plan: p }))
        .catch(() => live && setFilePlan(null));
    }, 120);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [doc, repeat, fileKey, stats?.stitches]);
  const exported = filePlan && filePlan.key === fileKey ? filePlan.plan : null;
  // until it is there: the editor's plan (with repeats, an estimate — each copy
  // sews every colour block, colour changes stay as they are)
  const fileStats =
    exported?.stats ??
    (stats && copies > 1
      ? {
          ...stats,
          stitches: stats.stitches * copies,
          width: stats.width + ((repeat.xRepeats ?? 1) - 1) * Math.abs(repeat.xSpacing ?? 100),
          height: stats.height + ((repeat.yRepeats ?? 1) - 1) * Math.abs(repeat.ySpacing ?? 100),
          trims: stats.trims * copies + (copies - 1) * (stats.colorChanges + 1),
          seconds:
            (stats.seconds - stats.colorChanges * (doc.machine.colorChangeSeconds ?? 0)) * copies +
            stats.colorChanges * (doc.machine.colorChangeSeconds ?? 0) +
            (copies - 1) * (stats.colorChanges + 1) * (doc.machine.trimSeconds ?? 0),
        }
      : stats);
  // the chosen frame, else the smallest that fits the design (with its repeats)
  const frame = machine.frames.find(sameHoop) ?? pickFrame(machine, fileStats, copies === 1 ? reach : undefined) ?? null;
  const checks = exportChecks({
    machine,
    frame,
    format: checkFmt,
    stats: fileStats,
    hoop: doc.hoop,
    outsideHoop: outsideHoop && copies === 1,
    reach: copies === 1 ? reach : undefined,
    machineFormat,
    distinctColours: distinct,
    cuts: exported
      ? {
          cutter: cutterOf(doc.machine),
          uncut: exported.uncut?.count ?? 0,
          brother: uncutTrims(exported.flags, exported.coords, { kind: "jumps", over: DEFAULT_CUT_OVER })?.count ?? 0,
        }
      : plan
        ? {
            cutter: cutterOf(doc.machine),
            uncut: (plan.uncut?.count ?? 0) * copies,
            brother: (uncutTrims(plan.flags, plan.coords, { kind: "jumps", over: DEFAULT_CUT_OVER })?.count ?? 0) * copies,
          }
        : undefined,
  });
  if (machineFormat && copies === 1) checks.push(...corners);
  // colours the machine screen shows quite differently (the order is right)
  const far = (colours ?? []).filter((c) => c.shown && !c.exact && (c.deltaE ?? 0) > 10).length;
  if (far && checkFmt === "pes")
    checks.push({
      id: "far",
      level: "warn",
      title: tn("filum.esportazione.n_colours_look_different", far),
      detail: t("filum.esportazione.nearest_brother_far") + (pesVersion === 1 ? t("filum.esportazione.pes_v6_also_stores_the") : ""),
    });
  // NOVAstitch (module p, P7): VP3 and SEW have no stop: the file turns each into a colour change
  const stopsAsColours = machineFormat && (checkFmt === "vp3" || checkFmt === "sew") ? (fileStats?.stops ?? 0) : 0;
  if (stopsAsColours) checks.push({ id: "p.stops", level: "ok", title: tn("p.export.stops_as_colours", stopsAsColours), detail: t("p.export.stops_as_colours.detail") });
  const blocks = stats?.stitches ? stats.colorChanges + 1 : 0;
  if (checkFmt === "sew" && blocks > SEW_MAX_COLOURS)
    checks.push({
      id: "sew-colours",
      level: "error",
      title: t("filum.esportazione.blocks_colours_sew_holds_at", { blocks, SEW_MAX_COLOURS }),
      detail: t("filum.esportazione.merge_colours_or_export_a"),
    });
  const errors = checks.filter((c) => c.level === "error").length;
  const warnings = checks.filter((c) => c.level === "warn").length;
  const machineFormats = formats.filter((f) => f.canWrite && !PROJECT.includes(f.extension) && !NOT_WRITTEN.includes(f.extension) && !DATA.includes(f.extension));
  const dataFormats = formats.filter((f) => f.canWrite && DATA.includes(f.extension));
  const pictureKinds = zipMode ? zipTargets.filter(isPicture) : isPicture(fmt) ? [fmt] : [];
  const hasPes = zipMode ? zipTargets.includes("pes") : fmt === "pes";
  const hasStitches = zipMode ? zipTargets.some((t) => t !== "svg") : !PROJECT.includes(fmt);
  /** A format button: picks the format, or in ZIP mode adds / removes it. */
  const fmtButton = (ext: string, label: string, hint: string, extra = "", title?: string) => {
    const on = zipMode ? zipTargets.includes(ext) : fmt === ext;
    return (
      <button key={ext} className={`${extra} ${zipMode ? "pick" : ""} ${on ? "on" : ""}`} onClick={() => (zipMode ? toggleTarget(ext) : setFmt(ext))} title={title}>
        <b>{label}</b>
        <span>{hint}</span>
      </button>
    );
  };
  /** The design's machine: its preset sets the stitch-out and time values too (as in Design ▸ Machine). */
  const pickMachine = (id: string) => {
    const p = presetById(id);
    // the preset's values over the design's own (lock stitches and the rest
    // stay); a preset without a cutter clears the old one
    useStore.getState().commit((d) => ({
      ...d,
      machine: p ? { ...d.machine, cutter: undefined, cutOver: undefined, ...p.values, profile: p.id } : { ...d.machine, profile: undefined },
    }));
    const m = machineById(id);
    if (m.formats.length && !m.formats.includes(fmt) && isMachine(fmt)) setFmt(m.formats[0]);
  };
  /** A frame of the machine as the design's hoop. */
  // NOVAstitch: through chooseHoop (module a: a.hoop.select writes nova.hoopKind, cap frames included)
  const pickHoop = (f: { id: string; name: string; width: number; height: number; shape?: "rect" | "oval" }) =>
    chooseHoop({ source: "preset", id: `machine:${machine.id}/${f.id}` }, () => useStore.getState().commit((d) => ({ ...d, hoop: { name: `${machine.brand} ${f.name}`.trim(), width: f.width, height: f.height, ...(f.shape ? { shape: f.shape } : {}) } })));
  const doExport = () => {
    // the default format (Preferences ▸ Export) is a file format, not a picture
    if (!isPicture(fmt) && fmt !== "threadlist") safeSetItem("filum.format", fmt);
    safeSetItem("filum.pesVersion", String(pesVersion));
    safeSetItem("filum.zip", zipMode ? "1" : "0");
    safeSetItem("filum.zipTargets", JSON.stringify(zipTargets));
    safeSetItem("filum.pictures", JSON.stringify(pics));
    onClose();
    if (zipMode) exportZip(zipTargets, opts, pics, fileName);
    // NOVAstitch: a machine file sends file.exported once written (module l)
    else exportTarget(fmt, opts, pics, fileName, isMachine(fmt));
  };
  const ext = targetExtension(fmt);
  const icon = (l: CheckLevel) => (l === "ok" ? <CheckCircle2 size={15} /> : l === "warn" ? <AlertTriangle size={15} /> : <XCircle size={15} />);

  return (
    <Dialog
      live
      wide
      title={t("filum.esportazione.export")}
      onClose={onClose}
      footer={
        <>
          {machineFormat && (
            <span className={`xp-verdict ${errors ? "error" : warnings ? "warn" : "ok"}`}>
              {icon(errors ? "error" : warnings ? "warn" : "ok")}
              {errors ? tn("filum.esportazione.n_problems", errors) : warnings ? tn("filum.esportazione.n_notes", warnings) : t("filum.esportazione.ready_for_the_machine")}
            </span>
          )}
          <div className="spacer" />
          <button className="btn" onClick={onClose}>
            {t("filum.esportazione.cancel")}
          </button>
          <button
            className={`btn ${errors ? "danger" : "primary"}`}
            disabled={(!stats?.stitches && hasStitches) || (zipMode && !zipTargets.length)}
            onClick={doExport}
            title={errors ? t("filum.esportazione.the_machine_will_probably_reject") : undefined}
          >
            {errors ? t("filum.esportazione.export_anyway") : zipMode ? t("filum.esportazione.export_filename_zip", { fileName }) : t("filum.esportazione.export_filename_ext", { fileName, ext })}
          </button>
        </>
      }
    >
      <div className="xp">
        <div className="xp-side">
          <section className="xp-sec">
            <h4>{t("filum.esportazione.machine")}</h4>
            <select className="select" value={machine.id} onChange={(e) => pickMachine(e.target.value)} title={t("filum.esportazione.models_the_design_s_machine", { models: machine.models })}>
              <MachineOptions />
            </select>
            <p className="hint xp-models" title={machine.models}>
              {machine.models}
            </p>
            {machine.frames.length > 0 && (
              <FrameButtons
                frames={machine.frames}
                isOn={(f) => sameHoop(f)}
                onPick={pickHoop}
              />
            )}
          </section>

          <section className="xp-sec">
            <h4>{t("filum.esportazione.format")}</h4>
            <div className="seg seg-full xp-mode">
              <button className={!zipMode ? "on" : ""} onClick={() => setZipMode(false)} title={t("filum.esportazione.save_one_file")}>
                {t("filum.esportazione.one_file")}
              </button>
              <button className={zipMode ? "on" : ""} onClick={() => setZipMode(true)} title={t("filum.esportazione.several_formats_the_thread_list")}>
                {t("filum.esportazione.several_zip")}
              </button>
            </div>
            <div className="xp-formats">
              {machineFormats.map((f) => {
                const reads = machine.id === "doc" || machine.formats.includes(f.extension);
                return fmtButton(
                  f.extension,
                  `.${f.extension.toUpperCase()}`,
                  FORMAT_HINT[f.extension] ?? fmtName(f),
                  reads ? "" : "other",
                  reads ? fmtName(f) : t("filum.esportazione.not_read_by", { name: fmtName(f), brand: machine.brand }),
                );
              })}
              {PROJECT.map((e) => fmtButton(e, ".SVG", t("filum.esportazione.svg_editable"), "project"))}
            </div>
          </section>

          {dataFormats.length > 0 && (
            <section className="xp-sec">
              <h4>{t("filum.esportazione.thread_lists_stitch_data")}</h4>
              <div className="xp-formats">
                {dataFormats.map((f) => fmtButton(f.extension, `.${targetExtension(f.extension).toUpperCase()}`, FORMAT_HINT[f.extension] ?? fmtName(f), "", fmtName(f)))}
              </div>
            </section>
          )}

          <section className="xp-sec">
            <h4>{t("filum.esportazione.pictures")}</h4>
            <div className="xp-formats">{PNG_TARGETS.map((t) => fmtButton(t, ".PNG", FORMAT_HINT[t], "", PICTURE_HINT[t]))}</div>
          </section>

          <section className="xp-sec">
            <h4>File</h4>
            <label className="xp-name">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} spellCheck={false} />
              <span className="stat">{zipMode ? t("filum.esportazione.zip") : `.${ext}`}</span>
            </label>
            {fileName !== name.trim() && <p className="hint">{t("filum.esportazione.saved_as_file", { file: `${fileName}.${zipMode ? "zip" : ext}` })}</p>}
            {hasPes && (
              <>
                <h4>{t("filum.esportazione.pes_version")}</h4>
                <div className="seg seg-full">
                  <button className={pesVersion === 1 ? "on" : ""} onClick={() => setPesVersion(1)} title={t("filum.esportazione.what_ink_stitch_writes_colours")}>
                    {t("filum.esportazione.v1_brother_colours")}
                  </button>
                  <button className={pesVersion === 6 ? "on" : ""} onClick={() => setPesVersion(6)} title={t("filum.esportazione.adds_the_exact_thread_list")}>
                    {t("filum.esportazione.v6_exact_threads")}
                  </button>
                </div>
                <p className="hint">{pesVersion === 1 ? t("filum.esportazione.most_compatible_brother_thread_colours") : t("filum.esportazione.exact_threads_older_machines_may")}</p>
              </>
            )}
            {pictureKinds.length > 0 && <PictureOptionsPanel kinds={pictureKinds} pics={pics} set={setPics} />}
            {hasStitches && <OriginChoice />}
            {hasStitches && <StopPositionChoice stops={stats?.stops ?? 0} />}
            {hasStitches && <RepeatOptions opts={repeat} set={setRepeat} width={stats?.width ?? 0} height={stats?.height ?? 0} />}
          </section>
          {/* NOVAstitch: the modules' space in the settings column (nova/core/slots.ts) */}
          <NovaSlot name="export" props={{ format: fmt }} />
        </div>

        <div className="xp-main">
          {fileStats && (
            <div className="stats-grid">
              <div className="stat-card">
                <div className="v">{fileStats.stitches.toLocaleString()}</div>
                <div className="k">{t("filum.esportazione.stitches")}{copies > 1 ? t("filum.esportazione.copies_copies", { copies }) : ""}</div>
              </div>
              <div className="stat-card">
                <div className="v">{fileStats.colorChanges + (fileStats.stitches ? 1 : 0)}</div>
                <div className="k">{t("filum.esportazione.colours_trims_trims", { trims: fileStats.trims })}</div>
              </div>
              <div className="stat-card">
                <div className="v">
                  {fileStats.width.toFixed(0)} × {fileStats.height.toFixed(0)}
                </div>
                <div className="k">mm</div>
              </div>
              <div className="stat-card">
                <div className="v">{fmtTime(fileStats.seconds)}</div>
                <div className="k">{t("filum.esportazione.at_spm_spm", { spm: doc.machine.spm })}</div>
              </div>
            </div>
          )}
          {zipMode && <ZipFileList targets={zipTargets} name={fileName} onRemove={toggleTarget} />}
          {pictureKinds.length > 0 && !(zipMode && machineFormat) && <PicturePreview kind={pictureKinds[0]} pics={pics} opts={opts} />}
          {machineFormat ? (
            <>
              <div className="xp-checks">
                {checks.map((c) => (
                  <div key={c.id} className={`xp-check ${c.level}`}>
                    {icon(c.level)}
                    <div>
                      <b>{c.title}</b>
                      <span>{c.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
              {colours && colours.length > 0 && <MachineColours colours={colours} fmt={checkFmt} />}
            </>
          ) : zipMode || isPicture(fmt) ? (
            isPicture(fmt) && !zipMode && <p className="hint">{PICTURE_HINT[fmt]}</p>
          ) : (
            <p className="hint">
              {DATA_HINT[fmt] ??
                (fmt === "svg"
                  ? t("filum.esportazione.an_svg_with_ink_stitch")
                  : t("filum.esportazione.the_filum_project_keeps_every"))}
            </p>
          )}
        </div>
      </div>
    </Dialog>
  );
}

/**
 * The thread to load for every colour block and what the machine will show
 * for it: PES / PEC store entries of Brother's thread table, JEF Janome's,
 * DST / EXP no colours at all.
 */
function MachineColours({ colours, fmt }: { colours: MachineColorInfo[]; fmt: string }) {
  const table = fmt === "jef" || fmt === "sew" ? "Janome" : "Brother";
  const noColours = colours.every((c) => !c.shown);
  const exact = colours.every((c) => c.exact);
  return (
    <div className="exp-colours">
      <div className="exp-colours-head">
        <b>{t("filum.esportazione.colour_sequence_on_the_machine")}</b>
        <span className="stat">
          {noColours
            ? t("filum.esportazione.this_format_stores_no_colours")
            : exact
              ? t("filum.esportazione.the_file_stores_the_exact")
              : t("filum.esportazione.the_file_stores_table_thread", { table, table_: table })}
        </span>
      </div>
      <div className="exp-colours-list">
        {colours.map((c) => (
          <div key={c.block} className="exp-colour">
            <span className="ec-n">{c.block + 1}</span>
            <i style={{ background: c.color }} />
            <span className="ec-name" title={[c.brand, c.code, c.name].filter(Boolean).join(" ")}>
              {[c.brand, c.code].filter(Boolean).join(" ")} <span className="stat">{c.name}</span>
            </span>
            {c.shown && !c.exact && (
              <>
                <span className="stat">→</span>
                <i style={{ background: c.shown.color }} />
                <span className="ec-name" title={`${table} ${c.shown.code} ${c.shown.name}`}>
                  {table} {c.shown.code} <span className="stat">{c.shown.name}</span>
                </span>
                <span className={`ec-de ${(c.deltaE ?? 0) > 10 ? "far" : ""}`}>{t("filum.esportazione.e_n", { n: (c.deltaE ?? 0).toFixed(0) })}</span>
              </>
            )}
            {c.exact && <span className="badge ok">{t("filum.esportazione.exact")}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Where the design sits in the machine file: its centre (the usual), or a
 *  chosen point (Ink/Stitch "origin" command) — e.g. the top-left corner. */
function OriginChoice() {
  const origin = useStore((s) => s.doc.options?.origin);
  const commit = useStore((s) => s.commit);
  const set = (o: [number, number] | undefined) => commit((d) => ({ ...d, options: { ...(d.options ?? defaultDesignOptions()), origin: o } }));
  const corner = (): [number, number] | null => {
    const d = useStore.getState().doc;
    const b = unionBoxes(d.objects.filter((o) => o.visible).map((o) => objectBoundsCached(o)));
    return b ? [+b.x.toFixed(2), +b.y.toFixed(2)] : null;
  };
  return (
    <>
      <h4>{t("filum.esportazione.origin")}</h4>
      <div className="seg seg-full">
        <button className={!origin ? "on" : ""} onClick={() => set(undefined)} title={t("filum.esportazione.the_design_is_centred_on")}>
          {t("filum.esportazione.centre")}
        </button>
        <button
          className={origin ? "on" : ""}
          onClick={() => {
            const c = corner();
            if (c) set(c);
          }}
          title={t("filum.esportazione.a_fixed_point_becomes_the")}
        >
          {t("filum.esportazione.point")}
        </button>
      </div>
      {origin && (
        <div className="xp-origin">
          <label className="ctx-field">
            X <Num value={origin[0]} unit="mm" step={1} onChange={(v) => set([v, origin[1]])} />
          </label>
          <label className="ctx-field">
            Y <Num value={origin[1]} unit="mm" step={1} onChange={(v) => set([origin[0], v])} />
          </label>
        </div>
      )}
    </>
  );
}
