// Prova (PR da chiudere): il controllo della wiki parte con Node 22 e trova pdf-lib delle dipendenze dell'interfaccia.
import { createRequire } from "node:module";
const require = createRequire(new URL("../../ui/package.json", import.meta.url));
const { PDFDocument } = require("pdf-lib");
const doc = await PDFDocument.create();
doc.addPage();
console.log(`node ${process.version}; pdf-lib ok: ${(await doc.save()).length} bytes`);
if (!process.version.startsWith("v22.")) throw new Error(`Node 22 expected, got ${process.version}`);
