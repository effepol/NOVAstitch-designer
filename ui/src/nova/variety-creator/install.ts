// Module q, Varietà Creator: its place in the program: Tools › Varietà Creator,
// the panel beside the design, the command that puts a variety on objects.

import { createElement } from "react";
import { Rows3 } from "lucide-react";
import { registerCommand } from "../core/commands";
import { registerMenuItem, registerPanel } from "../core/registry";
import { registerBasePresets } from "../preset-creator/store";
import { APPLY_COMMAND, applyVarietyPreset, type ApplyParams } from "./apply";
import { baseVarieties } from "./base";
import { VarietyCreatorPanel } from "./Panel";
import { openVarietyCreator, VARIETY_PANEL } from "./session";
import "./texts";
import it from "./it.json";
import en from "./en.json";

export function install(): () => void {
  const offs = [
    registerBasePresets("variety", baseVarieties),
    registerPanel({ id: VARIETY_PANEL, module: "q", title: "q.v.title", order: 90, icon: Rows3, render: () => createElement(VarietyCreatorPanel) }),
    registerMenuItem({ id: "q.variety.open", module: "q", menu: "Tools", label: "q.v.menu", run: openVarietyCreator }),
    registerCommand<ApplyParams>({ id: APPLY_COMMAND, label: { it: it["q.v.command"], en: en["q.v.command"] }, apply: applyVarietyPreset }),
  ];
  return () => offs.forEach((off) => off());
}
