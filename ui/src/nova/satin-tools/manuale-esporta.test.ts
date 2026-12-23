// B18 points 2 and 5 (decision rev 2397).
//   me.1 an object of manual stitches shows no stitch cards and no «no stitches» link: one click does not turn it into
//        another type; the words «Punti manuali (importati)» stay; another object shows its cards as before;
//   me.2 the context bar has no running / satin / fill buttons for a manual object (one click changed its type);
//   me.3 several objects chosen: a card skips the manual ones (withStyle, the Assistant's too), the others take it;
//   me.4 Export, picture options: «Realistic», «Simple», «Resolution» and «A white background» through t(), in Italian
//        and in English; no English words written in the code;
//   me.5 marked.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyDoc, useStore } from "../../store";
import { setLanguage, t } from "../core/i18n";
import { LINE_STYLES, StylePicker, withStyle } from "../../components/StitchPanel";
import { PictureOptionsPanel } from "../../components/ExportExtras";
import type { DesignObject } from "../../types";

setLanguage("it");
const src = (f: string) => readFileSync(path.join(process.cwd(), "src", f), "utf8");
const line: DesignObject["paths"] = [{ closed: false, nodes: [{ p: [0, 0] }, { p: [10, 0] }, { p: [20, 5] }] }];
const manual = { id: "m", name: "M", thread: "t1", paths: line, stitch: { type: "manual" }, visible: true, locked: false } as unknown as DesignObject;
const running = { id: "r", name: "R", thread: "t1", paths: line, stitch: { type: "running", length: 2.5 }, visible: true, locked: false } as unknown as DesignObject;
const doc = { ...emptyDoc(), threads: [{ id: "t1", name: "", color: "#000000", brand: "", code: "" }], objects: [manual, running] };
useStore.getState().setDoc(doc);

// ---- me.1
useStore.getState().select(["m"]);
const pickM = renderToStaticMarkup(createElement(StylePicker, { o: manual }));
check(!pickM.includes("style-card"), `me.1 manual: no stitch cards (${(pickM.match(/style-card/g) ?? []).length})`);
check(!pickM.includes(t("filum.pannelli.no_stitches_guide")), "me.1 manual: no «no stitches» link");
check(pickM.includes(t("filum.pannelli.manual_stitches_imported")), "me.1 manual: «Punti manuali (importati)» stays");
useStore.getState().select(["r"]);
const pickR = renderToStaticMarkup(createElement(StylePicker, { o: running }));
check((pickR.match(/style-card/g) ?? []).length >= 4, "me.1 another object: its cards as before");

// ---- me.2
const bars = src("components/Bars.tsx");
check(/st\.type !== "manual" && \(\s*<div className="seg" role="group" aria-label=\{t\("filum\.barre\.stitch_type"\)\}>/.test(bars), "me.2 the context bar's type buttons are not there for a manual object");

// ---- me.3
const satin = LINE_STYLES.find((s) => s.apply(running) !== null && typeof s.apply(running) === "object" && (s.apply(running) as { type: string }).type === "satin")!;
const after = withStyle(doc, new Set(["m", "r"]), satin);
check(after.objects[0].stitch.type === "manual", `me.3 several chosen: the manual one stays manual (${after.objects[0].stitch.type})`);
check(after.objects[1].stitch.type === "satin", `me.3 the other takes the card (${after.objects[1].stitch.type})`);

// ---- me.4
const pics = { dpiRealistic: 300, dpiSimple: 300, lineWidth: 0.2, background: "transparent" } as never;
const both = (lang: "it" | "en") => {
  setLanguage(lang);
  return renderToStaticMarkup(createElement(PictureOptionsPanel, { kinds: ["png_realistic", "png_simple"], pics, set: () => {} }));
};
const one = () => renderToStaticMarkup(createElement(PictureOptionsPanel, { kinds: ["png_realistic"], pics, set: () => {} }));
const it = both("it");
const itOne = one();
check(it.includes("Realistica") && it.includes("Semplice") && itOne.includes("Risoluzione"), "me.4 in Italian: Realistica, Semplice, Risoluzione");
check(!/>(Realistic|Simple|Resolution)</.test(it + itOne) && !it.includes("A white background"), "me.4 in Italian: no English words");
check(it.includes(`title="${t("filum.finestre.white_background")}"`), "me.4 the white background's hint through t()");
const en = both("en");
check(en.includes("Realistic") && en.includes("Simple") && one().includes("Resolution") && en.includes("A white background"), "me.4 in English as before");
setLanguage("it");
const xp = src("components/ExportExtras.tsx");
check(!/"(Realistic|Simple|Resolution|A white background)"/.test(xp), "me.4 no English words written in ExportExtras.tsx");

// ---- me.5
for (const f of ["components/StitchPanel.tsx", "components/Bars.tsx", "components/ExportExtras.tsx"]) check(/NOVAstitch \(module m, B18\)/.test(src(f)), `me.5 ${f} is marked`);
done("manuale-esporta");
