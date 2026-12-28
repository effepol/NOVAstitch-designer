// Module r (board B211): a font has its table of routes, but the table was made for other columns than a letter has now (the
// letter redrawn, or the way its columns are read changed). The letter is sewn as without a table, and that shows nowhere:
// so it goes in the log, once for each letter of a font. Whoever reads the tables calls it.

const said = new Set<string>();

/** `tables`: how many letters' tables the font has; `unread`: the letters none of them was found for, whole or as a body. */
export function tellUnread(font: string, tables: number, unread: readonly string[], log: (line: string) => void = (x) => console.warn(x)): void {
  if (!tables) return; // a font without tables: nothing was expected
  const news = [...new Set(unread)].filter((x) => !said.has(`${font}\n${x}`));
  if (!news.length) return;
  for (const x of news) said.add(`${font}\n${x}`);
  log(`nova: the routes in the font «${font}» are not for the letters as they are now, sewn without them: ${news.join(" ")}`);
}
