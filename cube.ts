// Cubie model and coordinate building blocks for the Kociemba two-phase
// solver. Written fresh from the design document (FOLLOWUP.md section 3).

export const FACES = 'URFDLB';

export interface Cubie {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];
}

export function solvedCubie(): Cubie {
  return {
    cp: [0, 1, 2, 3, 4, 5, 6, 7],
    co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}

export function cloneCubie(c: Cubie): Cubie {
  return { cp: c.cp.slice(), co: c.co.slice(), ep: c.ep.slice(), eo: c.eo.slice() };
}

export interface BasicMove {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];
}

// The six basic quarter turns, faces U R F D L B. These match the kit's
// program/generator/subject/cube.mjs BASIC tables.
export const BASIC: BasicMove[] = [
  {
    cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
  },
  {
    cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
  },
];

// Move number: face * 3 + power. Power 0 = clockwise quarter, 1 = half,
// 2 = counter-clockwise quarter.
export function moveName(m: number): string {
  return FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];
}

export function moveFace(m: number): number {
  return (m / 3) | 0;
}

// Apply one basic quarter turn of `face` to `c` in place. The scratch
// arrays are passed in so the search allocates nothing.
export function applyQuarter(
  c: Cubie, face: number,
  cp: number[], co: number[], ep: number[], eo: number[],
): void {
  const b = BASIC[face];
  for (let i = 0; i < 8; i++) {
    cp[i] = c.cp[b.cp[i]];
    co[i] = (c.co[b.cp[i]] + b.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[i] = c.ep[b.ep[i]];
    eo[i] = (c.eo[b.ep[i]] + b.eo[i]) % 2;
  }
  for (let i = 0; i < 8; i++) { c.cp[i] = cp[i]; c.co[i] = co[i]; }
  for (let i = 0; i < 12; i++) { c.ep[i] = ep[i]; c.eo[i] = eo[i]; }
}

// Apply move m (face*3+power) to `c` in place.
export function applyMove(
  c: Cubie, m: number,
  cp: number[], co: number[], ep: number[], eo: number[],
): void {
  const times = (m % 3) + 1;
  const face = (m / 3) | 0;
  for (let t = 0; t < times; t++) applyQuarter(c, face, cp, co, ep, eo);
}

// ---------------------------------------------------------------------------
// Facelet layout (Kociemba order, faces U R F D L B, 9 facelets each).
// ---------------------------------------------------------------------------

const f = (face: string, n: number): number => 9 * FACES.indexOf(face) + n - 1;

export const CORNER_FACELET: number[][] = [
  [f('U', 9), f('R', 1), f('F', 3)],
  [f('U', 7), f('F', 1), f('L', 3)],
  [f('U', 1), f('L', 1), f('B', 3)],
  [f('U', 3), f('B', 1), f('R', 3)],
  [f('D', 3), f('F', 9), f('R', 7)],
  [f('D', 1), f('L', 9), f('F', 7)],
  [f('D', 7), f('B', 9), f('L', 7)],
  [f('D', 9), f('R', 9), f('B', 7)],
];

export const EDGE_FACELET: number[][] = [
  [f('U', 6), f('R', 2)],
  [f('U', 8), f('F', 2)],
  [f('U', 4), f('L', 2)],
  [f('U', 2), f('B', 2)],
  [f('D', 6), f('R', 8)],
  [f('D', 2), f('F', 8)],
  [f('D', 4), f('L', 8)],
  [f('D', 8), f('B', 8)],
  [f('F', 6), f('R', 4)],
  [f('F', 4), f('L', 6)],
  [f('B', 6), f('L', 4)],
  [f('B', 4), f('R', 6)],
];

export const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
export const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

// Parse a 54-letter facelet string into a cubie, or null when invalid.
// A string is accepted only when re-encoding the cubie reproduces it.
export function fromFacelets(s: string): Cubie | null {
  if (!/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) {
    if (s[9 * i + 4] !== FACES[i]) return null;
  }
  const cube = solvedCubie();
  const seenC = new Array(8).fill(false);
  for (let pos = 0; pos < 8; pos++) {
    const fl = CORNER_FACELET[pos];
    let ori = -1;
    for (let o = 0; o < 3; o++) {
      const ch = s[fl[o]];
      if (ch === 'U' || ch === 'D') { ori = o; break; }
    }
    if (ori < 0) return null;
    let key = '';
    for (let k = 0; k < 3; k++) key += s[fl[(ori + k) % 3]];
    const id = CORNER_COLOR.indexOf(key);
    if (id < 0 || seenC[id]) return null;
    seenC[id] = true;
    cube.cp[pos] = id;
    cube.co[pos] = ori;
  }
  const seenE = new Array(12).fill(false);
  for (let pos = 0; pos < 12; pos++) {
    const fl = EDGE_FACELET[pos];
    const fwd = s[fl[0]] + s[fl[1]];
    const rev = s[fl[1]] + s[fl[0]];
    let id = EDGE_COLOR.indexOf(fwd);
    let ori = 0;
    if (id < 0) {
      id = EDGE_COLOR.indexOf(rev);
      ori = 1;
    }
    if (id < 0 || seenE[id]) return null;
    seenE[id] = true;
    cube.ep[pos] = id;
    cube.eo[pos] = ori;
  }
  if (toFacelets(cube) !== s) return null;
  return cube;
}

export function toFacelets(cube: Cubie): string {
  const out: string[] = new Array(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
  for (let i = 0; i < 8; i++) {
    const fl = CORNER_FACELET[i];
    const col = CORNER_COLOR[cube.cp[i]];
    for (let n = 0; n < 3; n++) out[fl[(n + cube.co[i]) % 3]] = col[n];
  }
  for (let i = 0; i < 12; i++) {
    const fl = EDGE_FACELET[i];
    const col = EDGE_COLOR[cube.ep[i]];
    out[fl[0]] = col[cube.eo[i]];
    out[fl[1]] = col[1 - cube.eo[i]];
  }
  return out.join('');
}

// ---------------------------------------------------------------------------
// Coordinates (all 0 in the solved state).
// ---------------------------------------------------------------------------

export function twistOf(co: number[]): number {
  let v = 0;
  for (let i = 6; i >= 0; i--) v = v * 3 + co[i];
  return v;
}

export function flipOf(eo: number[]): number {
  let v = 0;
  for (let i = 10; i >= 0; i--) v = v * 2 + eo[i];
  return v;
}

export const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];

// Binomial coefficients C[n][k] for n <= 12.
export const BINOM: number[][] = [];
for (let n = 0; n <= 12; n++) {
  const row: number[] = [];
  for (let k = 0; k <= 12; k++) {
    if (k === 0 || k === n) row.push(1);
    else if (k > n) row.push(0);
    else row.push(BINOM[n - 1][k - 1] + BINOM[n - 1][k]);
  }
  BINOM.push(row);
}

// Slice coordinate: 494 - rank, where rank = sum of binom(pos[k], k+1)
// over the 4 sorted positions of the slice edges (ep[i] >= 8).
export function sliceOf(ep: number[]): number {
  const pos: number[] = [];
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) pos.push(i);
  let rank = 0;
  for (let k = 0; k < 4; k++) rank += BINOM[pos[k]][k + 1];
  return 494 - rank;
}

// Lehmer code of a permutation.
export function permCode(p: number[]): number {
  let code = 0;
  const n = p.length;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (p[j] < p[i]) smaller++;
    code = code * (n - i) + smaller;
  }
  return code;
}

export function cornerPermOf(cp: number[]): number {
  return permCode(cp);
}

export function udEdgePermOf(ep: number[]): number {
  return permCode(ep.slice(0, 8));
}

export function sliceEdgePermOf(ep: number[]): number {
  return permCode(ep.slice(8).map((x) => x - 8));
}

// ---------------------------------------------------------------------------
// Representatives (inverse maps, built from the solved cubie).
// ---------------------------------------------------------------------------

export function unrankPerm(code: number, n: number): number[] {
  const avail: number[] = [];
  for (let i = 0; i < n; i++) avail.push(i);
  const out: number[] = [];
  let c = code;
  for (let i = n; i >= 1; i--) {
    const fac = FACT[i - 1];
    const idx = (c / fac) | 0;
    c = c % fac;
    out.push(avail.splice(idx, 1)[0]);
  }
  return out;
}

// All 8-permutations in Lehmer order, and all 4-permutations.
export const PERM8: number[][] = [];
for (let i = 0; i < 40320; i++) PERM8.push(unrankPerm(i, 8));
export const PERM4: number[][] = [];
for (let i = 0; i < 24; i++) PERM4.push(unrankPerm(i, 4));

export function repTwist(t: number): Cubie {
  const cube = solvedCubie();
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    cube.co[i] = t % 3;
    sum += cube.co[i];
    t = (t / 3) | 0;
  }
  cube.co[7] = (3 - (sum % 3)) % 3;
  return cube;
}

export function repFlip(fl: number): Cubie {
  const cube = solvedCubie();
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    cube.eo[i] = fl % 2;
    sum += cube.eo[i];
    fl = (fl / 2) | 0;
  }
  cube.eo[11] = sum % 2;
  return cube;
}

export function repSlice(s: number): Cubie {
  const cube = solvedCubie();
  let rank = 494 - s;
  const pos = [0, 0, 0, 0];
  for (let k = 3; k >= 0; k--) {
    let p = k;
    while (p + 1 <= 11 && BINOM[p + 1][k + 1] <= rank) p++;
    pos[k] = p;
    rank -= BINOM[p][k + 1];
  }
  let sliceIdx = 0;
  let ud = 0;
  for (let i = 0; i < 12; i++) {
    if (pos.indexOf(i) >= 0) cube.ep[i] = 8 + sliceIdx++;
    else cube.ep[i] = ud++;
  }
  return cube;
}

export function repCornerPerm(cperm: number): Cubie {
  const cube = solvedCubie();
  cube.cp = PERM8[cperm].slice();
  return cube;
}

export function repUDEdgePerm(epU: number): Cubie {
  const cube = solvedCubie();
  cube.ep = PERM8[epU].slice().concat([8, 9, 10, 11]);
  return cube;
}

export function repSliceEdgePerm(epS: number): Cubie {
  const cube = solvedCubie();
  const sl = PERM4[epS];
  for (let i = 0; i < 4; i++) cube.ep[8 + i] = 8 + sl[i];
  return cube;
}

// A G1 representative: corner perm, UD edge perm, slice edge perm, with
// twist 0, flip 0 and the slice edges in the slice (ep >= 8 at 8..11).
export function repG1(cperm: number, epU: number, epS: number): Cubie {
  const cube = solvedCubie();
  cube.cp = PERM8[cperm].slice();
  const ud = PERM8[epU];
  const sl = PERM4[epS];
  for (let i = 0; i < 8; i++) cube.ep[i] = ud[i];
  for (let i = 0; i < 4; i++) cube.ep[8 + i] = 8 + sl[i];
  return cube;
}

// ---------------------------------------------------------------------------
// Move tables.
// ---------------------------------------------------------------------------

// Quarter-turn coordinate tables: one table per face, mapping the old
// coordinate value to the value after that face's quarter turn.
function buildQuarterCoord(
  n: number,
  rep: (v: number) => Cubie,
  read: (c: Cubie) => number,
): Int32Array[] {
  const tables: Int32Array[] = [];
  const cp = new Array(8);
  const co = new Array(8);
  const ep = new Array(12);
  const eo = new Array(12);
  for (let face = 0; face < 6; face++) {
    const t = new Int32Array(n);
    for (let v = 0; v < n; v++) {
      const c = rep(v);
      applyQuarter(c, face, cp, co, ep, eo);
      t[v] = read(c);
    }
    tables.push(t);
  }
  return tables;
}

export function buildTwistQ(): Int32Array[] {
  return buildQuarterCoord(2187, repTwist, (c) => twistOf(c.co));
}

export function buildFlipQ(): Int32Array[] {
  return buildQuarterCoord(2048, repFlip, (c) => flipOf(c.eo));
}

export function buildSliceQ(): Int32Array[] {
  return buildQuarterCoord(495, repSlice, (c) => sliceOf(c.ep));
}

// Compose quarter-turn tables into the 18-move tables: index face*3+power,
// half = quarter twice, counter-quarter = quarter three times.
export function compose18(q: Int32Array[]): Int32Array[] {
  const out: Int32Array[] = [];
  const n = q[0].length;
  for (let face = 0; face < 6; face++) {
    const qq = q[face];
    const half = new Int32Array(n);
    const ccw = new Int32Array(n);
    for (let c = 0; c < n; c++) half[c] = qq[qq[c]];
    for (let c = 0; c < n; c++) ccw[c] = qq[half[c]];
    out.push(qq, half, ccw);
  }
  return out;
}

// Same composition for the cubie permutation arrays of the BASIC tables.
export function composePerm18(q: number[][]): number[][] {
  const out: number[][] = [];
  for (let face = 0; face < 6; face++) {
    const qq = q[face];
    const n = qq.length;
    const half = new Array(n);
    const ccw = new Array(n);
    for (let i = 0; i < n; i++) half[i] = qq[qq[i]];
    for (let i = 0; i < n; i++) ccw[i] = qq[half[i]];
    out.push(qq, half, ccw);
  }
  return out;
}

export function buildCpPerm18(): number[][] {
  return composePerm18(BASIC.map((b) => b.cp));
}

export function buildEpPerm18(): number[][] {
  return composePerm18(BASIC.map((b) => b.ep));
}

