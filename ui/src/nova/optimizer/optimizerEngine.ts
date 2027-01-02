// Module r: the engine of «Ottimizza disegno», made in one place (board B67, rev 2465) for the program's workers (strada A
// and the «fratello minore»), the bench and the tests: the wasm StitchEngine with visitStarts, a free function of the wasm,
// next to its methods (rev 2326 point c). Without visitStarts the judge guesses where a visit begins and ends, and a test
// or a bench measures another optimizer than the program's.

import { StitchEngine, visitStarts } from "../../wasm/pkg/filum_wasm.js";
import type { StradaAEngine } from "./stradaAEngine";

/** A new engine for «Ottimizza disegno» (the wasm initialised by the caller). */
export const optimizerEngine = (): StitchEngine & StradaAEngine => Object.assign(new StitchEngine(), { visitStarts });
