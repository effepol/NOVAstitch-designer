// NOVAstitch (module m, B142, rev 2942): a column the pen made was changed with other tools since (its nodes, «Dividi e
// dirigi»): opening it with the pen would lose that work. The double-click asks first: «Riapri con la penna satin» or
// «Lascia com'è». Esc and × are «Lascia com'è».

import { createRoot } from "react-dom/client";
import { Dialog } from "../../components/ui";
import { t } from "../core/i18n";
import "./texts";

type Opener = () => Promise<boolean>;
let opener: Opener | null = null;

/** Tests: answer instead of the window (null: the window again). */
export function setReopenOpener(o: Opener | null): void {
  opener = o;
}

function ReopenWindow({ onAnswer }: { onAnswer: (yes: boolean) => void }) {
  return (
    <Dialog
      title={t("m.pen.ask.title")}
      nova="m"
      onClose={() => onAnswer(false)}
      footer={
        <>
          <button className="btn" data-nova-anchor="m.pen.ask.reopen" onClick={() => onAnswer(true)}>
            {t("m.pen.ask.reopen")}
          </button>
          <button className="btn primary" data-nova-anchor="m.pen.ask.leave" autoFocus onClick={() => onAnswer(false)}>
            {t("m.pen.ask.leave")}
          </button>
        </>
      }
    >
      <p style={{ margin: 0, maxWidth: 460, lineHeight: 1.45 }}>{t("m.pen.ask.text")}</p>
    </Dialog>
  );
}

let openNow: Promise<boolean> | null = null;

/** True: open it again with the pen. Without a window (no document): false, the column stays as it is. */
export function askReopen(): Promise<boolean> {
  if (opener) return opener();
  if (typeof document === "undefined") return Promise.resolve(false);
  if (openNow) return Promise.resolve(false);
  const host = document.createElement("div");
  host.dataset.nova = "m";
  document.body.appendChild(host);
  const root = createRoot(host);
  openNow = new Promise((resolve) => {
    const answer = (yes: boolean) => {
      openNow = null;
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0);
      resolve(yes);
    };
    root.render(<ReopenWindow onAnswer={answer} />);
  });
  return openNow;
}
