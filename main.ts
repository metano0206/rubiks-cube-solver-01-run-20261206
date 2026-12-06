// Driver: read the 10 cubes of a set, solve each within its share of the
// node budget, and write the solutions. The budget is counted in search
// expansions, never by the wall clock, so two runs write identical bytes.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fromFacelets, moveName } from './cube.ts';
import { Solver, Tables } from './solver.ts';

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Chosen configuration: 20M expansions per cube, 200M for the set, with a
// 3M reserve per cube still to come so an early cube cannot starve later
// ones.
const TOTAL_BUDGET = 200_000_000;
const PER_CUBE_CAP = 20_000_000;
const PER_CUBE_RESERVE = 3_000_000;

const tables = new Tables();
const solver = new Solver(tables);

const ids = readdirSync(INPUT_DIR).sort();
const n = ids.length;
let usedTotal = 0;
for (let i = 0; i < n; i++) {
  const id = ids[i];
  const remaining = n - i - 1;
  let cap = Math.min(PER_CUBE_CAP, TOTAL_BUDGET - usedTotal - PER_CUBE_RESERVE * remaining);
  if (cap < 0) cap = 0;
  if (cap === 0 && TOTAL_BUDGET - usedTotal > 0) cap = TOTAL_BUDGET - usedTotal;
  const text = readFileSync(`${INPUT_DIR}/${id}/cube.txt`, 'utf8').trim();
  const cube = fromFacelets(text);
  let moves: number[] = [];
  let used = 0;
  let aborted = false;
  if (cube === null) {
    console.error(`${id}: invalid cube`);
  } else {
    const res = solver.solve(cube, cap);
    moves = res.moves;
    used = res.used;
    aborted = res.aborted;
  }
  usedTotal += used;
  mkdirSync(`${OUTPUT_DIR}/${id}`, { recursive: true });
  writeFileSync(
    `${OUTPUT_DIR}/${id}/solution.txt`,
    moves.length > 0 ? moves.map(moveName).join(' ') + '\n' : '',
  );
  console.error(`${id}: moves=${moves.length} used=${used} aborted=${aborted}`);
}
