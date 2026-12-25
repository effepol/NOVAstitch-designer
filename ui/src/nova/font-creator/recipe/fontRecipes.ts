// Module q (B55, PR 5): the recipes of a whole font, for the saves to share. A letter gets: the recipe without defects;
// else, written as a recipe, the way the font sews it today (today.ts); else nothing, and it keeps the font's runs.
// Pure and always the same for the same font: what is kept from the time before (Kept) only spares the computing.

import type { FontProject } from "../model";
import { CHARS } from "../charset";
import { scaleLimits } from "../checks";
import { doneChars, placedGlyph, PX } from "../glyphs";
import type { StradaAEngine } from "../../optimizer/stradaAEngine";
import { BUILD_INFO } from "../../core/techReport";
import { APP } from "../../format/nova";
import { cutsThatHelp } from "./cut";
import { jcs } from "./fingerprint";
import { handEnds, piecesOf } from "./hand";
import { letterRecipes, type LetterRecipe } from "./recipes";
import { todaysRecipe } from "./today";
import type { FontLetter, RouteStep } from "./types";

/** The font as the recipes need it. */
export interface RecipeInput {
  letters: FontLetter[];
  /** "A V" → mm, above zero: closer. */
  kerning: Record<string, number>;
  minScale: number;
  maxScale: number;
  /** The program that computes them: another build may have another engine, and nothing kept from it is used. */
  build: string;
}

export interface FontRecipes {
  /** The letters' steps, by name. */
  steps: Record<string, RouteStep[]>;
  /** The letters that would sew without defects only with these pieces cut (cut.ts). */
  cuts: Record<string, string[]>;
}

/** What is kept for the next time, by letter: the key it was computed for and what was found. */
export type Kept = Record<string, { key: string; routes: [string, LetterRecipe | null][]; today?: RouteStep[] | null; cuts?: string[] }>;

/** Computed by other rules: never used again. Up by one when recipes.ts, today.ts, cut.ts, or what they ask
 *  (wholePieces, groupMeasure, the engine) give other answers. In the program the build says it already (`build`); this
 *  is for where there is none. */
const RULES = 1;
/** What was kept, read from its file: anything that is not it is as nothing kept. */
export function keptFrom(v: unknown): Kept {
  const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
  if (!isObj(v)) return {};
  const good = (x: unknown) => isObj(x) && typeof x.key === "string" && Array.isArray(x.routes) && x.routes.every((r) => Array.isArray(r) && typeof r[0] === "string" && (r[1] === null || (isObj(r[1]) && Array.isArray(r[1].steps))));
  return Object.fromEntries(Object.entries(v).filter(([, x]) => good(x))) as Kept;
}

/** The sizes a lettering is mostly sewn at; beyond them the font may go, the recipe is not judged there. */
const SIZES = { min: 0.7, max: 1.4 };

export function recipeInput(f: FontProject): RecipeInput {
  const { min_scale, max_scale } = scaleLimits(f);
  return {
    letters: doneChars(f, CHARS).map((name) => {
      const { objects: drawn, advance } = placedGlyph(f, name)!;
      const { start, end } = handEnds(f.glyphs[name]);
      return { name, advance, drawn, objects: piecesOf(drawn), ...(start ? { start } : {}), ...(end ? { end } : {}) };
    }),
    kerning: Object.fromEntries(Object.entries((f.info.kerning_pairs ?? {}) as Record<string, number>).map(([k, v]) => [k, v * PX])),
    minScale: Math.max(SIZES.min, min_scale),
    maxScale: Math.min(SIZES.max, max_scale),
    build: `${APP.version} ${BUILD_INFO.version} ${BUILD_INFO.commit}`,
  };
}

async function keyOf(l: FontLetter, input: RecipeInput): Promise<string> {
  const text = jcs(JSON.parse(JSON.stringify([RULES, input.build, input.minScale, input.maxScale, l.objects, l.drawn, l.start, l.end])));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...hash].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const optionsOf = ({ kerning, minScale, maxScale }: RecipeInput) => ({ kerning: (a: string, b: string) => kerning[`${a} ${b}`] ?? kerning[a + b] ?? 0, minScale, maxScale });
const sizesOf = ({ minScale, maxScale }: RecipeInput) => [...new Set([1, minScale, maxScale])];

/** For a letter without a recipe: the font's own way, and the pieces that would have to be cut. */
function without(l: FontLetter, input: RecipeInput, eng: StradaAEngine, was?: Kept[string]): Pick<Kept[string], "today" | "cuts"> {
  // no runs to lose: the letter is already clean, sewn by the lettering's own way
  const bare = !l.drawn || l.drawn.length === l.objects.length;
  return { today: bare ? null : was?.today !== undefined ? was.today : todaysRecipe(l, eng, sizesOf(input)), cuts: was?.cuts ?? cutsThatHelp(l, eng) };
}

/** The letters with nothing kept, the longest to compute first. */
export async function lettersToPrepare(input: RecipeInput, before: Kept): Promise<string[]> {
  const out: { name: string; n: number }[] = [];
  for (const l of input.letters) if (l.objects.length && (!Object.hasOwn(before, l.name) || before[l.name].key !== (await keyOf(l, input)))) out.push({ name: l.name, n: l.objects.length });
  return out.sort((a, b) => b.n - a.n).map((x) => x.name);
}

/** A part of a letter's work: a first look; some of the routes to try when that found none; all that is left. */
export type Part = "first" | "rest" | { at: number; of: number; all?: boolean };
export type Routes = Kept[string]["routes"];
/** Routes looked for in the first look, when none is found, are three times these (recipes.ts). */
const FIRST = 1;

/**
 * A letter's routes computed ahead, as something kept from the time before: letters, and the routes of a slow letter, can
 * be computed side by side, and fontRecipes then gives the same recipes with little left to compute. `known`: the routes
 * other parts found. `found`: there is a recipe already.
 */
export async function prepareLetter(input: RecipeInput, name: string, eng: StradaAEngine, part: Part = "rest", known: Routes = []): Promise<{ entry: Kept[string]; found: boolean }> {
  const l = input.letters.find((x) => x.name === name)!;
  const routes = new Map(known);
  const found = letterRecipes(input.letters, eng, {
    ...optionsOf(input),
    only: name,
    known: (n) => (n === name ? routes : undefined),
    ...(part === "first" ? { tries: FIRST } : part === "rest" ? {} : { share: part }),
  }).has(name) || [...routes.values()].some((r) => r);
  return { entry: { key: await keyOf(l, input), routes: [...routes], ...(part !== "rest" || found ? {} : without(l, input, eng)) }, found };
}

/** The recipes and what to keep for the next time. `onProgress`: 0 to 1. */
export async function fontRecipes(input: RecipeInput, eng: StradaAEngine, before: Kept = {}, onProgress: (total: number) => void = () => {}): Promise<FontRecipes & { kept: Kept }> {
  const { letters } = input;
  const memory = new Map<string, Map<string, LetterRecipe | null>>();
  const keys = new Map<string, string>();
  for (const l of letters) {
    const key = await keyOf(l, input);
    keys.set(l.name, key);
    memory.set(l.name, new Map(Object.hasOwn(before, l.name) && before[l.name].key === key ? before[l.name].routes : []));
  }
  const found = letterRecipes(letters, eng, {
    ...optionsOf(input),
    known: (name) => memory.get(name),
    // the first round computes nearly all: the ones after it look at few new routes
    onProgress: ({ round, done, of }) => onProgress(round ? 0.8 + 0.1 * (1 - 0.5 ** (round - 1 + done / of)) : (0.8 * done) / of),
  });
  const out: FontRecipes & { kept: Kept } = { steps: {}, cuts: {}, kept: {} };
  letters.forEach((l, i) => {
    const key = keys.get(l.name)!;
    const was = Object.hasOwn(before, l.name) && before[l.name].key === key ? before[l.name] : undefined;
    const kept: Kept[string] = { key, routes: [...memory.get(l.name)!] };
    const recipe = found.get(l.name);
    if (recipe) out.steps[l.name] = recipe.steps;
    else if (l.objects.length) {
      const { today, cuts } = Object.assign(kept, without(l, input, eng, was));
      if (today) out.steps[l.name] = today;
      if (cuts?.length) out.cuts[l.name] = cuts;
    }
    out.kept[l.name] = kept;
    onProgress(0.9 + (0.1 * (i + 1)) / letters.length);
  });
  return out;
}
