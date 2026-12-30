// Every command of the application, once: the menu bar shows them as menus
// with submenus, the command palette (Ctrl+K) searches the same list. Each
// command has one home, chosen by what it acts on:
//
//   File     the document and files (open, import, digitize a picture, save, export)
//   Edit     undo, the clipboard, selection, preferences
//   Object   arranging objects (align, mirror, repeat, group, combine)
//   Path     the geometry of shapes (effects, nodes, conversions, routing)
//   Stitch   how shapes are sewn (appliqué, gradients, cross stitch, design-wide sewing options)
//   Threads  colours and palettes
//   View     what the canvas shows, panels, theme
//   Tools    the drawing and editing tools
//   Help

import { guideMenu, snapMenu } from "../nova/satin-tools/guideUi"; // NOVAstitch (module m, rev 2336)
import { AlignCenterHorizontal, ArrowDownUp, Clipboard, SquareSplitHorizontal, ArrowRightLeft, Blend, ClipboardPaste, Combine, Copy, CopyPlus, Eye, EyeOff, FileCode, FileDown, FilePlus, FlipHorizontal2, FlipVertical2, Flower2, FolderOpen, Grid2x2Check, Group, ImagePlus, Import, Link2, Lock, LockOpen, Printer, Redo2, RotateCw, Ruler, Scissors, Settings, Spline, Trash2, Undo2, Ungroup, Unlink, Wand2, ZoomIn, ZoomOut, type LucideIcon } from "lucide-react";
import { Applique, Basting, Rebuild, StitchAngle, DensityMap, GradientTool, Hoop, Knockdown, PatchBorder, SewOrder, Spool, StitchCross } from "../icons/stitch";
import { TOOL_ICONS } from "../icons/toolIcons";
import { unlinkClone } from "../lib/clones";
import { centerInHoop, cloneSelection, exportDesign, fit, importFile, newDocument, openDocument, optimizeOrder, selectAll } from "../lib/actions";
import {
  align,
  copyProperties,
  copySelection,
  distribute,
  groupSelection,
  hasClipboard,
  hasCopiedProperties,
  hideSelection,
  lockSelection,
  makeApplique,
  mirrorSelection,
  orderSelection,
  pasteClipboard,
  pasteProperties,
  combineShapes,
  rotateSelection,
  selectSimilar,
  showAll,
  ungroupSelection,
  unlockAll,
} from "../lib/arrange";
import { applies } from "../lib/convertActions";
import { exportTarget, PICTURE_SETTINGS } from "../lib/exportFiles";
import { defaultDesignOptions } from "../lib/geometry";
import { openFile } from "../lib/platform";
import { addReference } from "../lib/references";
import { builderTargets, divideSelection } from "../lib/shapeBuilder";
import { cleanupDocument } from "../lib/shapeCheck";
import { DEFAULT_LAYOUT } from "../lib/layout";
import { showDesign, showIssues, togglePanels } from "../lib/panelActions";
import { reversePath, sharpen } from "../lib/shapeOps";
import { chartLabel, exportPalette, fitThreads, importPalette, matchAll, mergeSimilarColours, mergeTolerance, removeUnused, revertFit, sortBySewOrder, STITCH_COLORS } from "../lib/threads";
import { useStore } from "../store";
import type { Tool, ViewMode } from "../types";
import { CONVERSIONS, openConvert } from "./ConvertTools";
import { openKnockdown } from "./KnockdownDialog";
import { EFFECTS, lineAsFillGuide, openEffect, pathCommand } from "./ShapeEffects";
import { chooseThreadList } from "./ThreadListDialog";
import { lastChart } from "./ThreadPicker";
import { compoundSelection, joinSelection, releaseSelection } from "../lib/pathActions";
import { averageSelectedNodes } from "../lib/nodeActions";
import { drawingTools, isReplaced, menuItems, shapeBooleanLook, type DrawingToolEntry } from "../nova/core/registry";
import { printSheet } from "../nova/core/print";
import { showLetteringSection } from "../nova/core/letteringMenu";
import { selectedTextGroup, textOnPath } from "../lib/textOps";
import { getCommand, runCommand } from "../nova/core/commands";
import { SHORTCUTS_PDF_COMMAND } from "../nova/core/shortcuts";
import { t as coreT } from "../nova/core/i18n";
import { openManual, openWiki } from "../nova/core/manual";
import { exampleName, examples, noExamples, openExample } from "../nova/core/examples";
import { openCatalogue } from "../nova/variety-window/catalogue";
import { saveKey } from "../nova/core/saveKey";
import { deoptimizeFor } from "../nova/core/optimizeButton";
import { inEnglish, t, tn } from "../nova/i18n/filum";

/** The name of a menu on screen: Filum's own menus are translated, a module's new menu shows its own name. */
export const menuName = (name: string) => {
  const key = `filum.menu.top.${name}`;
  const text = t(key);
  return text === key ? name : text;
};

/** NOVAstitch (rule i.3): the module that added a menu, for menus Filum does not have. */
const addedMenus = new Map<string, string>();
export const menuOwner = (name: string): string | undefined => addedMenus.get(name);

/** Filum's menus with the registered items: each menu's own after a separator, new menus before Help. */
function withRegisteredItems(menus: Record<string, MenuItem[]>): Record<string, MenuItem[]> {
  const items = menuItems();
  addedMenus.clear();
  if (!items.length) return menus;
  const out: Record<string, MenuItem[]> = {};
  const added = (name: string): MenuItem[] =>
    items
      .filter((i) => i.menu === name)
      .map((i) => ({ label: t(i.label), kbd: i.kbd, hint: i.hint ? t(i.hint) : undefined, run: i.run, checked: i.checked?.(), disabled: i.disabled?.(), nova: i.module, novaAnchor: i.anchor }));
  const fresh = [...new Set(items.map((i) => i.menu))].filter((m) => !(m in menus));
  for (const m of fresh) addedMenus.set(m, items.find((i) => i.menu === m)!.module);
  for (const [name, list] of Object.entries(menus)) {
    if (name === "Help") for (const m of fresh) out[m] = added(m);
    const more = added(name);
    out[name] = more.length ? [...list, "-", ...more] : list;
  }
  if (!("Help" in menus)) for (const m of fresh) out[m] = added(m);
  return out;
}

export type MenuItem =
  | {
      label: string;
      kbd?: string;
      run?: () => void;
      checked?: boolean;
      disabled?: boolean;
      /** What it does (tooltip, palette). */
      hint?: string;
      /** Shown in the menus and the command palette. */
      icon?: LucideIcon;
      /** A submenu. */
      sub?: MenuItem[];
      /** NOVAstitch (rule i.3): the module that registered it (data-nova on the item). */
      nova?: string;
      /** NOVAstitch: its lesson anchor (data-nova-anchor on the item). */
      novaAnchor?: string;
    }
  | "-";

export type MenuEntry = Exclude<MenuItem, "-">;


/** Zoom around the middle of the canvas. */
export function zoomBy(f: number) {
  const s = useStore.getState();
  const el = document.querySelector(".canvas-wrap")?.getBoundingClientRect();
  if (!el) return;
  const mx = el.width / 2;
  const my = el.height / 2;
  const scale = Math.max(0.3, Math.min(400, s.view.scale * f));
  const k = scale / s.view.scale;
  s.setView({ scale, ox: mx - (mx - s.view.ox) * k, oy: my - (my - s.view.oy) * k });
}

/** «Add reference picture…»: choose a picture, then it is a reference picture. NOVAstitch (module 0, contract rev
 *  2153/2208): also the bar's picture button and the welcome page's card (the auto-digitizer is out). */
export async function addReferencePicture() {
  const f = await openFile([{ name: t("filum.menu.pictures"), extensions: ["png", "jpg", "jpeg", "webp", "bmp", "gif"] }]);
  if (f) await addReference(f.name, f.bytes);
}

export const mod = navigator.platform.toLowerCase().includes("mac") ? "⌘" : "Ctrl+";

/** Put text on the system clipboard (best effort: menus can't use the copy event). */
const clipboardWrite = (text: string | null) => {
  if (text) navigator.clipboard?.writeText(text).catch(() => {});
};


/** The application's menus, for the current state. */
/** NOVAstitch (module 0, rev 2315): the menu's Optimise, named as the bar's button, and like it «De-optimise» (with module r's
 *  run) on an optimised design (optimizeButton.ts). */
export function optimiseItem(doc: Parameters<typeof deoptimizeFor>[0]): MenuEntry {
  const de = deoptimizeFor(doc);
  if (de) return { label: coreT("core.deoptimize.button"), icon: SewOrder, run: () => void de.run().catch((e) => console.error("nova: De-optimise failed", e)), nova: "core" };
  return { label: t("filum.barre.optimise").trim(), icon: SewOrder, run: optimizeOrder };
}

export function buildMenus(): Record<string, MenuItem[]> {
  const s = useStore.getState();
  const hasSel = s.selection.length > 0;
  const many = s.selection.length > 1;
  const selected = s.doc.objects.filter((o) => s.selection.includes(o.id));
  const selObj = selected[0];
  const oneFill = s.selection.length === 1 && selObj?.stitch.type === "fill";
  const opts = s.doc.options ?? defaultDesignOptions();
  const setOpts = (p: Partial<typeof opts>) => s.commit((d) => ({ ...d, options: { ...(d.options ?? defaultDesignOptions()), ...p } }));
  const toolOf = new WeakMap<object, Tool>();
  const tool = (t: Tool, label: string, kbd: string, hint?: string): MenuItem => {
    const item: MenuEntry = { label, kbd, hint, icon: TOOL_ICONS[t], run: () => s.setTool(t), checked: s.tool === t };
    toolOf.set(item, t);
    return item;
  };
  /** The modules' drawing tools (registerDrawingTool) in the Tools menu: after the Filum tool they follow, the others at the end. */
  const withModuleTools = (items: MenuItem[]): MenuItem[] => {
    // NOVAstitch (module m, rev 2332): a short name in the menu when the tool has one, its description as the tooltip
    const own = (d: DrawingToolEntry): MenuItem => ({ label: t(d.name ?? d.label), hint: d.name ? t(d.label) : undefined, kbd: d.key?.toUpperCase(), icon: d.icon as MenuEntry["icon"], run: () => s.setTool(d.id as Tool), checked: s.tool === d.id, nova: d.module });
    const tools = drawingTools();
    const out: MenuItem[] = [];
    const inMenu = new Set(items.map((it) => (typeof it === "string" ? undefined : toolOf.get(it))).filter(Boolean));
    for (const it of items) {
      const id = typeof it === "string" ? undefined : toolOf.get(it);
      // NOVAstitch (05/12): a module's tool that replaced this Filum tool takes its item
      const instead = id ? tools.find((d) => d.replaces === id) : undefined;
      // NOVAstitch (module m, rev 2332): with `after` too it goes where `after` says (registry), not also in this place;
      // in this place when the menu has no `after` tool (0's note on #478)
      if (!instead) out.push(it);
      else if (!instead.after || !inMenu.has(instead.after)) out.push(own(instead));
      if (id) out.push(...tools.filter((d) => d.after === id).map(own));
    }
    const end = tools.filter((d) => !d.after && !d.replaces);
    return end.length ? [...out, "-", ...end.map(own)] : out;
  };
  const mode = (m: ViewMode, label: string, kbd: string): MenuItem => ({ label, kbd, run: () => s.setViewMode(m), checked: s.viewMode === m });
  const toggle = (label: string, on: boolean, flip: () => void, kbd?: string, hint?: string): MenuItem => ({ label, kbd, hint, run: flip, checked: on });
  const gradient = (m: "blend" | "density", toast: string) => () => {
    s.setToolOptions("gradient", { mode: m });
    s.setTool("gradient");
    s.toast(toast);
  };

  // NOVAstitch: the items modules registered (nova/core/registry) go in after Filum's own
  return withRegisteredItems({
    File: [
      { label: t("filum.menu.new_design"), icon: FilePlus, kbd: `${mod}N`, run: newDocument },
      { label: t("filum.menu.open"), icon: FolderOpen, kbd: `${mod}O`, run: openDocument },
      // NOVAstitch (module 0, B302, rev 3067): the installer's examples (nova/core/examples.ts)
      {
        label: coreT("core.examples.menu"),
        nova: "core",
        ...(examples().length ? { sub: examples().map((e): MenuItem => ({ label: exampleName(e), run: () => void openExample(e), nova: "core" })) } : { run: () => void noExamples() }),
      },
      // NOVAstitch (module 0, contract rev 2051): no «Load sample design» (the Mountain badge demo is gone)
      "-",
      { label: t("filum.menu.import_artwork_or_embroidery"), icon: Import, kbd: `${mod}I`, run: importFile, hint: t("filum.menu.svg_artwork_machine_files_dst") },
      // NOVAstitch (module 0, contract rev 2153/2208): no auto-digitizer («Digitize a picture», «Cross stitch from a
      // picture»): a picture is a reference picture to trace over
      { label: t("filum.menu.add_reference_picture"), icon: ImagePlus, run: () => void addReferencePicture(), hint: t("filum.menu.a_picture_to_trace_over") },
      "-",
      { label: t("filum.menu.save"), kbd: `${mod}S`, run: () => void saveKey() },
      { label: t("filum.menu.save_as"), kbd: `${mod}⇧S`, run: () => void saveKey(true) },
      "-",
      { label: t("filum.menu.export_embroidery"), icon: FileDown, kbd: `${mod}E`, run: () => s.setDialog("export") },
      { label: t("filum.menu.export_ink_stitch_svg"), icon: FileCode, run: () => exportDesign("svg") },
      { label: t("filum.menu.print_pdf"), icon: Printer, kbd: `${mod}P`, run: () => printSheet(() => s.setDialog("production")) },
    ],
    Edit: [
      { label: t("filum.menu.undo"), icon: Undo2, kbd: `${mod}Z`, run: s.undo, disabled: !s.past.length },
      { label: t("filum.menu.redo"), icon: Redo2, kbd: `${mod}⇧Z`, run: s.redo, disabled: !s.future.length },
      "-",
      { label: t("filum.menu.cut"), icon: Scissors, kbd: `${mod}X`, run: () => clipboardWrite(copySelection(true)), disabled: !hasSel },
      { label: t("filum.menu.copy"), icon: Copy, kbd: `${mod}C`, run: () => clipboardWrite(copySelection()), disabled: !hasSel },
      { label: t("filum.menu.paste"), icon: ClipboardPaste, kbd: `${mod}V`, run: () => pasteClipboard(), disabled: !hasClipboard() },
      { label: t("filum.menu.paste_in_place"), icon: Clipboard, run: () => pasteClipboard(true), disabled: !hasClipboard() },
      "-",
      { label: t("filum.menu.duplicate"), icon: CopyPlus, kbd: `${mod}D`, run: s.duplicateSelection, disabled: !hasSel },
      { label: t("filum.menu.clone_linked_copy"), icon: Link2, kbd: "Alt+D", run: cloneSelection, disabled: !hasSel },
      {
        label: t("filum.menu.unlink_clone"),
        icon: Unlink,
        run: () => s.commit((d) => ({ ...d, objects: d.objects.map((o) => (s.selection.includes(o.id) && o.clone ? unlinkClone(o) : o)) })),
        disabled: !selected.some((o) => o.clone),
      },
      { label: t("filum.menu.delete"), icon: Trash2, kbd: t("filum.menu.key_del"), run: s.deleteSelection, disabled: !hasSel },
      "-",
      { label: t("filum.menu.select_all"), kbd: `${mod}A`, run: selectAll },
      {
        label: t("filum.menu.select_same"),
        disabled: !hasSel,
        sub: [
          { label: t("filum.menu.colour"), run: () => selectSimilar("color"), disabled: !hasSel },
          { label: t("filum.menu.stitch_type"), run: () => selectSimilar("type"), disabled: !hasSel },
        ],
      },
      {
        label: t("filum.menu.stitch_properties"),
        disabled: !hasSel,
        sub: [
          { label: t("filum.menu.copy"), kbd: `${mod}⇧C`, run: copyProperties, disabled: !hasSel },
          { label: t("filum.menu.paste"), kbd: `${mod}⇧V`, run: () => pasteProperties(false), disabled: !hasSel || !hasCopiedProperties() },
          { label: t("filum.menu.paste_with_colour"), run: () => pasteProperties(true), disabled: !hasSel || !hasCopiedProperties() },
        ],
      },
      "-",
      { label: t("filum.menu.preferences"), icon: Settings, kbd: `${mod},`, run: () => s.openSettings() },
    ],
    Object: [
      {
        label: t("filum.menu.align"),
        icon: AlignCenterHorizontal,
        disabled: !hasSel,
        sub: [
          { label: many ? t("filum.menu.left") : t("filum.menu.left_in_hoop"), run: () => align("left"), disabled: !hasSel },
          { label: t("filum.menu.centre_horizontally"), run: () => align("hcenter"), disabled: !hasSel },
          { label: many ? t("filum.menu.right") : t("filum.menu.right_in_hoop"), run: () => align("right"), disabled: !hasSel },
          "-",
          { label: many ? t("filum.menu.top") : t("filum.menu.top_in_hoop"), run: () => align("top"), disabled: !hasSel },
          { label: t("filum.menu.centre_vertically"), run: () => align("vcenter"), disabled: !hasSel },
          { label: many ? t("filum.menu.bottom") : t("filum.menu.bottom_in_hoop"), run: () => align("bottom"), disabled: !hasSel },
          "-",
          { label: t("filum.menu.distribute_horizontally"), run: () => distribute("h"), disabled: s.selection.length < 3 },
          { label: t("filum.menu.distribute_vertically"), run: () => distribute("v"), disabled: s.selection.length < 3 },
        ],
      },
      { label: t("filum.menu.centre_in_hoop"), icon: Hoop, run: centerInHoop, hint: t("filum.menu.the_selection_or_the_whole") },
      {
        label: t("filum.menu.stitch_order"),
        icon: ArrowDownUp,
        disabled: !hasSel,
        sub: [
          { label: t("filum.menu.sew_last_to_front"), kbd: `${mod}⇧]`, run: () => orderSelection("front"), disabled: !hasSel },
          { label: t("filum.menu.sew_later"), kbd: `${mod}]`, run: () => orderSelection("forward"), disabled: !hasSel },
          { label: t("filum.menu.sew_earlier"), kbd: `${mod}[`, run: () => orderSelection("backward"), disabled: !hasSel },
          { label: t("filum.menu.sew_first_to_back"), kbd: `${mod}⇧[`, run: () => orderSelection("back"), disabled: !hasSel },
        ],
      },
      "-",
      {
        label: t("filum.menu.rotate"),
        icon: RotateCw,
        disabled: !hasSel,
        sub: [
          { label: t("filum.menu.n90_clockwise"), run: () => rotateSelection(90), disabled: !hasSel },
          { label: t("filum.menu.n90_counter_clockwise"), run: () => rotateSelection(-90), disabled: !hasSel },
          { label: "180°", run: () => rotateSelection(180), disabled: !hasSel },
        ],
      },
      { label: t("filum.menu.mirror_horizontally"), icon: FlipHorizontal2, run: () => mirrorSelection("h"), disabled: !hasSel },
      { label: t("filum.menu.mirror_vertically"), icon: FlipVertical2, run: () => mirrorSelection("v"), disabled: !hasSel },
      { label: t("filum.menu.repeat_wreath_kaleidoscope_mirror_merge"), icon: Flower2, run: () => s.setDialog("repeat"), disabled: !hasSel },
      "-",
      { label: t("filum.menu.group"), icon: Group, kbd: `${mod}G`, run: groupSelection, disabled: !many },
      { label: t("filum.menu.ungroup"), icon: Ungroup, kbd: `${mod}⇧G`, run: ungroupSelection, disabled: !hasSel },
      "-",
      { label: t("filum.menu.hide"), icon: EyeOff, kbd: `${mod}3`, run: hideSelection, disabled: !hasSel, hint: t("filum.menu.hidden_objects_are_not_sewn") },
      { label: t("filum.menu.show_all"), icon: Eye, kbd: `${mod}Alt+3`, run: showAll, disabled: !s.doc.objects.some((o) => !o.visible) },
      { label: t("filum.menu.lock"), icon: Lock, kbd: `${mod}2`, run: lockSelection, disabled: !hasSel, hint: t("filum.menu.locked_objects_can_t_be") },
      { label: t("filum.menu.unlock_all"), icon: LockOpen, kbd: `${mod}Alt+2`, run: unlockAll, disabled: !s.doc.objects.some((o) => o.locked) },
      "-",
      {
        label: t("filum.menu.combine_shapes"),
        icon: Combine,
        sub: [
          // NOVAstitch (module m, rev 2332): module m's operations, with the selection bar's names and rule (off: why)
          ...(["unite", "minusFront", "intersect", "exclude"] as const).map((op) => {
            const look = shapeBooleanLook(op);
            const filum = { unite: () => t("filum.menu.unite"), minusFront: () => t("filum.menu.minus_front"), intersect: () => t("filum.menu.intersect"), exclude: () => t("filum.menu.exclude") }[op];
            return { label: look?.label ?? filum(), run: () => void combineShapes(op), disabled: !look || look.off !== null, hint: look?.off ?? undefined };
          }),
          "-",
          // NOVAstitch (03/12): the same rule as the Shape Builder bar (two or more selected closed fills)
          { label: t("filum.menu.divide_into_regions"), icon: SquareSplitHorizontal, run: () => void divideSelection(), disabled: builderTargets().length < 2 },
          tool("builder", t("filum.menu.shape_builder"), "B", t("filum.menu.merge_or_delete_the_overlap")),
        ],
      },
    ],
    Path: [
      { label: t("filum.menu.effects"), icon: Wand2, disabled: !hasSel, sub: EFFECTS.map((e): MenuItem => ({ label: `${e.label}…`, hint: e.title, run: () => openEffect(e.id), disabled: !hasSel })) },
      { label: t("filum.menu.outlines_offsets"), icon: PatchBorder, run: () => s.setDialog("outline"), disabled: !hasSel },
      { label: t("filum.menu.join"), kbd: `${mod}J`, run: joinSelection, disabled: !hasSel, hint: t("filum.menu.close_an_open_path_or") },
      {
        label: t("filum.menu.compound_path"),
        disabled: !hasSel,
        sub: [
          { label: t("filum.menu.make"), kbd: `${mod}8`, run: compoundSelection, disabled: !many, hint: t("filum.menu.the_paths_of_the_selected") },
          { label: t("filum.menu.release"), kbd: `${mod}Alt+⇧8`, run: releaseSelection, disabled: !hasSel, hint: t("filum.menu.every_path_of_an_object") },
        ],
      },
      {
        label: t("filum.menu.nodes"),
        icon: Spline,
        disabled: !hasSel,
        sub: [
          { label: t("filum.menu.make_all_corners_sharp"), run: () => pathCommand(sharpen, t("filum.menu.corners_sharpened")), disabled: !hasSel },
          { label: t("filum.menu.average_points"), kbd: `${mod}Alt+J`, run: averageSelectedNodes, disabled: s.tool !== "node" || s.nodeSel.length < 2, hint: t("filum.menu.move_the_selected_points_onto") },
          { label: t("filum.menu.reverse_path_direction"), run: () => pathCommand(reversePath, t("filum.menu.reversed")), disabled: !hasSel },
        ],
      },
      "-",
      {
        label: t("filum.menu.convert"),
        icon: ArrowRightLeft,
        sub: [
          ...CONVERSIONS.map((c): MenuItem => ({ label: c.menu, hint: c.title, run: () => openConvert(c.id), disabled: !applies(c.id, selected) })),
          "-",
          { label: t("filum.menu.rebuild_shapes_from_stitches"), icon: Rebuild, run: () => s.setDialog("rebuild"), disabled: !hasSel },
        ],
      },
      // NOVAstitch (module m, rev 2332): no «Cutwork segmentation» (the cutworkNeedle field and the engine stay)
      { label: t("filum.menu.use_line_as_fill_guide"), icon: StitchAngle, run: lineAsFillGuide, disabled: s.selection.length !== 2, hint: t("filum.menu.select_a_fill_and_a") },
    ],
    Stitch: [
      { label: t("filum.menu.make_applique"), icon: Applique, run: makeApplique, disabled: !hasSel },
      { label: t("filum.menu.knockdown"), icon: Knockdown, run: () => openKnockdown(), hint: t("filum.menu.a_net_that_flattens_pile") },
      { label: t("filum.menu.cross_stitch_shapes"), icon: StitchCross, run: () => s.setDialog("crossstitch"), disabled: !selected.some((o) => o.stitch.type === "fill") },
      {
        label: t("filum.menu.gradient"),
        icon: GradientTool,
        disabled: !oneFill,
        sub: [
          { label: t("filum.menu.colour_blending"), icon: Blend, run: gradient("blend", t("filum.menu.drag_across_the_shape_this")), disabled: !oneFill },
          { label: t("filum.menu.density_gradient"), icon: DensityMap, run: gradient("density", t("filum.menu.drag_across_the_shape_dense")), disabled: !oneFill },
        ],
      },
      // NOVAstitch (05/12): gone when a module's tool replaced Stitch direction (it is in the Tools menu)
      ...(isReplaced("guides") ? [] : [tool("guides", t("filum.menu.stitch_direction"), "D", t("filum.menu.draw_guide_lines_the_rows"))]),
      { label: t("filum.menu.test_swatches"), icon: Grid2x2Check, run: () => s.setDialog("swatches"), disabled: !hasSel },
      { label: t("filum.menu.calibrate_fabric"), icon: Ruler, run: () => s.setDialog("calibrate"), hint: t("filum.menu.sew_a_swatch_measure_it") },
      "-",
      {
        label: t("filum.menu.basting"),
        icon: Basting,
        sub: [
          { label: t("filum.menu.none"), run: () => setOpts({ basting: "none" }), checked: opts.basting === "none" },
          { label: t("filum.menu.box_around_the_design"), run: () => setOpts({ basting: "box" }), checked: opts.basting === "box" },
          { label: t("filum.menu.following_the_design"), run: () => setOpts({ basting: "contour" }), checked: opts.basting === "contour" },
        ],
      },
      // NOVAstitch (module 0, rev 2315): one way into Optimise: the bar's name, no hint; «De-optimise» on an optimised design, as the bar
      optimiseItem(s.doc),
      "-",
      // NOVAstitch (module 0, contract rev 2050): «Remove hidden stitching» and «Show hidden stitching» are gone, every design is sewn whole
      {
        label: t("filum.menu.clean_up_tiny_objects"),
        run: () => {
          const n = cleanupDocument(s.commit, s.doc);
          s.toast(n ? tn("filum.menu.removed_tiny_objects", n) : t("filum.menu.nothing_to_clean_up"));
        },
      },
      { label: t("filum.menu.troubleshoot"), run: () => showIssues(), hint: t("filum.menu.the_issues_panel") },
    ],
    Threads: [
      { label: t("filum.menu.thread_colours"), icon: Spool, run: () => s.setDialog("threads") },
      "-",
      {
        label: t("filum.menu.fit_design_to_my_threads"),
        run: async () => {
          const r = await fitThreads({ kind: "mine" });
          if (!r) return s.toast(t("filum.menu.my_threads_is_empty_add"));
          s.toast(`${t("filum.menu.fitted_threads", { n: r.fitted })}${r.shared ? t("filum.menu.fitted_sharing_a_spool", { n: r.shared }) : ""}${r.far.length ? t("filum.menu.fitted_without_a_close_spool", { n: r.far.length }) : ""}`, r.far.length ? "info" : "success");
        },
      },
      {
        label: t("filum.menu.revert_fitted_colours"),
        run: () => {
          const n = revertFit();
          s.toast(n ? tn("filum.menu.threads_back_to_original", n) : t("filum.menu.no_fitted_threads"));
        },
        disabled: !Object.keys(s.doc.threadSources ?? {}).length,
      },
      { label: t("filum.menu.match_all_to_chart", { chart: chartLabel(lastChart()) }), run: async () => s.toast(t("filum.menu.matched_threads_to_chart", { n: await matchAll(lastChart()), chart: chartLabel(lastChart()) }), "success") },
      "-",
      { label: t("filum.menu.merge_similar_colours", { tolerance: mergeTolerance() }), run: mergeSimilarColours, hint: t("filum.menu.threads_this_close_share_a") },
      {
        label: t("filum.menu.remove_unused_threads"),
        run: () => {
          const n = removeUnused();
          s.toast(n ? tn("filum.menu.removed_unused_threads", n) : t("filum.menu.every_thread_is_in_use"));
        },
      },
      { label: t("filum.menu.sort_threads_by_sew_order"), run: sortBySewOrder },
      "-",
      {
        label: t("filum.menu.palette"),
        sub: [
          { label: t("filum.menu.import_gpl"), run: async () => s.toast(t("filum.menu.added_threads", { n: await importPalette() })) },
          { label: t("filum.menu.export_gpl"), run: () => exportPalette() },
        ],
      },
      {
        label: t("filum.menu.thread_list"),
        sub: [
          { label: t("filum.menu.apply_txt_col_edr_inf"), run: chooseThreadList },
          { label: t("filum.menu.export_txt"), run: () => exportTarget("threadlist", {}, PICTURE_SETTINGS, s.doc.name || "design"), disabled: !s.doc.objects.length },
        ],
      },
    ],
    View: [
      mode("vector", t("filum.menu.vector"), "1"),
      mode("stitch", t("filum.menu.stitches"), "2"),
      mode("realistic", t("filum.menu.realistic"), "3"),
      { label: t("filum.menu.finished_piece"), kbd: "4", run: () => s.set({ finished: !s.finished }), checked: s.finished, hint: t("filum.menu.the_jump_threads_you_snip") },
      "-",
      {
        label: t("filum.menu.show"),
        sub: [
          toggle(t("filum.menu.jump_stitches"), s.showJumps, () => s.set({ showJumps: !s.showJumps })),
          toggle(t("filum.menu.underlay"), s.showUnderlay, () => s.set({ showUnderlay: !s.showUnderlay })),
          toggle(t("filum.menu.grid"), s.showGrid, () => s.set({ showGrid: !s.showGrid })),
          {
            label: t("filum.menu.grid_spacing"),
            sub: [
              { label: t("filum.menu.automatic_5_10_mm"), run: () => s.set({ gridStep: 0, showGrid: true }), checked: !s.gridStep },
              ...[1, 2, 2.5, 5, 10].map((g): MenuItem => ({ label: `${g} mm`, run: () => s.set({ gridStep: g, showGrid: true }), checked: s.gridStep === g })),
              ...(s.gridStep && ![1, 2, 2.5, 5, 10].includes(s.gridStep) ? [{ label: t("filum.menu.gridstep_mm_cross_stitch_cells", { gridStep: s.gridStep }), checked: true, run: () => {} } as MenuItem] : []),
            ],
          },
          toggle(t("filum.menu.density_map"), s.showDensity, () => s.set({ showDensity: !s.showDensity }), "⇧D"),
        ],
      },
      {
        label: t("filum.menu.stitch_colours"),
        sub: [
          ...STITCH_COLORS.map((c): MenuItem => ({ label: c.label, hint: c.title, run: () => s.set({ stitchColors: c.id }), checked: s.stitchColors === c.id })),
          "-",
          { label: t("filum.menu.only_the_active_colour"), run: () => s.set({ colorFocus: !s.colorFocus }), checked: s.colorFocus, disabled: !s.activeThread },
        ],
      },
      // NOVAstitch (module m, rev 2336): «Snap to» with its five switches, then the rulers' guides
      snapMenu(),
      ...guideMenu(),
      "-",
      { label: t("filum.menu.zoom_in"), icon: ZoomIn, kbd: "+", run: () => zoomBy(1.25) },
      { label: t("filum.menu.zoom_out"), icon: ZoomOut, kbd: "−", run: () => zoomBy(0.8) },
      "-",
      { label: t("filum.menu.fit_hoop"), kbd: "0", run: () => fit("hoop") },
      { label: t("filum.menu.fit_design"), kbd: "⇧0", run: () => fit("design") },
      { label: t("filum.menu.actual_size"), run: () => fit(1) },
      "-",
      {
        label: t("filum.menu.panels"),
        sub: [
          toggle(t("filum.menu.layers_panel"), s.layout.showOutline, () => s.setLayout({ showOutline: !s.layout.showOutline }), undefined, t("filum.menu.layers_and_issues")),
          toggle(t("filum.menu.properties_panel"), s.layout.showInspector, () => s.setLayout({ showInspector: !s.layout.showInspector }), undefined, t("filum.menu.the_selection_s_and_the")),
          { label: s.layout.showOutline || s.layout.showInspector ? t("filum.menu.hide_panels") : t("filum.menu.show_panels"), kbd: `${mod}\\`, run: togglePanels, hint: t("filum.menu.more_room_for_the_canvas") },
          "-",
          { label: t("filum.menu.issues"), run: () => showIssues(), checked: s.layout.showOutline && s.outlineTab === "issues" },
          { label: t("filum.menu.design_settings"), run: () => showDesign(), checked: s.layout.showInspector && s.inspectorTab === "design" },
          "-",
          { label: t("filum.menu.layers_on_the_left"), run: () => s.setLayout({ outlineSide: "left" }), checked: s.layout.outlineSide === "left", hint: t("filum.menu.layers_left_of_the_canvas") },
          { label: t("filum.menu.layers_above_properties"), run: () => s.setLayout({ outlineSide: "right" }), checked: s.layout.outlineSide === "right", hint: t("filum.menu.both_panels_on_the_right") },
          { label: t("filum.menu.reset_panel_layout"), run: () => s.setLayout({ ...DEFAULT_LAYOUT }) },
        ],
      },
      {
        label: t("filum.menu.theme"),
        sub: [
          { label: t("filum.menu.light"), run: () => s.setTheme("light"), checked: s.theme === "light" },
          { label: t("filum.menu.dark"), run: () => s.setTheme("dark"), checked: s.theme === "dark" },
        ],
      },
      toggle(t("filum.menu.shortcut_hints"), s.prefs.hints, () => s.setPrefs({ hints: !s.prefs.hints })),
    ],
    // NOVAstitch (04/12): the modules' drawing tools too, with their key, next to the Filum tool they follow (as in the rail)
    Tools: withModuleTools([
      tool("select", t("filum.menu.select"), "V"),
      tool("pan", t("filum.menu.pan"), "H"),
      tool("ruler", t("filum.menu.ruler"), "M"),
      tool("node", t("filum.menu.edit_nodes"), "A"),
      tool("cut", t("filum.menu.cutter"), "C"),
      "-",
      tool("pen", t("filum.menu.pen"), "P"),
      tool("curve", t("filum.menu.curvature"), "U"),
      tool("freehand", t("filum.menu.freehand"), "F"),
      tool("satin", t("filum.menu.satin_column"), "S"),
      tool("rect", t("filum.menu.rectangle"), "R"),
      tool("ellipse", t("filum.menu.ellipse"), "E"),
      tool("text", t("filum.menu.lettering"), "T"),
      // NOVAstitch (04/12): the lettering's tools after Lettering (they were only in the panel and the bar)
      {
        label: t("filum.barre.text_on_path"),
        run: () => void textOnPath().then((err) => err && useStore.getState().toast(err, "error")),
        disabled: !(selected.some((o) => o.text) && selected.some((o) => !o.text)),
        hint: t("filum.barre.lay_the_lettering_along_the"),
      },
      { label: t("filum.pannelli.batch_lettering"), run: () => showLetteringSection(t("filum.pannelli.batch_lettering")), disabled: !selectedTextGroup() },
      { label: t("filum.finestre.embroidery_fonts"), run: () => s.setDialog("fonts") },
      "-",
      tool("gradient", t("filum.menu.gradient"), "G"),
      tool("guides", t("filum.menu.stitch_direction"), "D"),
      tool("builder", t("filum.menu.shape_builder"), "B"),
    ]),
    Help: [
      { label: t("filum.menu.command_palette"), kbd: `${mod}K`, run: () => s.setDialog("palette"), hint: t("filum.menu.find_any_command_by_name") },
      { label: t("filum.menu.keyboard_shortcuts"), kbd: "?", run: () => s.setDialog("shortcuts") },
      // NOVAstitch (02/12): the shortcuts as a PDF (module l's command), when the module is there
      ...(getCommand(SHORTCUTS_PDF_COMMAND) ? [{ label: coreT("core.help.shortcuts_pdf"), run: () => runCommand(SHORTCUTS_PDF_COMMAND, {}), nova: "core" }] : []),
      { label: coreT("core.help.manual"), run: () => void openManual(), nova: "core" },
      { label: coreT("core.help.wiki"), run: () => void openWiki(), nova: "core" },
      // NOVAstitch (module q, data, Architect): the varieties' catalogue (rev 2490)
      { label: coreT("core.help.varieties"), run: () => void openCatalogue(), nova: "core" },
      "-",
      { label: t("filum.menu.optional_downloads"), run: () => s.openSettings("downloads"), hint: t("filum.menu.fonts_and_thread_charts_filum") },
      { label: t("filum.menu.licences"), run: () => s.setDialog("licenses") },
      { label: t("filum.menu.about_filum"), run: () => s.setDialog("about") },
    ],
  });
}

/** Every runnable command with its menu path (for the command palette). */
export function flattenMenus(menus: Record<string, MenuItem[]>): { path: string[]; item: MenuEntry }[] {
  const out: { path: string[]; item: MenuEntry }[] = [];
  const walk = (items: MenuItem[], path: string[]) => {
    for (const it of items) {
      if (it === "-") continue;
      if (it.sub) walk(it.sub, [...path, it.label]);
      else if (it.run) out.push({ path, item: it });
    }
  };
  for (const [name, items] of Object.entries(menus)) walk(items, [name]);
  return out;
}

/** The canvas's right-click menu: the commands for what was clicked, taken from the menus. */
export function contextMenu(onObject: boolean): MenuItem[] {
  const menus = buildMenus();
  const find = (menu: string, ...labels: string[]): MenuItem[] => {
    const out: MenuItem[] = [];
    for (const label of labels) {
      const it = menus[menu]?.find((x) => x !== "-" && inEnglish(x.label).includes(label));
      if (it) out.push(it);
    }
    return out;
  };
  if (!onObject)
    return [
      ...find("Edit", "Paste", "Paste in place"),
      "-",
      ...find("Edit", "Select all"),
      "-",
      ...find("Object", "Show all", "Unlock all"),
      "-",
      ...find("View", "Fit hoop", "Fit design"),
      "-",
      ...find("File", "Add reference picture…"),
    ];
  return [
    ...find("Edit", "Cut", "Copy", "Paste", "Duplicate", "Delete"),
    "-",
    ...find("Object", "Stitch order", "Align", "Rotate", "Mirror horizontally", "Mirror vertically"),
    "-",
    ...find("Object", "Group", "Ungroup", "Hide", "Lock"),
    "-",
    ...find("Edit", "Select same", "Stitch properties"),
    "-",
    ...find("Path", "Convert"),
  ];
}
