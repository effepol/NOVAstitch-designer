// Module a, hoops in the app (through module 0's hooks): the user's list
// (user-hoops.json), the commands a.hoop.select / a.hoop.custom, Filum's hoop
// pickers running them (chooseHoop), the user's hoops in those pickers, and
// the window that adds and edits them (registerHoopEditor; 0.3, i3.2).

import { getCommand, runCommand } from "../core/commands";
import { on } from "../core/events";
import { hoopGroupsChanged, registerHoopChooser, registerHoopGroup, type HoopChoice } from "../core/hoopChoice";
import { tauriPrefsStore, type PrefsStore } from "../core/prefs";
import { registerHoopEditor } from "../core/registry";
import { installHoops, presetHoops } from "./hoops";
import { openHoopDialog, type EditorRequest } from "./HoopDialog";
import { openUserHoops, type UserHoops } from "./userHoops";
import { APPLY_HOOP, paramsOf } from "../frame-creator/apply";
import { myPreset } from "../preset-creator/mine";
import { editMyHoop } from "../frame-creator/session";
import "./texts";

/** The command a hoop choice runs; null: an id module a does not know (left to Filum). */
function asCommand(c: HoopChoice, hoops: UserHoops): { id: string; params: unknown } | null {
  if (c.source === "custom") {
    const { name, width, height, shape } = c.hoop;
    return { id: "a.hoop.custom", params: { name, width, height, shape: shape ?? "rect" } };
  }
  // NOVAstitch (module q, data, Architect): one of the person's hoop presets (the group «q.hoops» of the pickers)
  const preset = c.source === "user" && !hoops.get(c.id) ? myPreset(c.id) : undefined;
  if (preset?.type === "hoop") return { id: APPLY_HOOP, params: paramsOf(preset) };
  if (c.source === "preset" ? !presetHoops().some((p) => p.id === c.id) : !hoops.get(c.id)) return null;
  return { id: "a.hoop.select", params: { source: c.source, id: c.id } };
}

/** `show` opens the window (the tests look at what it is asked to show). */
export async function installHoopsApp(store: PrefsStore, opts: { show?: (r: EditorRequest) => void } = {}): Promise<{ hoops: UserHoops; uninstall: () => void }> {
  const show = opts.show ?? openHoopDialog;
  const hoops = await openUserHoops(store);
  const offs = [
    installHoops(hoops),
    registerHoopChooser({
      module: "a",
      // Filum's pickers: the choice as one command (one undo step)
      choose(c) {
        const cmd = asCommand(c, hoops);
        if (!cmd) return false;
        runCommand(cmd.id, cmd.params);
        return true;
      },
      // a design not open yet (a new design): the same command's pure apply, no undo step
      apply(doc, c) {
        const cmd = asCommand(c, hoops);
        return cmd ? getCommand(cmd.id)!.apply(doc, cmd.params) : null;
      },
    }),
    registerHoopGroup({ id: "a.userHoops", module: "a", label: "a.hoops.mine", list: () => hoops.list() }),
    on("userHoops.changed", () => hoopGroupsChanged()),
    // «New hoop» / «Edit hoop» in the right panel's «Hoop» section (module 0)
    registerHoopEditor({
      module: "a",
      newHoop: () => show({ hoops, id: null }),
      // a hoop no longer in the list: nothing to edit
      // NOVAstitch (module q, data, Architect): a hoop preset is edited in the Frame Creator
      editHoop: (id) => void (hoops.get(id) ? show({ hoops, id }) : editMyHoop(id)),
    }),
  ];
  return { hoops, uninstall: () => offs.forEach((off) => off()) };
}

/** Started by module 0 (nova/core/modules.ts). */
export async function install(): Promise<void> {
  await installHoopsApp(tauriPrefsStore());
}
