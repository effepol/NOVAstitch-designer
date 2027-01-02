// The «Technical report» window (module 0, Architect rev 2018–2019): loaded only in technical builds, by
// openTechReport (techReport.ts). It opens once «Optimising…» has closed and r's «Apply anyway» window has been
// answered; «Copy» puts the whole text on the clipboard. Esc and × close it.

import { createRoot } from "react-dom/client";
import { Dialog } from "../../components/ui";
import { useStore } from "../../store";
import { t } from "./i18n";
import { afterProgress } from "./progress";
import { afterAnyway } from "./anyway";
import { techReportText, type NovaTechReport } from "./techReport";

/** The text on the clipboard: the system's clipboard, else the page's copy command. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

export function TechReportWindow({ text, onClose }: { text: string; onClose: () => void }) {
  const copy = async () => {
    const ok = await copyText(text);
    useStore.getState().toast(t(ok ? "core.tech.copied" : "core.tech.copy_failed"), ok ? "info" : "error");
  };
  return (
    <Dialog
      title={t("core.tech.title")}
      nova="core"
      wide
      onClose={onClose}
      footer={
        <button className="btn primary" data-nova-anchor="core.tech.copy" autoFocus onClick={() => void copy()}>
          {t("core.tech.copy")}
        </button>
      }
    >
      <pre
        data-nova-tech="text"
        style={{ margin: 0, maxHeight: "60vh", overflow: "auto", fontSize: 12, lineHeight: 1.4, userSelect: "text", whiteSpace: "pre" }}
      >
        {text}
      </pre>
    </Dialog>
  );
}

let openNow = false;
/** The window with the report; a second report while one is open replaces nothing (the first stays). */
export async function showTechReport(tech: NovaTechReport): Promise<void> {
  await afterProgress();
  // r's «Apply anyway» window opens on the same signal: let it open first, then wait for its answer
  await new Promise((r) => setTimeout(r, 0));
  await afterAnyway();
  if (openNow) return;
  openNow = true;
  const host = document.createElement("div");
  host.dataset.nova = "core";
  document.body.appendChild(host);
  const root = createRoot(host);
  await new Promise<void>((resolve) => {
    const close = () => {
      openNow = false;
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0);
      resolve();
    };
    root.render(<TechReportWindow text={techReportText(tech)} onClose={close} />);
  });
}
