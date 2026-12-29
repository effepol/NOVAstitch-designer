// NOVAstitch (module 0, the human decision-maker rev 2155): the column of tools after Filum's Satin reads
// Satin a due binari, Dividi e dirigi, Linee di direzione, Angoli (rev 2267), Manuale — Manual last, whichever module starts first.

import { check, done } from "./testkit";
import { railTools } from "./registry";
import { installManual } from "../needle-path/manualInstall";
import { installSatinTools } from "../satin-tools/install";

// module d (needle path, with Manual) starts before module m, as the folders are found
installManual();
installSatinTools();
const after = (railTools().after.get("guides") ?? []).map((t) => t.id);
check(after.join() === "m.twoRails,m.split,m.directions,m.corners,d.manual", `after the Satin: two-rail satin, «Dividi e dirigi», direction lines, «Angoli», Manual (${after.join()})`);
done("0 ordine degli strumenti");
