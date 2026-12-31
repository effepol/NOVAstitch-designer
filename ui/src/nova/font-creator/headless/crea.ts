// Module k (Font Creator) without its window: «novastitch font crea» for module t (the human decision-maker,
// contract «Modulo t: font, varietà e carving come contenuti»; plan approved by the Architect, 06/12).
//
// A source (TTF/OTF, or SVG outlines) and a file of specifications become a font folder in today's
// format (font.json with its nova block, ltr.svg, rtl.svg when asked, preview.png, LICENSE), made by
// the Font Creator's own code: the outlines read and scaled as «Carica contorni» does (outlines.ts),
// each letter split and sewn by module m's «Dividi e dirigi» (planSplit: the same cuts, direction
// lines, overlap corners, branching and S/E as splitGroups), the columns checked as «Controlla il font»
// does (checks.ts), the right-to-left version as «Crea la versione destra→sinistra» (makeRtl), the
// files as «Salva» writes them (fontFiles).
// - A specification missing: today's Font Creator value, and the report says so; never silently.
// - Each letter in the report: done, to do (red pieces of «Dividi e dirigi»: the letter keeps only its
//   outline), skipped (not in the source); and its warnings (columns too narrow or too wide…).
// - Errors only when the source or the specifications can't be read, or there is no licence (the Font
//   Creator never saves a font without one, decision 3).
// Pure (no disk): the Node entry (main.ts) reads and writes the files.

import "../texts";
import "../../satin-tools/texts";
import { t } from "../../core/i18n";
import { defaultStitch } from "../../../lib/geometry";
import type { DesignObject, SatinParams, StitchDocument, StitchParams, Vec2 } from "../../../types";
import { copyrightLines } from "../ofl";
import { cornersOf, planSplit, snapToOutline, splitWarnings, type Line } from "../../satin-tools/split";
import { measurePlan } from "../../optimizer/planMeasure";
import { cleanMeasure } from "../../satin-tools/fratello";
import { drawnLines, machineOf, overMaxOf } from "../../optimizer/doc";
import { CHARS, MASTER_LETTERS } from "../charset";
import { glyphIssues } from "../checks";
import type { FontEngine } from "../engine";
import { fontFiles, saveProblem } from "../folder";
import { designOf } from "../glyphs";
import { setCapHeight, BASE_HEIGHT } from "../guides";
import { emptyGlyph, glyphOf, newFont, type FontProject } from "../model";
import { importOutlineFont, importSvgFiles, notTheAuthor, readOutlineFont, type ToMm } from "../outlines";
import { makeRtl } from "../tools";
import type { ZipEntry } from "../../../lib/zip";

/** The version of the specifications' format this command reads. */
export const SPEC_VERSION = 1;

/** The source: a TTF/OTF, or SVG files (one per letter, or one with the letters in groups). */
export type Sorgente = ({ kind: "font"; name: string; bytes: Uint8Array } | { kind: "svg"; name: string; files: { name: string; text: string }[] }) & {
  /** The OFL.txt found next to the source (its copyright lines go into LICENSE). */
  ofl?: string;
};

export type Tipo = "satin" | "dueBinari" | "riempimento";
type Pt = [number, number];
type Seg = [Pt, Pt];

/** One letter's specifications (all optional). */
export interface SpecLettera {
  tipo?: Tipo;
  tagli?: Seg[];
  direzioni?: Seg[];
  angoli?: Seg[];
  inizio?: Pt;
  fine?: Pt;
  binari?: [Pt[], Pt[]][];
  angolo?: number;
  margini?: { sinistra: number; destra: number };
}

/** The file of specifications, as read (every field optional). */
export interface Specifiche {
  specifiche?: number;
  nome?: string;
  altezzaMaiuscole?: number;
  caratteri?: "base" | string[];
  unita?: "font" | "mm";
  punto?: { tipo?: Tipo; satin?: Partial<SatinParams>; riempimento?: { angolo?: number } };
  rtl?: boolean;
  licenza?: { nome?: string; fontOriginale?: string; url?: string; autore?: boolean };
  lettere?: Record<string, SpecLettera>;
}

export type Stato = "fatto" | "daFare" | "saltata";
export interface RigaRapporto {
  ch: string;
  stato: Stato;
  avvisi: string[];
}
export interface Rapporto {
  font: string;
  lettere: RigaRapporto[];
  /** Specifications missing, with the value used. */
  mancanti: string[];
  /** Warnings about the whole font or the specifications. */
  avvisi: string[];
}
export interface Risultato {
  font: FontProject;
  files: ZipEntry[];
  rapporto: Rapporto;
}

/** A specification that stops the work (exit code 1). */
export class CreaError extends Error {}

// --- reading the specifications -----------------------------------------------------------

const TOP = ["specifiche", "nome", "altezzaMaiuscole", "caratteri", "unita", "punto", "rtl", "licenza", "lettere"];
const LETTER = ["tipo", "tagli", "direzioni", "angoli", "inizio", "fine", "binari", "angolo", "margini"];
const TIPI: Tipo[] = ["satin", "dueBinari", "riempimento"];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPt = (v: unknown): v is Pt => Array.isArray(v) && v.length === 2 && v.every(isNum);
const isSeg = (v: unknown): v is Seg => Array.isArray(v) && v.length === 2 && v.every(isPt);
const isRail = (v: unknown): v is Pt[] => Array.isArray(v) && v.length >= 2 && v.every(isPt);

/** The specifications checked: what is understood is kept; anything else is a warning (never an error). */
export function readSpecifiche(raw: unknown): { spec: Specifiche; avvisi: string[] } {
  const avvisi: string[] = [];
  if (raw === undefined || raw === null) return { spec: {}, avvisi };
  if (!isObj(raw)) throw new CreaError(t("k.crea.specNotObject"));
  const bad = (field: string) => avvisi.push(t("k.crea.specBad", { field }));
  for (const k of Object.keys(raw)) if (!TOP.includes(k)) avvisi.push(t("k.crea.specUnknown", { field: k }));
  const spec: Specifiche = {};
  if (raw.specifiche !== undefined) {
    if (raw.specifiche !== SPEC_VERSION) avvisi.push(t("k.crea.specVersion", { v: String(raw.specifiche), mine: SPEC_VERSION }));
    spec.specifiche = SPEC_VERSION;
  }
  if (raw.nome !== undefined) typeof raw.nome === "string" && raw.nome.trim() ? (spec.nome = raw.nome.trim()) : bad("nome");
  if (raw.altezzaMaiuscole !== undefined) isNum(raw.altezzaMaiuscole) && raw.altezzaMaiuscole > 0 ? (spec.altezzaMaiuscole = raw.altezzaMaiuscole) : bad("altezzaMaiuscole");
  if (raw.caratteri !== undefined) {
    if (raw.caratteri === "base") spec.caratteri = "base";
    else if (Array.isArray(raw.caratteri) && raw.caratteri.every((c) => typeof c === "string" && c.length)) spec.caratteri = raw.caratteri as string[];
    else bad("caratteri");
  }
  if (raw.unita !== undefined) raw.unita === "font" || raw.unita === "mm" ? (spec.unita = raw.unita) : bad("unita");
  if (raw.punto !== undefined) {
    if (!isObj(raw.punto)) bad("punto");
    else {
      const p: NonNullable<Specifiche["punto"]> = {};
      if (raw.punto.tipo !== undefined) TIPI.includes(raw.punto.tipo as Tipo) ? (p.tipo = raw.punto.tipo as Tipo) : bad("punto.tipo");
      if (raw.punto.satin !== undefined) isObj(raw.punto.satin) ? (p.satin = raw.punto.satin as Partial<SatinParams>) : bad("punto.satin");
      if (raw.punto.riempimento !== undefined) {
        const r = raw.punto.riempimento;
        isObj(r) && (r.angolo === undefined || isNum(r.angolo)) ? (p.riempimento = { ...(isNum(r.angolo) ? { angolo: r.angolo } : {}) }) : bad("punto.riempimento");
      }
      for (const k of Object.keys(raw.punto)) if (!["tipo", "satin", "riempimento"].includes(k)) avvisi.push(t("k.crea.specUnknown", { field: `punto.${k}` }));
      spec.punto = p;
    }
  }
  if (raw.rtl !== undefined) typeof raw.rtl === "boolean" ? (spec.rtl = raw.rtl) : bad("rtl");
  if (raw.licenza !== undefined) {
    if (!isObj(raw.licenza)) bad("licenza");
    else {
      const l: NonNullable<Specifiche["licenza"]> = {};
      for (const k of ["nome", "fontOriginale", "url"] as const) if (raw.licenza[k] !== undefined) typeof raw.licenza[k] === "string" ? (l[k] = (raw.licenza[k] as string).trim()) : bad(`licenza.${k}`);
      if (raw.licenza.autore !== undefined) typeof raw.licenza.autore === "boolean" ? (l.autore = raw.licenza.autore) : bad("licenza.autore");
      for (const k of Object.keys(raw.licenza)) if (!["nome", "fontOriginale", "url", "autore"].includes(k)) avvisi.push(t("k.crea.specUnknown", { field: `licenza.${k}` }));
      spec.licenza = l;
    }
  }
  if (raw.lettere !== undefined) {
    if (!isObj(raw.lettere)) bad("lettere");
    else {
      spec.lettere = {};
      for (const [ch, v] of Object.entries(raw.lettere)) {
        const at = (f: string) => `lettere.${ch}.${f}`;
        if (!isObj(v)) {
          bad(`lettere.${ch}`);
          continue;
        }
        const l: SpecLettera = {};
        for (const k of Object.keys(v)) if (!LETTER.includes(k)) avvisi.push(t("k.crea.specUnknown", { field: at(k) }));
        if (v.tipo !== undefined) TIPI.includes(v.tipo as Tipo) ? (l.tipo = v.tipo as Tipo) : bad(at("tipo"));
        for (const k of ["tagli", "direzioni", "angoli"] as const) if (v[k] !== undefined) Array.isArray(v[k]) && (v[k] as unknown[]).every(isSeg) ? (l[k] = v[k] as Seg[]) : bad(at(k));
        for (const k of ["inizio", "fine"] as const) if (v[k] !== undefined) isPt(v[k]) ? (l[k] = v[k] as Pt) : bad(at(k));
        if (v.binari !== undefined) Array.isArray(v.binari) && v.binari.length && v.binari.every((x) => Array.isArray(x) && x.length === 2 && x.every(isRail)) ? (l.binari = v.binari as [Pt[], Pt[]][]) : bad(at("binari"));
        if (v.angolo !== undefined) isNum(v.angolo) ? (l.angolo = v.angolo) : bad(at("angolo"));
        if (v.margini !== undefined) isObj(v.margini) && isNum(v.margini.sinistra) && isNum(v.margini.destra) ? (l.margini = { sinistra: v.margini.sinistra, destra: v.margini.destra }) : bad(at("margini"));
        spec.lettere[ch] = l;
      }
    }
  }
  return { spec, avvisi };
}

// --- the letters ----------------------------------------------------------------------

/** The characters to make: the masters first (A H M G o a p), then the others in the grid's order. */
export function ordine(chars: readonly string[]): string[] {
  return [...MASTER_LETTERS.filter((c) => chars.includes(c)), ...chars.filter((c) => !MASTER_LETTERS.includes(c))];
}

/** A letter's outline (path data in mm, the reference) as one shape to split, through the engine's SVG reader. */
async function outlineObject(ch: string, reference: string[], engine: FontEngine): Promise<DesignObject | null> {
  // the engine reads millimetres from an SVG in mm; the view box moved so that nothing is negative
  const O = 1000;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${2 * O}mm" height="${2 * O}mm" viewBox="${-O} ${-O} ${2 * O} ${2 * O}"><path d="${reference.join(" ")}" style="fill:#000000;stroke:none"/></svg>`;
  const objs = (await engine.importSvg(svg)).document.objects.filter((o) => o.paths.some((sp) => sp.closed));
  if (!objs.length) return null;
  const back = (p: Vec2): Vec2 => [p[0] - O, p[1] - O];
  const paths = objs.flatMap((o) => o.paths.filter((sp) => sp.closed)).map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ p: back(n.p), ...(n.i ? { i: back(n.i) } : {}), ...(n.o ? { o: back(n.o) } : {}) })) }));
  return { ...objs[0], id: `${ch}-contorno`, name: ch, paths, thread: "k1" } as DesignObject;
}

const r2 = (v: number) => (Math.round(v * 100) / 100).toLocaleString("it-IT");
/** How near the outline (mm) a cut's end is taken as on it: well below a font unit at any usable size, well above 2 decimals' rounding. */
export const SNAP_MM = 0.01;
/** The point of segment o nearest q. */
function nearestOn(q: Vec2, o: Line): Vec2 {
  const e: Vec2 = [o[1][0] - o[0][0], o[1][1] - o[0][1]];
  const l2 = e[0] * e[0] + e[1] * e[1];
  const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((q[0] - o[0][0]) * e[0] + (q[1] - o[0][1]) * e[1]) / l2));
  return [o[0][0] + e[0] * t, o[0][1] + e[1] * t];
}
const toSegment = (q: Vec2, o: Line) => {
  const p = nearestOn(q, o);
  return Math.hypot(p[0] - q[0], p[1] - q[1]);
};
const ptText = (p: Vec2) => `(${r2(p[0])}; ${r2(p[1])})`;

interface LetterOut {
  objects: DesignObject[];
  stato: Stato;
  avvisi: string[];
}

/** One letter made from its outline and its specifications. */
async function makeLetter(f: FontProject, ch: string, l: SpecLettera, spec: Specifiche, toMm: ToMm | null, engine: FontEngine): Promise<LetterOut> {
  const avvisi: string[] = [];
  const units = spec.unita ?? "font";
  // the specifications' coordinates into the glyph's mm, and back (for the report)
  const fwd = (p: Pt): Vec2 => (units === "mm" || !toMm ? [p[0], p[1]] : [toMm.a * p[0] + toMm.b, toMm.c * p[1] + toMm.d]);
  const inv = (p: Vec2): Vec2 => (units === "mm" || !toMm ? p : [(p[0] - toMm.b) / toMm.a, (p[1] - toMm.d) / toMm.c]);
  const seg = (s: Seg): Line => [fwd(s[0]), fwd(s[1])];
  const tipo: Tipo = l.tipo ?? spec.punto?.tipo ?? "satin";
  const satinStitch = { ...defaultStitch("satin"), ...(spec.punto?.satin ?? {}) } as SatinParams;
  const outline = await outlineObject(ch, glyphOf(f, ch).reference, engine);

  if (tipo === "dueBinari") {
    if (!l.binari) return { objects: [], stato: "daFare", avvisi: [t("k.crea.noRails")] };
    const objs = l.binari.map(
      ([a, b], i) =>
        ({
          id: `${ch}-${i + 1}`,
          name: `${ch} ${i + 1}`,
          thread: "k1",
          visible: true,
          locked: false,
          trimAfter: false,
          stopAfter: false,
          paths: [a, b].map((r) => ({ closed: false, nodes: r.map((p) => ({ p: fwd(p) })) })),
          stitch: satinStitch as StitchParams,
        }) as DesignObject,
    );
    // sewn in the order given, from its start to its end
    if (l.inizio) objs[0] = { ...objs[0], start: fwd(l.inizio) };
    if (l.fine) objs[objs.length - 1] = { ...objs[objs.length - 1], end: fwd(l.fine) };
    if (objs.length > 1) avvisi.push(t("k.crea.railsOrder"));
    return { objects: objs, stato: "fatto", avvisi };
  }
  if (!outline) return { objects: [], stato: "daFare", avvisi: [t("k.crea.noOutline")] };
  if (tipo === "riempimento") {
    const angle = l.angolo ?? spec.punto?.riempimento?.angolo ?? (defaultStitch("fill") as { angle?: number }).angle ?? 45;
    const o = { ...outline, id: `${ch}-1`, stitch: { ...defaultStitch("fill"), angle } as StitchParams } as DesignObject;
    if (l.inizio) o.start = fwd(l.inizio);
    if (l.fine) o.end = fwd(l.fine);
    return { objects: [o], stato: "fatto", avvisi };
  }
  // satin: «Dividi e dirigi», as the user does it by hand. A cut's ends are put on the outline as the
  // tool puts them: an end written to 2 decimals in font units (as the report offers it) lies a few
  // hundred-thousandths of a mm off the outline, and module m counts an end on the outline only within
  // a micron, so the cut offered and written back would not count (module t, 06/12).
  const onEdge = (q: Vec2): Vec2 => {
    const e = snapToOutline(outline, q);
    return Math.hypot(e[0] - q[0], e[1] - q[1]) <= SNAP_MM ? e : q;
  };
  const edged = (s: Seg): Line => seg(s).map(onEdge) as Line;
  // a T's end on another cut (the report offers T's too): put on that cut, as the tool does
  const onCuts = (lines: Line[]): Line[] =>
    lines.map((c, k) =>
      c.map((q) => {
        let best: Vec2 = q;
        let bd = SNAP_MM;
        lines.forEach((o, j) => {
          if (j === k) return;
          const p = nearestOn(q, o);
          const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
          if (d > 1e-9 && d <= bd) (bd = d), (best = p);
        });
        return best;
      }) as Line,
    );
  const cuts = onCuts((l.tagli ?? []).map(edged));
  const doc: StitchDocument = designOf(f, [outline]);
  const params = {
    id: outline.id,
    cuts,
    directions: (l.direzioni ?? []).map(seg),
    laps: (l.angoli ?? []).map(edged),
    start: l.inizio ? fwd(l.inizio) : null,
    end: l.fine ? fwd(l.fine) : null,
    stitch: satinStitch,
    // module m (B127): a font's letter keeps its jumps (the lettering trims them at its real size)
    keepJumps: true,
  };
  const made = planSplit(doc, params);
  // module m, B194.1 (the human decision-maker): an S or an E on the middle of a testata stays there (the join with the
  // letter before does not move), unless from there thread stays in sight or a piece over the sewing beyond 1 mm; then
  // the corner, if from there not
  const clean = async (p: typeof made) => {
    if (!p || p.blocked.length) return false;
    const objs = p.doc.objects.filter((o) => o.id !== outline.id);
    // B196: the last stitch up to 0.5 mm counts as no thread in sight (fratello.ts)
    return cleanMeasure(measurePlan(objs, await engine.plan({ ...p.doc, objects: objs }), { overMax: overMaxOf(p.doc), sewThrough: machineOf(p.doc).sewThrough, drawn: drawnLines(p.doc) }));
  };
  // point by point, the fewest moved first: the end alone on a corner, the start alone, then both (as fratello.ts)
  let plan = made;
  if (made && !made.blocked.length && !(await clean(made))) {
    const S = params.start, E = params.end;
    const cs = (S && cornersOf(made.doc.objects, S)) || [], ce = (E && cornersOf(made.doc.objects, E)) || [];
    const tries: [Vec2 | null, Vec2 | null][] = [...ce.map((e) => [S, e] as [Vec2 | null, Vec2 | null]), ...cs.map((c) => [c, E] as [Vec2 | null, Vec2 | null]), ...cs.flatMap((c) => ce.map((e) => [c, e] as [Vec2 | null, Vec2 | null]))];
    for (const [s0, e0] of tries) {
      const p = planSplit(doc, { ...params, start: s0, end: e0 });
      if (await clean(p)) {
        plan = p;
        break;
      }
    }
  }
  if (!plan) return { objects: [], stato: "daFare", avvisi: [t("k.crea.noSplit")] };
  if (!l.inizio || !l.fine) avvisi.push(t("k.crea.endsAuto"));
  for (const w of splitWarnings(plan, "studio")) {
    if (w !== "m.split.blocked") avvisi.push(t(w));
  }
  for (const p of plan.proposals) avvisi.push(t("k.crea.proposal", { from: ptText(inv(p[0])), to: ptText(inv(p[1])) }));
  if (plan.blocked.length) {
    // a cut offered along one already given (module m, 06/12): writing it again would change nothing
    const given = (c: Line) => cuts.some((g) => c.every((q) => toSegment(q, g) <= SNAP_MM));
    const offers = plan.blocked.map((b) =>
      !b.cut ? t("k.crea.noCutOffered") : given(b.cut) ? t("k.crea.cutAlready", { from: ptText(inv(b.cut[0])), to: ptText(inv(b.cut[1])) }) : t("k.crea.cutOffered", { from: ptText(inv(b.cut[0])), to: ptText(inv(b.cut[1])) }),
    );
    return { objects: [], stato: "daFare", avvisi: [t("k.crea.blocked", { n: plan.blocked.length, cuts: offers.join("; ") }), ...avvisi] };
  }
  const objects = plan.doc.objects.filter((o) => o.id !== outline.id).map((o) => ({ ...o, thread: "k1" }) as DesignObject);
  return { objects, stato: "fatto", avvisi };
}

// --- the font ---------------------------------------------------------------------------

/** The font made from a source and its specifications (raw: the JSON as read; undefined: none given). */
export async function crea(src: Sorgente, raw: unknown, engine: FontEngine): Promise<Risultato> {
  const { spec, avvisi } = readSpecifiche(raw);
  const mancanti: string[] = [];
  if (raw === undefined) avvisi.push(t("k.crea.noSpec"));

  // the font's height
  let f = newFont();
  const cap = spec.altezzaMaiuscole ?? BASE_HEIGHT;
  if (spec.altezzaMaiuscole === undefined) mancanti.push(t("k.crea.missing.cap", { mm: r2(cap) }));
  f = { ...f, guides: setCapHeight(f.guides, cap) };

  // the characters: today's set, the masters first
  let wanted: string[];
  if (!spec.caratteri || spec.caratteri === "base") {
    wanted = [...CHARS];
    if (!spec.caratteri) mancanti.push(t("k.crea.missing.chars"));
  } else {
    wanted = CHARS.filter((c) => (spec.caratteri as string[]).includes(c));
    const other = (spec.caratteri as string[]).filter((c) => !CHARS.includes(c));
    if (other.length) avvisi.push(t("k.crea.notInSet", { chars: other.join(" ") }));
  }
  for (const ch of Object.keys(spec.lettere ?? {})) if (!wanted.includes(ch)) avvisi.push(t("k.crea.letterNotWanted", { ch }));

  // the outlines, as «Carica contorni» loads them
  let toMm: Record<string, ToMm> = {};
  let family = "";
  let source: { name?: string; license?: string; url?: string; copyright?: string[] } = {};
  if (src.kind === "font") {
    let of;
    try {
      of = readOutlineFont(src.bytes);
    } catch (e) {
      throw new CreaError(t("k.crea.sourceUnreadable", { name: src.name, why: String((e as Error)?.message ?? e) }));
    }
    const r = importOutlineFont(f, of, wanted);
    f = r.font;
    toMm = r.toMm ?? {};
    family = of.family;
    source = { name: of.family, license: of.license, url: of.licenseUrl, copyright: [of.copyright] };
    avvisi.push(...r.warnings);
  } else {
    const r = await importSvgFiles(f, src.files, engine);
    f = { ...r.font, unassigned: [] };
    toMm = r.toMm ?? {};
    avvisi.push(...r.warnings);
    if (!r.filled.length) throw new CreaError(t("k.crea.sourceEmpty", { name: src.name }));
  }

  // name and licence
  const name = spec.nome ?? (family || src.name.replace(/\.(ttf|otf)$/i, "") || "font");
  if (!spec.nome) mancanti.push(t("k.crea.missing.name", { name }));
  f = { ...f, info: { ...f.info, name } };
  const lic = spec.licenza ?? {};
  if (lic.nome) f = { ...f, info: { ...f.info, font_license: lic.nome } };
  if (lic.fontOriginale) f = { ...f, info: { ...f.info, original_font: lic.fontOriginale } };
  if (lic.url) f = { ...f, info: { ...f.info, original_font_url: lic.url } };
  // the source's copyright lines: its OFL.txt when there is one next to it, else the font's own notice
  const oflLines = src.ofl ? copyrightLines(src.ofl) : [];
  if (oflLines.length) source = { ...source, copyright: oflLines };
  if (lic.autore !== true && (src.kind === "font" || lic.autore === false)) {
    f = notTheAuthor(f, source).font;
    if (lic.autore === undefined) mancanti.push(t("k.crea.missing.author"));
  }
  if (!lic.nome) {
    if (String(f.info.font_license ?? "").trim()) mancanti.push(t("k.crea.missing.license", { license: String(f.info.font_license) }));
  }
  const problem = saveProblem(f);
  if (problem) throw new CreaError(t("k.crea.noLicense"));

  // the stitch
  if (!spec.punto?.tipo) mancanti.push(t("k.crea.missing.type"));
  if (!spec.punto?.satin) mancanti.push(t("k.crea.missing.satin"));

  // each letter
  const lettere: RigaRapporto[] = [];
  for (const ch of ordine(wanted)) {
    const g = glyphOf(f, ch);
    const l = spec.lettere?.[ch] ?? {};
    if (!g.reference.length && (l.tipo ?? spec.punto?.tipo) !== "dueBinari") {
      lettere.push({ ch, stato: "saltata", avvisi: [t("k.crea.notInSource")] });
      continue;
    }
    const out = await makeLetter(f, ch, l, spec, toMm[ch] ?? null, engine);
    if (!spec.lettere?.[ch]) out.avvisi.unshift(t("k.crea.noLetterSpec"));
    const margins = l.margini ? { left: l.margini.sinistra, right: l.margini.destra } : g.margins;
    f = { ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), ...g, objects: out.objects, margins, status: out.stato === "fatto" ? "done" : "todo" } } };
    if (out.stato === "fatto") out.avvisi.push(...glyphIssues(f, ch).map((i) => i.text));
    lettere.push({ ch, stato: out.stato, avvisi: out.avvisi });
  }
  if (spec.rtl) f = makeRtl(f);
  else if (spec.rtl === undefined) mancanti.push(t("k.crea.missing.rtl"));

  const files = await fontFiles(f, engine);
  return { font: f, files, rapporto: { font: name, lettere, mancanti, avvisi } };
}

// --- the report -----------------------------------------------------------------------

/** The report as text: one line per letter, then what was missing, the font's warnings, a summary. */
export function rapportoTesto(r: Rapporto): string {
  const lines = [t("k.crea.report.title", { name: r.font }), ""];
  const w = Math.max(1, ...r.lettere.map((l) => [...l.ch].length));
  for (const l of r.lettere) {
    const head = `${l.ch.padEnd(w)}  ${t(`k.crea.state.${l.stato}`)}`;
    lines.push(l.avvisi.length ? `${head}: ${l.avvisi.join(" · ")}` : head);
  }
  if (r.mancanti.length) lines.push("", t("k.crea.report.missing"), ...r.mancanti.map((m) => `— ${m}`));
  if (r.avvisi.length) lines.push("", t("k.crea.report.warnings"), ...r.avvisi.map((m) => `— ${m}`));
  const n = (s: Stato) => r.lettere.filter((l) => l.stato === s).length;
  lines.push("", t("k.crea.report.summary", { done: n("fatto"), todo: n("daFare"), skipped: n("saltata"), warnings: avvisiTotali(r) }));
  return lines.join("\n") + "\n";
}

/** How many warnings the report holds (letters' and font's; the missing specifications are warnings too). */
export const avvisiTotali = (r: Rapporto) => r.lettere.reduce((s, l) => s + l.avvisi.length, 0) + r.avvisi.length + r.mancanti.length;

/** The exit code: 0 done; 2 with --rigoroso when there is any warning or a letter not done. */
export function codiceUscita(r: Rapporto, rigoroso: boolean): 0 | 2 {
  if (!rigoroso) return 0;
  return avvisiTotali(r) || r.lettere.some((l) => l.stato !== "fatto") ? 2 : 0;
}
