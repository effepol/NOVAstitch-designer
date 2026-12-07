// Module r's texts: t("r.<key>"), from it.json and en.json in this folder.

import { addCatalog, t as coreT } from "../core/i18n";
import it from "./it.json";
import en from "./en.json";

addCatalog(it, en);

export const t = coreT;
