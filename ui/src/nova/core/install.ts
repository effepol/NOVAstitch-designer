// Module 0 at start (nova/core/modules.ts finds it): Filum's actions as named commands (filumCommands.ts, textCommands.ts, nodeCommands.ts).

import { installFilumCommands } from "./filumCommands";
import { installNodeCommands } from "./nodeCommands";
import { installTextCommands } from "./textCommands";

export function install(): void {
  installFilumCommands();
  installTextCommands();
  installNodeCommands();
}
