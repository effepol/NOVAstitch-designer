// Rev 2140–2141 (Signor Poletti): prova B.
// - pb.1 a piece over the sewing not allowed costs more than a trim, and stays priced so in every later round: the comb
//   (a spine with three teeth, every move a bridge), whose best walks all had one, gets a walk without it, same trim;
import { check, done } from "../core/testkit";
import type { DesignObject, Vec2 } from "../../types";
import { satin } from "../font-creator/fontkit";
import { stradaA } from "./stradaA";

// pb.1
{
  const col = (id: string, a: Vec2, b: Vec2, w: number) => ({ ...satin(id, a[0], a[1], b[0], b[1], w), thread: "k1" }) as DesignObject;
  const comb = [col("SP", [0, 0], [30, 0], 2.2), col("T1", [5, 0], [5, 9], 1.8), col("T2", [15, 0], [15, 9], 1.8), col("T3", [25, 0], [25, 9], 1.8)];
  for (const sparse of [false, true]) {
    const r = stradaA(comb, { rounds: 40, tries: 60, candidates: 12, sparse })!;
    const best = r.candidates[0].tot;
    check(best.overNo === 0 && best.trims === 1, `pb.1 comb, sparse ${sparse ? "on" : "off"}: the best walk has no piece over the sewing not allowed (overNo ${best.overNo}, trims ${best.trims})`);
  }
}

done("provaB");
