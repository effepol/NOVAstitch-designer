// Auto-route running stitch on the selection (see ./route for the routing).

import { t, tn } from "../nova/i18n/filum";
import { t as coreT } from "../nova/core/i18n";

/** NOVAstitch (04/12): an original kept hidden, «(original)» in any language. */
const isOriginal = (name: string): boolean => name.endsWith(" (original)") || name === coreT("core.route.original", { name: name.slice(0, name.lastIndexOf(" (")) });
import type { DesignObject, Vec2 } from "../types";
import { useStore } from "../store";
import { flattenSubPath } from "./bezier";
import { uid } from "./geometry";
import { routeRunning } from "./route";
import { autoSatin } from "./autoSatin";
import { withParent } from "./groups";
import { pruneGroups } from "./layerRows";
import { safeSetItem } from "./storage";
import { keepEnds } from "../nova/sequence/keepEnds";

// ---------------------------------------------------------------------------
// The action on the selection


/** Running-stitch objects among the selection that can be routed together. */
export function routableSelection(): DesignObject[] {
  const s = useStore.getState();
  return s.doc.objects.filter((o) => s.selection.includes(o.id) && o.stitch.type === "running" && !o.stitch.ripple);
}

/**
 * Route the selected running-stitch lines (Ink/Stitch "Auto-route running
 * stitch"): the lines of one thread and stitch settings into one object,
 * placed where the first of them was, in their thread and settings (lines
 * of other threads or settings are routed apart, so each keeps its style);
 * lines sewn twice where the route travels.
 */
export function autoRouteSelection(redwork = false): string | null {
  const s = useStore.getState();
  const objs = routableSelection();
  if (objs.length < 1) return t("filum.messaggi.select_running_lines");
  // one route per thread and stitch settings
  const sets = new Map<string, DesignObject[]>();
  for (const o of objs) {
    const k = `${o.thread} ${JSON.stringify(o.stitch)}`;
    sets.set(k, [...(sets.get(k) ?? []), o]);
  }
  const routes: { first: string; members: string[]; obj: DesignObject; lines: number; parts: number }[] = [];
  for (const set of sets.values()) {
    const lines = set.flatMap((o) => o.paths.map((sp) => flattenSubPath(sp, 0.1)));
    const paths = routeRunning(lines, { start: set[0].start ?? lines[0]?.[0], redwork });
    if (!paths.length) continue;
    const first = set[0];
    routes.push({
      first: first.id,
      members: set.map((o) => o.id),
      lines: lines.length,
      parts: paths.length,
      // NOVAstitch («b parte 3»): the lines' start and end stay, if they still lie on the route (or within 2 mm)
      obj: keepEnds({ start: set.find((o) => o.start)?.start, end: set.find((o) => o.end)?.end }, [
        {
          ...first,
          id: uid(),
          name: coreT(redwork ? "core.route.redwork" : "core.route.routed", { name: first.name }),
          // its doubled stretches are meant (the overlap check leaves them alone)
          routed: true,
          paths: paths.map((pts) => ({ closed: false, nodes: pts.map((p) => ({ p })) })),
        },
      ])[0],
    });
  }
  if (!routes.length) return t("filum.messaggi.nothing_to_route");
  // the lines of a style that routed to nothing stay as they were
  const ids = new Set(routes.flatMap((r) => r.members));
  const at = new Map(routes.map((r) => [r.first, r.obj]));
  s.commit((d) =>
    pruneGroups({
      ...d,
      objects: d.objects.flatMap((o) => (at.has(o.id) ? [at.get(o.id)!] : ids.has(o.id) ? [] : [o])),
    }),
  );
  s.select(routes.map((r) => r.obj.id));
  const lines = routes.reduce((n, r) => n + r.lines, 0);
  const parts = routes.reduce((n, r) => n + r.parts, 0);
  const apart = routes.length > 1 ? t("filum.messaggi.n_routes_apart", { n: routes.length }) : "";
  if (redwork) {
    s.toast(tn("filum.messaggi.redwork_n_lines", lines) + (parts > routes.length ? t("filum.messaggi.in_parts_separate_parts", { parts }) : routes.length > 1 ? "" : t("filum.messaggi.one_path_no_jumps")) + apart);
    return null;
  }
  const jumps = parts - routes.length;
  s.toast(t("filum.messaggi.routed_lines_into_paths", { lines: tn("filum.messaggi.n_lines", lines), paths: tn("filum.messaggi.n_paths", parts) }) + (jumps ? tn("filum.messaggi.n_jumps_between_parts", jumps) : t("filum.messaggi.no_jumps")) + apart);
  return null;
}

/**
 * Jump to stroke (Ink/Stitch): where the plan jumps from one object to the
 * next one in the same thread, a running-stitch connector is inserted
 * between them instead (between `min` and `max` mm long; longer jumps stay
 * jumps and get trimmed). Applies to the selection, or the whole design.
 */
export function jumpsToStrokes(min = 1, max = 15): string | null {
  const s = useStore.getState();
  const plan = s.plan;
  if (!plan) return t("filum.messaggi.no_stitches_yet");
  const sel = new Set(s.selection);
  const objs = s.doc.objects;
  // first and last stitch of every object in the plan
  const first = new Map<number, Vec2>();
  const last = new Map<number, Vec2>();
  for (let i = 0; i < plan.objects.length; i++) {
    const o = plan.objects[i];
    if (o === 0xffffffff || plan.flags[i] & 31) continue;
    const p: Vec2 = [plan.coords[i * 2], plan.coords[i * 2 + 1]];
    if (!first.has(o)) first.set(o, p);
    last.set(o, p);
  }
  const visible = objs.map((o, i) => [o, i] as const).filter(([o, i]) => o.visible && first.has(i));
  const inserts: { after: string; obj: DesignObject }[] = [];
  for (let k = 0; k + 1 < visible.length; k++) {
    const [a, ia] = visible[k];
    const [b, ib] = visible[k + 1];
    if (sel.size && !(sel.has(a.id) && sel.has(b.id))) continue;
    if (a.thread !== b.thread || a.trimAfter || a.stopAfter) continue;
    const p = last.get(ia)!;
    const q = first.get(ib)!;
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < min || d > max) continue;
    inserts.push({
      after: a.id,
      obj: {
        id: uid(),
        name: `${a.name} → ${b.name}`,
        thread: a.thread,
        visible: true,
        locked: false,
        trimAfter: false,
        stopAfter: false,
        paths: [{ closed: false, nodes: [{ p }, { p: q }] }],
        stitch: { type: "running", length: 2.5, tolerance: 0.2, repeats: 1, beanRepeats: 0 },
      },
    });
  }
  if (!inserts.length) return t("filum.messaggi.no_jumps_between", { min, max });
  s.commit((d) => {
    const out: DesignObject[] = [];
    for (const o of d.objects) {
      out.push(o);
      for (const ins of inserts) if (ins.after === o.id) out.push(ins.obj);
    }
    return { ...d, objects: out };
  });
  s.toast(tn("filum.messaggi.jumps_to_running", inserts.length));
  return null;
}

// ---------------------------------------------------------------------------
// Auto-route satin columns (see ./autoSatin)

const SATIN_OPTS = "filum.autoSatin";

/** The remembered options of Auto-route satins. */
export function autoSatinOptions(): { trim: boolean; preserveOrder: boolean; keepOriginals: boolean } {
  try {
    return { trim: false, preserveOrder: false, keepOriginals: false, ...JSON.parse(localStorage.getItem(SATIN_OPTS) ?? "{}") };
  } catch {
    return { trim: false, preserveOrder: false, keepOriginals: false };
  }
}
export function setAutoSatinOptions(o: Partial<ReturnType<typeof autoSatinOptions>>) {
  safeSetItem(SATIN_OPTS, JSON.stringify({ ...autoSatinOptions(), ...o }));
}

/**
 * Route the selected satin columns (with running lines showing where to
 * travel) into one sewing order: satins cut where the route turns, running
 * underpaths between them (Ink/Stitch "Auto-route satin columns").
 */
export function autoRouteSatins(): string | null {
  const s = useStore.getState();
  const sel = s.doc.objects.filter((o) => s.selection.includes(o.id) && (o.stitch.type === "satin" || (o.stitch.type === "running" && !o.stitch.ripple)));
  if (!sel.some((o) => o.stitch.type === "satin")) return t("filum.messaggi.select_satin_columns");
  const opts = autoSatinOptions();
  const routed = autoSatin(sel, { ...opts, start: sel[0].start, end: sel[sel.length - 1].end });
  if (!routed?.length) return t("filum.messaggi.nothing_to_route");
  const ids = new Set(sel.map((o) => o.id));
  const at = s.doc.objects.findIndex((o) => ids.has(o.id));
  const group = uid("g");
  const out = routed.map((o) => ({ ...o, group }));
  // the route's group sits in the group the columns shared, if any
  const around = sel.every((o) => o.group === sel[0].group) ? sel[0].group : undefined;
  s.commit((d) => {
    // the originals: removed, or kept hidden so they are not sewn twice
    const rest = opts.keepOriginals ? d.objects.map((o) => (ids.has(o.id) ? { ...o, visible: false, name: isOriginal(o.name) ? o.name : coreT("core.route.original", { name: o.name }) } : o)) : d.objects.filter((o) => !ids.has(o.id));
    const pos = opts.keepOriginals ? Math.max(...rest.map((o, i) => (ids.has(o.id) ? i + 1 : 0))) : Math.min(at, rest.length);
    rest.splice(pos, 0, ...out);
    return pruneGroups({ ...d, objects: rest, groupParents: withParent(d.groupParents, group, around) });
  });
  s.select(out.map((o) => o.id));
  const satins = out.filter((o) => o.stitch.type === "satin").length;
  const runs = out.length - satins;
  s.toast(t("filum.messaggi.auto_routed", { satins: tn("filum.messaggi.n_satins", satins) }) + (runs ? tn("filum.messaggi.and_n_underpaths", runs) : "") + (opts.trim ? t("filum.messaggi.trims_between_parts") : ""));
  return null;
}
