import { gridOver, pixelate, traceCells } from "./crossStitch";

function ok(c: unknown, msg: string) {
  if (!c) throw new Error(msg);
  console.log("ok  ", msg);
}

const grid = gridOver(1, 1, 9, 6, 3, 3);
ok(grid.x0 === 0 && grid.y0 === 0 && grid.cols === 4 && grid.rows === 3, "a grid of whole page cells");

// an L of cells traces to one ring of 6 corners
const L = new Set(["0,0", "0,1", "1,1"]);
const rings = traceCells({ sx: 2, sy: 2, x0: 0, y0: 0, cols: 2, rows: 2 }, (c, r) => L.has(`${c},${r}`));
ok(rings.length === 1 && rings[0].length === 6, `an L: one outline with six corners (${rings.map((r) => r.length)})`);
// a ring of cells has a hole
const ringCells = (c: number, r: number) => !(c === 1 && r === 1);
const withHole = traceCells({ sx: 1, sy: 1, x0: 0, y0: 0, cols: 3, rows: 3 }, ringCells);
ok(withHole.length === 2, "a ring of cells: an outline and a hole");

// pixelate: a square shape covering most of a 2×2 grid; a later one takes a cell
const a = { rings: [[[0, 0], [4, 0], [4, 4], [0, 4]] as [number, number][]] };
const b = { rings: [[[2, 2], [4, 2], [4, 4], [2, 4]] as [number, number][]] };
const px = pixelate([a, b], { sx: 2, sy: 2, x0: 0, y0: 0, cols: 2, rows: 2 }, 0.5, true);
ok(px[0].length === 1 && px[0][0].length === 6 && px[1][0].length === 4, "later shapes take their cells from earlier ones");
