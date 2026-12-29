// Module q (B71, PR 6): a font file (.nsd) opened, dropped or double-clicked: what it holds, whose it is, and what to do
// when a font of that name is there already. Nothing is installed without a click.

import { createRoot } from "react-dom/client";
import { Dialog } from "../../components/ui";
import { useStore } from "../../store";
import { t } from "../core/i18n";
import { registerFileTaker, type TakenFile } from "../core/project";
import type { FontStore } from "./folder";
import { FontFileError, isFontFile, readFontFile, type FontFile } from "./nsdFont";
import { beside, installFont, type Beside, type How } from "./nsdStore";
import "./texts";

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const mm = (v: number) => String(Math.round(v * 10) / 10).replace(".", t("q.decimal"));

export function NsdInstallWindow({ file, b, onDone }: { file: FontFile; b: Beside; onDone: (how: How | null) => void }) {
  const { doc, font } = file;
  const licence = isObj(doc.license) ? text(doc.license.spdx) || text(doc.license.text) : "";
  const original = isObj(font.original) ? text(font.original.name) : "";
  const copyright = (Array.isArray(font.copyright) ? font.copyright : []).map(text).filter(Boolean);
  const say =
    b.kind === "same" ? t("k.nsd.same")
    : b.kind === "version" ? t("k.nsd.version", { name: b.found.font.font.name, mine: b.found.font.font.rev, rev: font.rev })
    : b.kind === "name" ? t("k.nsd.name", { name: b.found.font.font.name })
    : b.kind === "own" ? t("k.nsd.own", { name: font.name, other: b.other })
    : t("k.nsd.new");
  const button = (how: How, key: string, primary = false) => (
    <button key={how} type="button" className={primary ? "btn primary" : "btn"} autoFocus={primary} data-k-nsd={how} onClick={() => onDone(how)}>
      {t(key)}
    </button>
  );
  return (
    <Dialog
      title={t("k.nsd.title")}
      nova="q"
      onClose={() => onDone(null)}
      footer={
        <>
          {b.kind === "new" ? button("add", "k.nsd.install", true)
            : b.kind === "own" ? button("both", "k.nsd.install", true)
            : b.kind === "same" ? null
            : [button("replace", "k.nsd.replace"), button("both", "k.nsd.keepBoth", true)]}
          <button type="button" className="btn" data-k-nsd="cancel" onClick={() => onDone(null)}>
            {t(b.kind === "same" ? "k.nsd.close" : "k.nsd.cancel")}
          </button>
        </>
      }
    >
      <p style={{ margin: 0 }}>
        <b>{font.name}</b> <span className="hint">{t("k.nsd.letters", { n: font.glyphs.length, size: mm(font.capHeight) })}</span>
      </p>
      {text(font.description) && <p style={{ margin: "4px 0 0" }}>{text(font.description)}</p>}
      <p className="hint" style={{ margin: "4px 0 0" }}>
        {[text(doc.author) && t("k.nsd.author", { name: text(doc.author) }), licence ? t("k.nsd.license", { name: licence }) : t("k.nsd.noLicense"), original && t("k.nsd.original", { name: original }), ...copyright].filter(Boolean).join(" · ")}
      </p>
      <p style={{ margin: "10px 0 0", maxWidth: 420, lineHeight: 1.45 }}>{say}</p>
      {(b.kind === "version" || b.kind === "name") && <p className="hint" style={{ margin: "4px 0 0" }}>{t("k.nsd.both", { other: b.other })}</p>}
    </Dialog>
  );
}

function askWindow(file: FontFile, b: Beside): Promise<How | null> {
  const host = document.createElement("div");
  host.dataset.nova = "q";
  document.body.appendChild(host);
  const root = createRoot(host);
  return new Promise((resolve) => {
    const done = (how: How | null) => {
      // after the click that closed it has finished
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0);
      resolve(how);
    };
    root.render(<NsdInstallWindow file={file} b={b} onDone={done} />);
  });
}
let ask = askWindow;
/** The tests answer in place of the window. */
export const setAskFont = (fn: typeof askWindow | null): void => void (ask = fn ?? askWindow);

let last: Promise<unknown> = Promise.resolve();

/** Takes the font files, one window each, one after the other; gives back the others. */
export function fontTaker(storeOf: () => FontStore | null) {
  const offer = async (file: TakenFile): Promise<void> => {
    const say = useStore.getState().toast;
    const store = storeOf();
    if (!store) return say(t("k.desktopOnly"), "error");
    try {
      const font = readFontFile(file.bytes);
      const b = await beside(store, font);
      const how = await ask(font, b);
      if (how) say(t("k.nsd.done", { name: await installFont(store, font, b, how, file.bytes) }), "success");
    } catch (e) {
      if (e instanceof FontFileError) return say(t(`k.nsd.${e.why}`, { file: file.name, what: e.what || "JSON" }), "error");
      say(t("k.saveFailed", { why: String((e as Error)?.message ?? e) }), "error");
    }
  };
  return async <F extends TakenFile>(files: readonly F[]): Promise<F[]> => {
    const mine = files.filter(isFontFile);
    for (const f of mine) {
      const turn = last.then(() => offer(f));
      last = turn;
      await turn;
    }
    return files.filter((f) => !mine.includes(f));
  };
}

export const registerFontTaker = (storeOf: () => FontStore | null): (() => void) => registerFileTaker(fontTaker(storeOf));
