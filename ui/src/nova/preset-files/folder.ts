// Module q (preset files): the person's presets, in the folder «preset/» of the
// app's data, a .nsd for each. A file put there by hand is read too, with as
// many presets as it holds. A damaged file is said and left alone: it never
// takes the others with it. Every write goes to a temporary file first (module
// a's writeAtomic). The program's base presets are given, never written.

import { t } from "../core/i18n";
import { writeAtomic, type FileOps } from "../format/atomic";
import { checkPreset, usable, type CheckOptions } from "./check";
import { canonical, sameName } from "./identity";
import { parseDoc, presetsOf, type Entry, type PresetFile } from "./read";
import type { Preset } from "./types";
import { docBytes, presetDoc, withPresets } from "./write";
import "./texts";

/** The folder, in the app's config folder. */
export const PRESET_DIR = "preset";

/** What the folder needs of the disk (Tauri in the app; the tests give their own). Names of files inside «preset/». */
export interface PresetStore {
  /** Empty when the folder is not there yet. */
  list(): Promise<{ name: string; isDirectory: boolean }[]>;
  read(name: string): Promise<Uint8Array>;
  /** Makes the folder if it is missing. */
  write(name: string, bytes: Uint8Array): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  remove(name: string): Promise<void>;
}

export interface FolderEntry extends Entry {
  /** The file it is in. */
  file: string;
}

export type Refusal = "wrong" | "base" | "baseName" | "name" | "readOnly" | "gone";

/** Why a preset was not saved, with a text for the person. Nothing was written. */
export class PresetRefused extends Error {
  constructor(
    readonly reason: Refusal,
    name: string,
  ) {
    super(t(`q.save.${reason}`, { name }));
    this.name = "PresetRefused";
  }
}

/** A preset to put in; `instead`: one of the person's that goes away for it. */
export interface Change {
  preset: Preset;
  instead?: string;
}

export interface PresetFolder {
  /** The presets this program can use, by file name. */
  list(type?: string): Preset[];
  /** All of them, those it cannot use too. */
  entries(): FolderEntry[];
  /** What is wrong in the folder, a text for each. */
  problems(): string[];
  get(id: string): Preset | undefined;
  /** Save a change (the revision goes up) or a new preset. Returns it as saved; nothing changed, nothing written. */
  save(p: Preset): Promise<Preset>;
  /** Put in a preset as it comes from a file, its revision kept. */
  install(p: Preset): Promise<Preset>;
  /** Put in many, the folder read again once at the end. One that fails does not stop the others; `failed` says why, in words. */
  installAll(changes: readonly Change[]): Promise<{ installed: Preset[]; failed: string[] }>;
  /** Whoever calls has asked the person first. Returns whether it was there. */
  remove(id: string): Promise<boolean>;
  /** Read the folder again. */
  reload(): Promise<void>;
  /** Called after every change; returns what stops it. */
  subscribe(fn: () => void): () => void;
}

// Windows keeps these names for its devices, with any extension
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

/** A file name for a preset: its name without what a file system refuses. */
export function fileNameOf(name: string): string {
  const s = name
    .normalize("NFC")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\\/:*?"<>|]/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^[. ]+/, "")
    .slice(0, 80)
    .replace(/[. ]+$/, "");
  return !s ? "preset" : RESERVED.test(s.split(".")[0]) ? `_${s}` : s;
}

const isPresetFile = (f: { name: string; isDirectory: boolean }) => !f.isDirectory && /\.nsd$/i.test(f.name) && !f.name.startsWith(".");

/** `basePresets` and `opts` are asked at every use: libraries are read, and the optimizer's fields registered, while the program starts. */
export async function openPresetFolder(store: PresetStore, basePresets: () => readonly Preset[] = () => [], opts: () => CheckOptions = () => ({})): Promise<PresetFolder> {
  let entries: FolderEntry[] = [];
  let problems: string[] = [];
  const listeners = new Set<() => void>();
  const ops: FileOps = {
    write: (f, b) => store.write(f, b),
    read: (f) => store.read(f),
    rename: (a, b) => store.rename(a, b),
    remove: (f) => store.remove(f),
    list: async () => (await store.list()).map((f) => f.name),
  };

  const load = async () => {
    const found: FolderEntry[] = [];
    const base = basePresets();
    const said: string[] = [];
    const files = (await store.list()).filter(isPresetFile).map((f) => f.name);
    for (const file of files.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
      let read: PresetFile;
      try {
        read = presetsOf(file, parseDoc(file, await store.read(file)), opts());
      } catch (e) {
        said.push((e as Error).message);
        continue;
      }
      said.push(...read.problems.map((p) => `${file}: ${p}`));
      for (const e of read.entries) {
        const name = e.preset.name;
        if (base.some((b) => b.id === e.preset.id)) said.push(`${file}: ${t("q.save.base", { name })}`);
        else if (found.some((x) => x.preset.id === e.preset.id)) said.push(`${file}: ${t("q.read.twice", { name })}`);
        else found.push({ ...e, file });
      }
    }
    entries = found;
    problems = said;
    for (const fn of [...listeners]) fn();
  };

  // one change at a time, in the order asked; one that fails does not stop the next
  let last: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(fn: () => Promise<T>): Promise<T> => {
    const p = last.then(fn, fn);
    last = p.catch(() => {});
    return p;
  };

  /** The file as it is on the disk now, to write a change into it. */
  const fresh = async (e: FolderEntry): Promise<PresetFile> => {
    let f: PresetFile;
    try {
      f = presetsOf(e.file, parseDoc(e.file, await store.read(e.file)), opts());
    } catch {
      throw new PresetRefused("gone", e.preset.name);
    }
    if (!f.writable) throw new PresetRefused("readOnly", e.preset.name);
    if (!f.entries.some((x) => x.preset.id === e.preset.id)) throw new PresetRefused("gone", e.preset.name);
    return f;
  };
  const rawList = (f: PresetFile) => f.doc.presets as { id?: unknown }[];

  const freeFile = async (name: string): Promise<string> => {
    const taken = new Set((await store.list()).map((f) => f.name.normalize("NFC").toLowerCase()));
    const stem = fileNameOf(name);
    for (let i = 1; ; i++) {
      const f = `${stem}${i > 1 ? `-${i}` : ""}.nsd`;
      if (!taken.has(f.toLowerCase())) return f;
    }
  };

  /** Writes one, and `entries` with it; the folder is not read again here. */
  const write = async (p: Preset, keepRev: boolean, instead?: string): Promise<Preset> => {
    const base = basePresets();
    if (!usable(checkPreset(p, opts()))) throw new PresetRefused("wrong", String(p?.name ?? ""));
    if (base.some((b) => b.id === p.id)) throw new PresetRefused("base", p.name);
    if (base.some((b) => sameName(b, p))) throw new PresetRefused("baseName", p.name);
    const had = entries.find((e) => e.preset.id === p.id);
    if (entries.some((e) => e !== had && e.preset.id !== instead && sameName(e.preset, p))) throw new PresetRefused("name", p.name);
    if (!had) {
      const file = await freeFile(p.name);
      await writeAtomic(ops, file, docBytes(presetDoc([p])));
      const findings = checkPreset(p, opts());
      entries = [...entries, { preset: p, findings, usable: usable(findings), file }];
      return p;
    }
    const f = await fresh(had);
    const now = f.entries.find((e) => e.preset.id === p.id)!.preset;
    if (canonical({ ...now, rev: 0 }) === canonical({ ...p, rev: 0 }) && (!keepRev || now.rev === p.rev)) return now;
    const next = keepRev ? p : { ...p, rev: Math.max(now.rev, p.rev) + 1 };
    let done = false; // an id met twice in the file: the first is the one read
    const list = rawList(f).map((x) => (!done && x?.id === p.id ? ((done = true), next) : x));
    await writeAtomic(ops, had.file, docBytes(withPresets(f.doc, list)));
    entries = entries.map((e) => (e === had ? { ...e, preset: next } : e));
    return next;
  };

  const put = (p: Preset, keepRev: boolean) =>
    inTurn(async () => {
      const was = entries;
      const out = await write(p, keepRev);
      if (entries !== was) await load();
      return out;
    });

  const erase = async (e: FolderEntry): Promise<void> => {
    const id = e.preset.id;
    const f = await fresh(e);
    const at = rawList(f).findIndex((x) => x?.id === id); // the one read: another with its id stays
    const rest = rawList(f).filter((_, i) => i !== at);
    if (rest.length) await writeAtomic(ops, e.file, docBytes(withPresets(f.doc, rest)));
    else await store.remove(e.file);
    entries = entries.filter((x) => x !== e);
  };

  await load();
  return {
    list: (type) => entries.filter((e) => e.usable && (type === undefined || e.preset.type === type)).map((e) => e.preset),
    entries: () => [...entries],
    problems: () => [...problems],
    get: (id) => entries.find((e) => e.usable && e.preset.id === id)?.preset,
    save: (p) => put(p, false),
    install: (p) => put(p, true),
    installAll: (changes) =>
      inTurn(async () => {
        const installed: Preset[] = [];
        const failed: string[] = [];
        for (const { preset, instead } of changes) {
          try {
            // the new one is on the disk before the old one goes
            const p = await write(preset, true, instead);
            const old = instead === undefined ? undefined : entries.find((e) => e.preset.id === instead);
            if (old) await erase(old);
            installed.push(p);
          } catch (e) {
            failed.push(e instanceof PresetRefused ? e.message : `${preset.name}: ${(e as Error)?.message ?? e}`);
          }
        }
        await load();
        return { installed, failed };
      }),
    remove: (id) =>
      inTurn(async () => {
        const e = entries.find((x) => x.preset.id === id);
        if (!e) return false;
        await erase(e);
        await load();
        return true;
      }),
    reload: () => inTurn(load),
    subscribe: (fn) => {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
  };
}

/** The folder through Tauri (desktop). */
export function tauriPresetStore(): PresetStore {
  const fs = () => import("@tauri-apps/plugin-fs");
  const at = (name: string) => `${PRESET_DIR}/${name}`;
  return {
    async list() {
      const { exists, readDir, BaseDirectory } = await fs();
      if (!(await exists(PRESET_DIR, { baseDir: BaseDirectory.AppConfig }))) return [];
      return (await readDir(PRESET_DIR, { baseDir: BaseDirectory.AppConfig })).map((e) => ({ name: e.name, isDirectory: e.isDirectory }));
    },
    async read(name) {
      const { readFile, BaseDirectory } = await fs();
      return readFile(at(name), { baseDir: BaseDirectory.AppConfig });
    },
    async write(name, bytes) {
      const { mkdir, writeFile, BaseDirectory } = await fs();
      await mkdir(PRESET_DIR, { baseDir: BaseDirectory.AppConfig, recursive: true });
      await writeFile(at(name), bytes, { baseDir: BaseDirectory.AppConfig });
    },
    async rename(from, to) {
      const { rename, BaseDirectory } = await fs();
      await rename(at(from), at(to), { oldPathBaseDir: BaseDirectory.AppConfig, newPathBaseDir: BaseDirectory.AppConfig });
    },
    async remove(name) {
      const { remove, BaseDirectory } = await fs();
      await remove(at(name), { baseDir: BaseDirectory.AppConfig });
    },
  };
}
