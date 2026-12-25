// Module q, Filati Creator: its place in the program: Tools › Filati Creator,
// the panel beside the design; and the names of the program's charts, which
// the person's cannot have.

import { createElement } from "react";
import { Palette } from "lucide-react";
import { registerMenuItem, registerPanel } from "../core/registry";
import { registerBasePresets } from "../preset-creator/store";
import { ThreadCreatorPanel } from "./Panel";
import { includedPresets, openThreadCreator, readIncluded, THREAD_PANEL } from "./session";
import "./texts";

export function install(): () => void {
  const offs = [
    registerBasePresets("threadChart", includedPresets),
    registerPanel({ id: THREAD_PANEL, module: "q", title: "q.t.title", order: 91, icon: Palette, render: () => createElement(ThreadCreatorPanel) }),
    registerMenuItem({ id: "q.threads.open", module: "q", menu: "Tools", label: "q.t.menu", run: openThreadCreator }),
  ];
  void readIncluded();
  return () => offs.forEach((off) => off());
}
