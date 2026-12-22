// The program's own confirmation before the open design is replaced (module 0, 05/12): one place, the
// one File ▸ New and Open use (lib/actions.ts confirmDiscard: saved, empty, or the user says so).
// The assistant's bridge asks through it too, so a change of that window changes both.

import { confirmDiscard } from "../../lib/actions";

export const confirmDiscardChanges = (): boolean => confirmDiscard();
