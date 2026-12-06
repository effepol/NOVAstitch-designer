// Module k (Font Creator), part k-1: the font's model.
// k.1  a new font: one cell for every character of the list, each with its
//      character's label in the top right corner
// k.15 a new font with no settings: the guides of the table (15.0, 10.5, 15.9, −4.9 mm)
// k.17 the cells hold à è é ì ò ù and not À È É Ì Ò Ù
// k.21 font height from 15 to 20 mm: x-height 14.0, ascenders 21.2, descenders −6.5,
//      capital stem 2.9; narrowest stem and widest satin unchanged (1.0 and 7.0)
// k.22 x-height moved by hand to 11 mm, then font height 20 mm: x-height stays 11, the others scale

import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import it from "./it.json";
import en from "./en.json";
import { CHARS, GROUPS, MASTER_LETTERS, groupLabel, groupOf } from "./charset";
import { BASE_GUIDES, GUIDE_IDS, guideLabel, guideText, guideValue, resetGuide, setCapHeight, setGuide } from "./guides";
import { cells, newFont } from "./model";

const near = (a: number, b: number, tol = 0.05) => Math.abs(a - b) < tol;

// --- k.1
const font = newFont();
const grid = cells(font);
const expected = [
  ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  ..."abcdefghijklmnopqrstuvwxyz",
  ..."0123456789",
  ..."àèéìòù",
  ...",.:;!?'\"=@$&€()-%#£",
];
check(grid.length === expected.length && grid.every((c, i) => c.char === expected[i]), `k.1 one cell for every character of the list, in order (${grid.length})`);
check(new Set(grid.map((c) => c.char)).size === grid.length, "k.1 no character has two cells");
check(grid.every((c) => c.label.text === c.char && c.label.corner === "top-right"), "k.1 every cell's label is its character, top right");
check(grid.every((c) => c.status === "todo"), "k.1 a new font: every glyph to do");
check(grid.filter((c) => c.optional).map((c) => c.char).join("") === ",.:;!?'\"=@$&€()-%#£", "the signs are the optional cells, - % # £ among them (release 1.0, 06/12)");
check(["-", "%", "#", "£"].every((c) => groupOf(c)?.id === "signs" && groupOf(c)?.optional) && groupOf("À") === null && groupOf("É") === null, "k.16 - % # £ in the signs, optional; no accented capitals");
check(MASTER_LETTERS.every((c) => CHARS.includes(c)), "the master letters are cells of the grid");
check(groupOf("A")?.id === "upper" && groupOf("à")?.id === "accents" && groupOf("€")?.id === "signs" && groupOf("Ä") === null, "every character has its group");

// --- k.17
check(["à", "è", "é", "ì", "ò", "ù"].every((c) => CHARS.includes(c)), "k.17 the cells hold à è é ì ò ù");
check(["À", "È", "É", "Ì", "Ò", "Ù"].every((c) => !CHARS.includes(c)), "k.17 …and not À È É Ì Ò Ù");

// --- k.15
const g0 = font.guides;
check(g0.capHeight === 15 && guideValue(g0, "capHeight") === 15, "k.15 cap height 15.0 mm");
check(guideValue(g0, "xHeight") === 10.5, "k.15 x-height 10.5 mm");
check(guideValue(g0, "ascender") === 15.9, "k.15 ascenders 15.9 mm");
check(guideValue(g0, "descender") === -4.9, "k.15 descenders −4.9 mm");
check(guideValue(g0, "capStem") === 2.2 && guideValue(g0, "lowerStem") === 1.9 && guideValue(g0, "sideBearing") === 0.66, "k.15 the other guides of the table (stems 2.2 and 1.9, side margin 0.66)");
check(guideValue(g0, "stemMin") === 1.0 && guideValue(g0, "satinMax") === 7.0, "k.15 narrowest stem 1.0, widest satin 7.0");

// --- k.21
const g20 = setCapHeight(g0, 20);
check(guideValue(g20, "capHeight") === 20, "k.21 font height 20 mm");
check(near(guideValue(g20, "xHeight"), 14.0), `k.21 x-height 14.0 (${guideValue(g20, "xHeight")})`);
check(near(guideValue(g20, "ascender"), 21.2), `k.21 ascenders 21.2 (${guideValue(g20, "ascender")})`);
check(near(guideValue(g20, "descender"), -6.5), `k.21 descenders −6.5 (${guideValue(g20, "descender")})`);
check(near(guideValue(g20, "capStem"), 2.9), `k.21 capital stem 2.9 (${guideValue(g20, "capStem")})`);
check(guideValue(g20, "stemMin") === 1.0 && guideValue(g20, "satinMax") === 7.0, "k.21 narrowest stem and widest satin unchanged (1.0 and 7.0)");
check(guideValue(setCapHeight(g20, 15), "descender") === -4.9, "back to 15 mm: the table again, no drift");
check(setCapHeight(g0, 0) === g0 && setCapHeight(g0, NaN) === g0, "a font height of 0 or not a number changes nothing");

// --- k.22
const moved = setGuide(g0, "xHeight", 11);
const moved20 = setCapHeight(moved, 20);
check(guideValue(moved20, "xHeight") === 11, "k.22 x-height moved by hand to 11 stays 11 at 20 mm");
check(near(guideValue(moved20, "ascender"), 21.2) && near(guideValue(moved20, "descender"), -6.5) && near(guideValue(moved20, "capStem"), 2.9), "k.22 the other guides scale");
check(near(guideValue(resetGuide(moved20, "xHeight"), "xHeight"), 14.0), "a guide reset follows the font height again");
check(setGuide(g0, "stemMin", 0.5) === g0 && setGuide(g0, "satinMax", 9) === g0, "the narrowest stem and the widest satin can't be moved");
check(setGuide(g0, "capHeight", 18).capHeight === 18, "moving the cap height is changing the font height");

// texts: every group and guide has its name in both languages (the keys are built, so the 0.2 scan can't see them)
const cat = [it as Record<string, string>, en as Record<string, string>];
check(GROUPS.every((g) => cat.every((c) => !!c[`k.group.${g.id}`])) && GUIDE_IDS.every((id) => cat.every((c) => !!c[`k.guide.${id}`])), "every group and guide has its name in it.json and en.json");
check(Object.keys(BASE_GUIDES).length === GUIDE_IDS.length, "every guide has its default");
setLanguage("it");
check(groupLabel("upper") === "Maiuscole" && guideLabel("xHeight") === "Altezza minuscole", "the names in Italian");
check(guideText(10.5) === "10,5" && guideText(-0.22) === "-0,22" && guideText(0.7) === "0,7", "the values with a decimal comma in Italian");
setLanguage("en");
check(guideText(10.5) === "10.5" && groupLabel("lower") === "Lower case", "…and a point in English");

done("font model (k-1)");
