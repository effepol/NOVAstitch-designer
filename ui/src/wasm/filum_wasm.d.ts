/* tslint:disable */
/* eslint-disable */

export class StitchEngine {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Apply a thread list (one entry per colour block) to the design's
     * colours: JSON `{ document, report }`.
     */
    applyThreadList(doc_json: string, entries_json: string): string;
    /**
     * The density of the design on its fabric (`density::density_field`):
     * `{ layers, holes, added: Float32Array, class: Uint8Array, meta: string(JSON) }`
     * where meta = `{ x0, y0, cell, cols, rows, limits, stats, hotspots }`.
     */
    densityField(doc_json: string, opts_json: string): any;
    /**
     * Element info of the objects `ids` (all when empty): JSON `ElementInfo`.
     */
    elementInfo(doc_json: string, ids_json: string): string;
    /**
     * The plan as it goes into a file (repeats, frame out on stops), in the
     * same shape as `plan` — for pictures of the export (PNG, print).
     */
    exportPlan(doc_json: string, opts_json: string): any;
    /**
     * Export to a machine format ("dst", "pes", "jef", "exp", "vp3", ...), or "svg"/"json".
     */
    export(doc_json: string, format: string, opts_json: string): Uint8Array;
    /**
     * What the machine will show for each colour block (JSON `MachineColorInfo[]`).
     */
    machineColors(doc_json: string, format: string, opts_json: string): string;
    constructor();
    /**
     * Optimise stitch order. Returns JSON `OptimizeReport`.
     */
    optimize(doc_json: string): string;
    /**
     * Generate the stitch plan. Returns
     * `{ coords: Float32Array(x,y,...), flags: Uint8Array, objects: Uint32Array, meta: string(JSON) }`
     * where meta = `{ threads, stats, bounds }`.
     */
    plan(doc_json: string): any;
    /**
     * NOVAstitch (module 0, contract rev 1908–1911, for r's tour): the engine's centre of a
     * satin column and the place of its cover rows along it, JSON `{ points, s, total, ring,
     * rows }`; `null` when the object is no single satin column.
     */
    satinCentre(doc_json: string, id: string): string;
    /**
     * Shapes rebuilt from the stitches of the objects `ids` (Ink/Stitch
     * outline): JSON `[{ id, paths: SubPath[] }]`.
     */
    stitchOutline(doc_json: string, ids_json: string, params_json: string): string;
}

/**
 * Shape booleans: unite, minusFront, intersect or exclude the given objects (in
 * stacking order). Closed sub-paths as JSON.
 */
export function booleanShapes(doc_json: string, ids_json: string, op: string): string;

/**
 * Shape conversions (Path menu, `filum_core::convert`): `op` is one of
 * fillToSatin, centreLines, satinCentreLine, breakApart, knockdown; `args`
 * is a JSON object (geometry in mm), `doc_json` is only read by knockdown.
 */
export function convertShapes(op: string, doc_json: string, args_json: string): string;

/**
 * Auto-digitize a raster image (PNG/JPEG/WebP/...). `opts_json` = DigitizeOptions.
 */
export function digitize(bytes: Uint8Array | number[], opts_json: string): string;

/**
 * Quantised colour preview: `{ width, height, rgba: Uint8ClampedArray, regionWidth, regionHeight, regions: Uint32Array, regionLabel / regionReason: Uint8Array, meta: string(JSON{colors,widthMm,heightMm,sourceWidth,sourceHeight}) }`.
 */
export function digitizePreview(bytes: Uint8Array | number[], opts_json: string): any;

/**
 * Export an Ink/Stitch-compatible SVG.
 */
export function exportSvg(doc_json: string): string;

/**
 * List supported formats as JSON.
 */
export function formats(): string;

/**
 * Import a machine embroidery file. Returns a document JSON (objects use manual stitches).
 */
export function importEmbroidery(bytes: Uint8Array | number[], filename: string): string;

/**
 * Import an SVG (plain or Ink/Stitch-annotated). Returns JSON `{document, warnings}`.
 */
export function importSvg(text: string): string;

/**
 * The bundled Ink/Stitch meander tiles as JSON (`{ tiles: [{ id, name, shift0, shift1, lines }] }`).
 */
export function meanderTiles(): string;

/**
 * Outline (union grown by `offset` mm, negative shrinks) of the given objects:
 * closed sub-paths as JSON (outlines & offsets, appliqué backing).
 */
export function outlineShapes(doc_json: string, ids_json: string, offset: number, bridge: number, outer_only: boolean, min_area: number): string;

/**
 * Parse a GIMP/Ink/Stitch .gpl thread palette. Returns JSON `Palette`.
 */
export function parsePalette(text: string): string;

/**
 * Read a thread list (Ink/Stitch or other TXT, COL, EDR, INF): JSON `ThreadList`.
 */
export function readThreadList(bytes: Uint8Array | number[], filename: string): string;

/**
 * Shape Builder: merge the given regions into one shape, delete them, or
 * divide everything into its regions. JSON: { merged: SubPath[] | null,
 * updates: [{ id, paths }], parts: [{ owner, paths }] } — updated objects
 * with empty paths are gone.
 */
export function shapeBuild(doc_json: string, ids_json: string, faces_json: string, mode: string): string;

/**
 * Shape Builder: the regions of the overlap arrangement of the given objects
 * (stacking order) — every connected area covered by one set of them.
 * JSON: [{ rings: [[[x, y], …], …], owners: [id, …] }].
 */
export function shapeRegions(doc_json: string, ids_json: string): string;

export function version(): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_stitchengine_free: (a: number, b: number) => void;
    readonly booleanShapes: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly convertShapes: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly digitize: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly digitizePreview: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly exportSvg: (a: number, b: number) => [number, number, number, number];
    readonly formats: () => [number, number];
    readonly importEmbroidery: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly importSvg: (a: number, b: number) => [number, number, number, number];
    readonly meanderTiles: () => [number, number];
    readonly outlineShapes: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number, number, number];
    readonly parsePalette: (a: number, b: number) => [number, number];
    readonly readThreadList: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly shapeBuild: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number, number, number];
    readonly shapeRegions: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly stitchengine_applyThreadList: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly stitchengine_densityField: (a: number, b: number, c: number, d: number, e: number) => [number, number, number];
    readonly stitchengine_elementInfo: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly stitchengine_export: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number, number];
    readonly stitchengine_exportPlan: (a: number, b: number, c: number, d: number, e: number) => [number, number, number];
    readonly stitchengine_machineColors: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number, number, number];
    readonly stitchengine_new: () => number;
    readonly stitchengine_optimize: (a: number, b: number, c: number) => [number, number, number, number];
    readonly stitchengine_plan: (a: number, b: number, c: number) => [number, number, number];
    readonly stitchengine_satinCentre: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly stitchengine_stitchOutline: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number, number, number];
    readonly version: () => [number, number];
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
