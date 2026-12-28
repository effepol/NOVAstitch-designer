// Module q (B128, rev 2756, human decision-maker): see noOptimize.ts. Apart, for the fonts' loader: it imports nothing.

/** The Ink/Stitch fonts that come with the program and have filled letters, by folder. */
const BUNDLED: ReadonlySet<string> = new Set(
  "alchemy apex_lake barstitch_textured cherryforinkstitch cherryforkaalleen colorful cooper_marif emilio_20_tartan emilio_20_tricolore kum_tsoan_tartan mai_en_fleur perspective_tricolore_KOR pixel10 precious".split(" "),
);
/** `key` as the program names a font: "emb:colorful". */
export const bundledNoOptimize = (key: string): boolean => key.startsWith("emb:") && BUNDLED.has(key.slice(4));
