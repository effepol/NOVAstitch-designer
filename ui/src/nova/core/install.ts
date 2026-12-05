// Module 0 at start (nova/core/modules.ts finds it): Filum's actions as named commands (filumCommands.ts).

import { installFilumCommands } from "./filumCommands";

export function install(): void {
  installFilumCommands();
}
