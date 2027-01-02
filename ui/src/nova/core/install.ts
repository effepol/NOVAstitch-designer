// Module 0 at start (nova/core/modules.ts finds it): Filum's actions as named commands (filumCommands.ts, textCommands.ts, nodeCommands.ts).

import { loadExamples } from "./examples";
import { installFilumCommands } from "./filumCommands";
import { installNodeCommands } from "./nodeCommands";
import { installTextCommands } from "./textCommands";
import { registerIssueCheck } from "./issueChecks";
import { shortPieceIssues } from "./shortPieces";
import { registerCanvasLayer, redrawCanvas } from "./registry";
import { currentDrafts, onDrafts } from "./writing";
import { docWithShapes, drawShapes } from "./writingView";
import { useStore } from "../../store";
import { isTauri } from "../../lib/platform";

export function install(): void {
  // Module q (B69): the shapes of a lettering being edited, over the stitches
  registerCanvasLayer({
    id: "0.writing",
    module: "0",
    order: -100,
    draw: (ctx, info) => {
      const s = useStore.getState();
      drawShapes(ctx, docWithShapes(s.doc, currentDrafts()), currentDrafts(), info.scale, s.live);
    },
  });
  onDrafts(() => redrawCanvas());
  installFilumCommands();
  installTextCommands();
  installNodeCommands();
  // B41–B42: pieces shorter than the machine's minimum stitch
  registerIssueCheck({ id: "0.short", module: "0", check: (doc) => shortPieceIssues(doc) });
  // B302: the installer's examples, for File ▸ «Open an example…»; the start does not wait for them
  if (isTauri) void loadExamples().catch((e) => console.error("nova: the examples could not be listed", e));
}
