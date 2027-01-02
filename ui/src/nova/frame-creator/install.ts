// Module q, Frame Creator: its place in the program: Tools › Frame Creator, the
// panel beside the design, the command that gives the design a hoop, the
// person's hoops in the hoop pickers, the rounded corners on the canvas and in
// the Issues list.

import { createElement } from "react";
import { Frame } from "lucide-react";
import { useStore } from "../../store";
import { baseOf } from "../base-presets/base";
import { registerCommand } from "../core/commands";
import { hoopGroupsChanged, registerHoopGroup } from "../core/hoopChoice";
import { registerIssueCheck } from "../core/issueChecks";
import { registerCanvasLayer, registerMenuItem, registerPanel } from "../core/registry";
import { myPresets, onMine } from "../preset-creator/mine";
import { registerBasePresets } from "../preset-creator/store";
import { APPLY_HOOP, applyHoop, type HoopParams } from "./apply";
import { drawCorners, drawTried, triedHoop } from "./canvas";
import { cornerIssues } from "./issues";
import { hoopOfData, radiusOf, type FullHoop } from "./model";
import { FrameCreatorPanel } from "./Panel";
import { HOOP_PANEL, openFrameCreator } from "./session";
import "./texts";
import it from "./it.json";
import en from "./en.json";

const designHoop = () => useStore.getState().doc.hoop as FullHoop;

export function installFrameCreator(): () => void {
  const offs = [
    registerBasePresets("hoop", () => baseOf("hoop")),
    registerPanel({ id: HOOP_PANEL, module: "q", title: "q.f.title", order: 91, icon: Frame, render: () => createElement(FrameCreatorPanel) }),
    registerMenuItem({ id: "q.hoop.open", module: "q", menu: "Tools", label: "q.f.menu", run: openFrameCreator }),
    registerCommand<HoopParams>({ id: APPLY_HOOP, label: { it: it["q.f.command"], en: en["q.f.command"] }, apply: applyHoop }),
    registerHoopGroup({ id: "q.hoops", module: "q", label: "q.f.mine", list: () => myPresets("hoop").map((p) => ({ ...hoopOfData(p.data), id: p.id, name: p.name })) }),
    registerCanvasLayer({ id: "q.hoop.tried", module: "q", visible: () => !!triedHoop(), draw: drawTried }),
    registerCanvasLayer({ id: "q.hoop.corners", module: "q", z: "under", visible: () => radiusOf(designHoop()) > 0, draw: (ctx, info) => drawCorners(ctx, info, designHoop()) }),
    onMine(hoopGroupsChanged),
    registerIssueCheck({ id: "q.corners", module: "q", check: cornerIssues }),
  ];
  return () => offs.forEach((off) => off());
}

export const install = (): (() => void) => installFrameCreator();
