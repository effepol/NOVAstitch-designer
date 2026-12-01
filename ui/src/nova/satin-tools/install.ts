// Module m (Satin tools) starts here: module 0 finds this file and calls install() once.
// The commands, the two canvas tools through module 0's drawing tool registry, and
// the «Dividi e dirigi» panel.

import { createElement } from "react";
import { registerPanel } from "../core/registry";
import { registerSatinToolCommands } from "./commands";
import { registerSatinTools } from "./tools";
import { SplitIcon } from "./icons";
import { SplitPanel } from "./SplitPanel";
import "./texts";

/** Module m's commands and tools; returns the function that removes them. */
export function installSatinTools(): () => void {
  const offs = [
    registerSatinToolCommands(),
    registerSatinTools(),
    registerPanel({ id: "m.split", module: "m", title: "m.split.panel.title", order: 70, icon: SplitIcon, render: () => createElement(SplitPanel) }),
  ];
  return () => offs.forEach((off) => off());
}

export function install(): void {
  installSatinTools();
}
