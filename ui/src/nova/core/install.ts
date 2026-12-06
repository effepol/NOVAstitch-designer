// Module 0 at start (nova/core/modules.ts finds it): Filum's actions as named commands (filumCommands.ts, textCommands.ts).

import { installFilumCommands } from "./filumCommands";
import { installTextCommands } from "./textCommands";

export function install(): void {
  installFilumCommands();
  installTextCommands();
}
