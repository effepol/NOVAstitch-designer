// Module a: the window of the user's hoops (interface of 0.3, 02/12, i3.2), opened
// from the right panel's «Hoop» section through module 0's registerHoopEditor:
// «New hoop» empty, «Edit hoop» filled in with Delete. Saving adds or updates the
// hoop in user-hoops.json, and it shows in the hoop picker; a new hoop becomes the
// design's (a.hoop.select, one undo step). Editing or deleting a hoop never
// changes a design (a.11): its sizes are in doc.hoop.

import { useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Dialog, Num, Row } from "../../components/ui";
import { useStore } from "../../store";
import { runCommand } from "../core/commands";
import { t, useLanguage } from "../core/i18n";
import type { UserHoop, UserHoops } from "./userHoops";
import "./texts";

/** What the window is opened for: a new hoop (id null) or the user's hoop `id`. */
export interface EditorRequest {
  hoops: UserHoops;
  id: string | null;
}

export type Draft = Omit<UserHoop, "id"> & { id?: string };

/** The form's start: the saved hoop, or an empty one. */
export function draftFor(hoops: UserHoops, id: string | null): Draft {
  const h = id ? hoops.get(id) : undefined;
  return h ? { ...h } : { name: "", width: 150, height: 150, shape: "rect", kind: "flat" };
}

/** Save: an edited hoop is updated; a new one is added and becomes the design's. Returns its id. */
export async function saveDraft(hoops: UserHoops, d: Draft): Promise<string> {
  const { id, ...rest } = d;
  const h = { ...rest, name: rest.name.trim() };
  if (id) {
    await hoops.update({ ...h, id });
    return id;
  }
  const newId = await hoops.add(h);
  runCommand("a.hoop.select", { source: "user", id: newId });
  return newId;
}

/** Delete, once `confirm` says yes; returns whether it did. */
export const deleteHoop = (hoops: UserHoops, id: string, confirm: () => boolean | Promise<boolean>) => hoops.remove(id, confirm);

export function HoopDialog({ hoops, id, onClose }: EditorRequest & { onClose: () => void }) {
  useLanguage();
  const [d, setD] = useState<Draft>(() => draftFor(hoops, id));
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const fail = (e: unknown) => useStore.getState().toast(t("a.hoops.error", { message: (e as Error)?.message ?? String(e) }), "error");
  const save = async () => {
    try {
      await saveDraft(hoops, d);
      onClose();
    } catch (e) {
      fail(e);
    }
  };
  const remove = async () => {
    if (!id) return;
    try {
      if (await deleteHoop(hoops, id, () => confirm(t("a.hoops.confirmDelete", { name: d.name })))) onClose();
    } catch (e) {
      fail(e);
    }
  };
  return (
    <Dialog
      title={t(id ? "a.hoops.window.edit" : "a.hoops.window.new")}
      nova="a"
      onClose={onClose}
      footer={
        <>
          {id && (
            <button className="btn" data-nova-anchor="a.hoops.delete" style={{ marginRight: "auto" }} onClick={() => void remove()}>
              {t("a.hoops.delete")}
            </button>
          )}
          <button className="btn" onClick={onClose}>
            {t("a.hoops.cancel")}
          </button>
          <button className="btn primary" data-nova-anchor="a.hoops.save" disabled={!d.name.trim()} onClick={() => void save()}>
            {t("a.hoops.save")}
          </button>
        </>
      }
    >
      <div className="props" data-nova-anchor="a.hoops.panel">
        <Row label={t("a.hoops.name")}>
          <input className="input" data-nova-anchor="a.hoops.name" autoFocus value={d.name} onChange={(e) => set({ name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && void save()} />
        </Row>
        <Row label={t("a.hoops.width")}>
          <Num value={d.width} unit="mm" step={5} min={10} onChange={(v) => set({ width: v })} />
        </Row>
        <Row label={t("a.hoops.height")}>
          <Num value={d.height} unit="mm" step={5} min={10} onChange={(v) => set({ height: v })} />
        </Row>
        <Row label={t("a.hoops.shape")}>
          <select className="select" value={d.shape} onChange={(e) => set({ shape: e.target.value as Draft["shape"] })}>
            <option value="rect">{t("a.hoops.shape.rect")}</option>
            <option value="oval">{t("a.hoops.shape.oval")}</option>
          </select>
        </Row>
        <Row label={t("a.hoops.kind")}>
          <select className="select" data-nova-anchor="a.hoops.kind" value={d.kind} onChange={(e) => set({ kind: e.target.value as Draft["kind"] })}>
            <option value="flat">{t("a.hoops.kind.flat")}</option>
            <option value="cap">{t("a.hoops.kind.cap")}</option>
          </select>
        </Row>
      </div>
    </Dialog>
  );
}

let open: { root: Root; host: HTMLElement } | null = null;

/** Opens the window over the app (one at a time). */
export function openHoopDialog(req: EditorRequest): void {
  if (open || typeof document === "undefined") return;
  const host = document.createElement("div");
  host.dataset.nova = "a";
  document.body.appendChild(host);
  const root = createRoot(host);
  open = { root, host };
  const close = () => {
    const o = open;
    open = null;
    // after the click that closed it has finished
    setTimeout(() => {
      o?.root.unmount();
      o?.host.remove();
    }, 0);
  };
  root.render(<HoopDialog {...req} onClose={close} />);
}
