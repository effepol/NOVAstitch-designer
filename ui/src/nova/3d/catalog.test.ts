// Module j's Italian catalogue speaks the program's words (the human decision-maker,
// 04/12; build 0.3.0-3): «Punto dritto» (not «punto steso», which reads as
// satin), «Sottopunto» (not «underlay»), «Zig-zag» (not «Zigzag»), and the
// layered 3D's spacing is called what it is, a distance in mm (not «Densità»).

import { check, done } from "../core/testkit";
import it from "./it.json";
import en from "./en.json";

const texts = Object.entries(it as Record<string, string>);
const found = (re: RegExp) => texts.filter(([, v]) => re.test(v)).map(([k]) => k);
check(found(/punto steso/i).length === 0, `nessun «punto steso» (${found(/punto steso/i).join(", ") || "nessuno"})`);
check(found(/underlay/i).length === 0, `nessun «underlay» (${found(/underlay/i).join(", ") || "nessuno"})`);
check(found(/zigzag/i).length === 0, `nessun «Zigzag» senza trattino (${found(/zigzag/i).join(", ") || "nessuno"})`);
check(found(/punto dritto/i).length >= 2 && found(/sottopunto/i).length >= 3 && found(/zig-zag/i).length >= 2, "al loro posto: punto dritto, sottopunto, zig-zag");
const spacing = (it as Record<string, string>)["j.layered3d.spacing"];
check(spacing === "Distanza tra i punti" && !/densit/i.test(spacing), `la distanza dei punti del 3D a strati: «${spacing}»`);
check((en as Record<string, string>)["j.layered3d.spacing"] === "Stitch spacing", "in inglese: «Stitch spacing»");

done("j catalogo italiano");
