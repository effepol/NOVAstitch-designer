// Notices before a long action (module 0; Signor Poletti, rev 1949, confirmed rev 1968): before
// «Optimize design» the program says the calculation can take long, with «Don't show this again».
// - The choice is kept in the program's settings (core.notices.hidden: the ids not to show), never
//   in a design.
// - Preferences ▸ Appearance ▸ Notices shows each notice with a switch: on = shown; turning it on
//   again brings the notice back.
// - Cancel (or Esc, or closing the window): the action does not run. Nothing else changes.

import { useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { Dialog, Row, Toggle } from "../../components/ui";
import type { Prefs } from "./prefs";
import { t } from "./i18n";

/** The settings key: the notices the user chose not to see again. */
export const NOTICES_PREF = "core.notices.hidden";

/** The notices there are; texts core.notice.<id>.* */
export const NOTICES = ["optimize"] as const;
export type NoticeId = (typeof NOTICES)[number];

let hidden = new Set<string>();
let saveTo: Prefs | null = null;
const listeners = new Set<() => void>();
let version = 0;
const changed = () => {
  version++;
  for (const fn of [...listeners]) fn();
};

/** At start: the notices hidden last time; changes are saved there. */
export function loadNotices(p: Prefs): void {
  const v = p.get<unknown>(NOTICES_PREF);
  hidden = new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  saveTo = p;
  changed();
}

/** Whether the notice is shown before its action. */
export const noticeShown = (id: NoticeId): boolean => !hidden.has(id);

/** Show (true) or hide (false) the notice from now on; saved in the settings. */
export async function setNoticeShown(id: NoticeId, shown: boolean): Promise<void> {
  const next = new Set(hidden);
  if (shown) next.delete(id);
  else next.add(id);
  if (saveTo) await saveTo.set(NOTICES_PREF, [...next].sort());
  hidden = next;
  changed();
}

/** How the window is shown: the user's answer, `dontShow` when the box is ticked. */
export type NoticeOpener = (id: NoticeId) => Promise<{ go: boolean; dontShow: boolean }>;

let opener: NoticeOpener | null = null;
/** Tests: answer instead of the window (null: the window again). */
export const setNoticeOpener = (fn: NoticeOpener | null): void => {
  opener = fn;
};

/** Whether the window will be shown before the action (a hidden notice, or no window to show it in: no). */
export const noticeNeeded = (id: NoticeId): boolean => noticeShown(id) && (opener !== null || typeof document !== "undefined");

/** Before the action: true to go on. A hidden notice, or no window to show it in, goes on at once. */
export async function askNotice(id: NoticeId): Promise<boolean> {
  if (!noticeNeeded(id)) return true;
  const open = opener ?? openNoticeWindow;
  const { go, dontShow } = await open(id);
  if (go && dontShow) await setNoticeShown(id, false).catch((e) => console.warn("nova: the notice choice could not be saved", e));
  return go;
}

/** The window: the notice's text, «Don't show this again», Cancel and the action. */
export function NoticeWindow({ id, onAnswer }: { id: NoticeId; onAnswer: (go: boolean, dontShow: boolean) => void }) {
  const [dontShow, setDontShow] = useState(false);
  return (
    <Dialog
      title={t(`core.notice.${id}.title`)}
      nova="core"
      onClose={() => onAnswer(false, false)}
      footer={
        <>
          <button className="btn" data-nova-anchor="core.notice.cancel" onClick={() => onAnswer(false, false)}>
            {t("core.notice.cancel")}
          </button>
          <button className="btn primary" data-nova-anchor="core.notice.go" autoFocus onClick={() => onAnswer(true, dontShow)}>
            {t(`core.notice.${id}.go`)}
          </button>
        </>
      }
    >
      <p style={{ margin: "0 0 12px", maxWidth: 420, lineHeight: 1.45 }}>{t(`core.notice.${id}.text`)}</p>
      <label className="dz-inline" style={{ gap: 8, cursor: "pointer" }}>
        <input type="checkbox" data-nova-anchor="core.notice.dont_show" checked={dontShow} onChange={(e) => setDontShow(e.target.checked)} />
        {t("core.notice.dont_show")}
      </label>
      <p className="hint" style={{ margin: "6px 0 0" }}>
        {t("core.notice.where")}
      </p>
    </Dialog>
  );
}

let openNow = false;
function openNoticeWindow(id: NoticeId): Promise<{ go: boolean; dontShow: boolean }> {
  if (openNow) return Promise.resolve({ go: false, dontShow: false });
  openNow = true;
  const host = document.createElement("div");
  host.dataset.nova = "core";
  document.body.appendChild(host);
  const root = createRoot(host);
  return new Promise((resolve) => {
    const answer = (go: boolean, dontShow: boolean) => {
      openNow = false;
      // after the click that closed it has finished
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0);
      resolve({ go, dontShow });
    };
    root.render(<NoticeWindow id={id} onAnswer={answer} />);
  });
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const useNotices = () => useSyncExternalStore(subscribe, () => version, () => version);

/** Preferences ▸ Appearance ▸ Notices: one switch per notice (on = shown before its action). */
export function NoticesRows() {
  useNotices();
  return (
    <div data-nova="core">
      {NOTICES.map((id) => (
        <Row key={id} label={t(`core.notice.${id}.pref`)} title={t(`core.notice.${id}.pref_title`)}>
          <Toggle on={noticeShown(id)} onChange={(v) => void setNoticeShown(id, v).catch((e) => console.warn("nova: the notice choice could not be saved", e))} />
        </Row>
      ))}
    </div>
  );
}
