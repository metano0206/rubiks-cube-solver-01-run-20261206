// Kociemba two-phase solver: pruning tables, phase-2 tables built directly
// on G1 representatives, and the IDA* search. Written fresh from the design
// document (FOLLOWUP.md section 3).

import {
  applyMove,
  buildCpPerm18,
  buildEpPerm18,
  buildFlipQ,
  buildSliceQ,
  buildTwistQ,
  compose18,
  cornerPermOf,
  flipOf,
  moveFace,
  repG1,
  sliceEdgePermOf,
  sliceOf,
  twistOf,
  udEdgePermOf,
} from './cube.ts';
import type { Cubie } from './cube.ts';

// Phase-2 moves in 18-move numbering: U, U2, U', D, D2, D', R2, L2, F2, B2.
export const P2MOVES = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16];

export class Tables {
  twist18: Int32Array[];
  flip18: Int32Array[];
  slice18: Int32Array[];
  cpPerm18: number[][];
  epPerm18: number[][];
  // Phase-2 tables, indexed by move position 0..9 in P2MOVES order.
  cornerP2: Int32Array[];
  udP2: Int32Array[];
  sliceP2: Int32Array[];
  flipSlice: Int8Array;
  twistSlice: Int8Array;
  cornerSlice: Int8Array;
  edgeSlice: Int8Array;

  constructor() {
    this.twist18 = compose18(buildTwistQ());
    this.flip18 = compose18(buildFlipQ());
    this.slice18 = compose18(buildSliceQ());
    this.cpPerm18 = buildCpPerm18();
    this.epPerm18 = buildEpPerm18();
    const p2 = this.buildPhase2Tables();
    this.cornerP2 = p2.corner;
    this.udP2 = p2.ud;
    this.sliceP2 = p2.slice;
    this.flipSlice = buildPrune(2048, 495, this.flip18, this.slice18, 18);
    this.twistSlice = buildPrune(2187, 495, this.twist18, this.slice18, 18);
    this.cornerSlice = buildPrune(40320, 24, this.cornerP2, this.sliceP2, 10);
    this.edgeSlice = buildPrune(40320, 24, this.udP2, this.sliceP2, 10);
  }

  // Phase-2 tables are built by DIRECTLY applying each phase-2 move to G1
  // representatives. They are never composed from quarter-turn tables: the
  // R/L/F/B quarter turns leave G1, so intermediate coordinates would be
  // meaningless.
  private buildPhase2Tables(): { corner: Int32Array[]; ud: Int32Array[]; slice: Int32Array[] } {
    const corner: Int32Array[] = [];
    const ud: Int32Array[] = [];
    const slice: Int32Array[] = [];
    const cp = new Array(8);
    const co = new Array(8);
    const ep = new Array(12);
    const eo = new Array(12);
    for (let pi = 0; pi < 10; pi++) {
      const m = P2MOVES[pi];
      const ct = new Int32Array(40320);
      for (let v = 0; v < 40320; v++) {
        const c = repG1(v, 0, 0);
        applyMove(c, m, cp, co, ep, eo);
        ct[v] = cornerPermOf(c.cp);
      }
      corner.push(ct);
      const ut = new Int32Array(40320);
      for (let v = 0; v < 40320; v++) {
        const c = repG1(0, v, 0);
        applyMove(c, m, cp, co, ep, eo);
        ut[v] = udEdgePermOf(c.ep);
      }
      ud.push(ut);
      const st = new Int32Array(24);
      for (let v = 0; v < 24; v++) {
        const c = repG1(0, 0, v);
        applyMove(c, m, cp, co, ep, eo);
        st[v] = sliceEdgePermOf(c.ep);
      }
      slice.push(st);
    }
    return { corner, ud, slice };
  }
}

// Standard queue BFS from the solved state over the composite index
// c1 * n2 + c2. `t1`/`t2` are the per-move tables of the two coordinates.
export function buildPrune(
  n1: number, n2: number,
  t1: Int32Array[], t2: Int32Array[],
  moveCount: number,
): Int8Array {
  const size = n1 * n2;
  const dist = new Int8Array(size).fill(-1);
  dist[0] = 0;
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  queue[tail++] = 0;
  const base1: Int32Array[] = [];
  for (let mi = 0; mi < moveCount; mi++) {
    const b = new Int32Array(n1);
    for (let c = 0; c < n1; c++) b[c] = t1[mi][c] * n2;
    base1.push(b);
  }
  while (head < tail) {
    const idx = queue[head++];
    const d = dist[idx];
    const c1 = (idx / n2) | 0;
    const c2 = idx - c1 * n2;
    for (let mi = 0; mi < moveCount; mi++) {
      const nidx = base1[mi][c1] + t2[mi][c2];
      if (dist[nidx] < 0) {
        dist[nidx] = d + 1;
        queue[tail++] = nidx;
      }
    }
  }
  return dist;
}

// Allowed moves for a given previous face (prev = -1 means no previous
// move). Same-face moves are excluded, and after the second face of an
// opposite pair the first face is excluded too (the turns commute, so one
// order suffices): after D no U, after L no R, after B no F.
export function buildAllowedMoves(moves: number[]): number[][] {
  const out: number[][] = [];
  for (let prev = -1; prev <= 5; prev++) {
    const list: number[] = [];
    for (const m of moves) {
      const face = moveFace(m);
      if (face === prev) continue;
      if (prev === 3 && face === 0) continue;
      if (prev === 4 && face === 1) continue;
      if (prev === 5 && face === 2) continue;
      list.push(m);
    }
    out.push(list);
  }
  return out;
}

const ALL18: number[] = [];
for (let m = 0; m < 18; m++) ALL18.push(m);
const P2IDX: number[] = [];
for (let i = 0; i < 10; i++) P2IDX.push(i);

// Allowed lists indexed by prevFace + 1. Phase 2 lists hold positions
// 0..9 into P2MOVES.
export const ALLOWED1 = buildAllowedMoves(ALL18);
export const ALLOWED2 = buildAllowedMoves(P2IDX.map((i) => P2MOVES[i])).map((list) =>
  list.map((m) => P2MOVES.indexOf(m)),
);

export interface SolveResult {
  moves: number[];
  used: number;
  aborted: boolean;
}

interface MemoEntry {
  limit: number;
  best: number;
  path: number[];
}

export class Solver {
  private tables: Tables;

  constructor(tables: Tables) {
    this.tables = tables;
  }

  // Solve one cube within `budget` expansions (generated child moves, both
  // phases). The search normally exhausts its budget and returns the best
  // solution found so far; that is by design, not a failure.
  solve(cube: Cubie, budget: number): SolveResult {
    const t = this.tables;
    const twist18 = t.twist18;
    const flip18 = t.flip18;
    const slice18 = t.slice18;
    const cpPerm18 = t.cpPerm18;
    const epPerm18 = t.epPerm18;
    const cornerP2 = t.cornerP2;
    const udP2 = t.udP2;
    const sliceP2 = t.sliceP2;
    const flipSlice = t.flipSlice;
    const twistSlice = t.twistSlice;
    const cornerSlice = t.cornerSlice;
    const edgeSlice = t.edgeSlice;

    let used = 0;
    let aborted = false;
    let best = Infinity;
    let bestPath: number[] = [];
    let maxLen = 22;
    const p1: number[] = [];
    const memo = new Map<number, MemoEntry>();
    const startCp = cube.cp.slice();
    const startEp = cube.ep.slice();
    const scp = new Array(8);
    const sep = new Array(12);

    const phase2 = (cperm: number, epU: number, epS: number, maxD2: number): { len: number; path: number[] } | null => {
      const h2 = Math.max(cornerSlice[cperm * 24 + epS], edgeSlice[epU * 24 + epS]);
      const key = (cperm * 40320 + epU) * 24 + epS;
      const entry = memo.get(key);
      let start = h2;
      if (entry !== undefined) {
        if (entry.best >= 0) {
          if (entry.best <= maxD2) return { len: entry.best, path: entry.path };
          return null;
        }
        if (entry.limit >= maxD2) return null;
        start = Math.max(h2, entry.limit + 1);
      }
      if (h2 > maxD2) {
        memo.set(key, { limit: maxD2, best: -1, path: [] });
        return null;
      }
      for (let d2 = start; d2 <= maxD2; d2++) {
        const path: number[] = [];
        if (dfs2(0, d2, cperm, epU, epS, -1, path)) {
          memo.set(key, { limit: maxD2, best: d2, path });
          return { len: d2, path };
        }
        if (aborted) return null;
      }
      memo.set(key, { limit: maxD2, best: -1, path: [] });
      return null;
    };

    const dfs2 = (
      depth: number, target: number,
      cp: number, epU: number, epS: number,
      prevFace: number, path: number[],
    ): boolean => {
      if (aborted) return false;
      if (depth === target) return cp === 0 && epU === 0 && epS === 0;
      const rem = target - depth;
      const h2 = Math.max(cornerSlice[cp * 24 + epS], edgeSlice[epU * 24 + epS]);
      if (h2 > rem) return false;
      const moves = ALLOWED2[prevFace + 1];
      for (let k = 0; k < moves.length; k++) {
        const pi = moves[k];
        const m = P2MOVES[pi];
        used++;
        if (used >= budget) {
          aborted = true;
          return false;
        }
        path.push(m);
        if (dfs2(depth + 1, target, cornerP2[pi][cp], udP2[pi][epU], sliceP2[pi][epS], moveFace(m), path)) {
          return true;
        }
        path.pop();
        if (aborted) return false;
      }
      return false;
    };

    const dfs1 = (
      depth: number, target: number,
      twist: number, flip: number, slice: number,
      prevFace: number,
    ): void => {
      if (aborted) return;
      const rem = target - depth;
      const h = Math.max(flipSlice[flip * 495 + slice], twistSlice[twist * 495 + slice]);
      if (h > rem) return;
      if (twist === 0 && flip === 0 && slice === 0) {
        const maxD2 = (best === Infinity ? maxLen : best - 1) - depth;
        if (maxD2 >= 0) {
          // Corner permutation is not tracked during phase 1. Reconstruct
          // the G1 permutations by replaying the phase-1 path from the
          // scrambled cube's cp/ep through the permutation tables.
          let cp = startCp.slice();
          let ep = startEp.slice();
          for (const m of p1) {
            const permC = cpPerm18[m];
            const permE = epPerm18[m];
            for (let i = 0; i < 8; i++) scp[i] = cp[permC[i]];
            for (let i = 0; i < 8; i++) cp[i] = scp[i];
            for (let i = 0; i < 12; i++) sep[i] = ep[permE[i]];
            for (let i = 0; i < 12; i++) ep[i] = sep[i];
          }
          const cperm = cornerPermOf(cp);
          const epU = udEdgePermOf(ep);
          const epS = sliceEdgePermOf(ep);
          const r = phase2(cperm, epU, epS, maxD2);
          if (r !== null && depth + r.len < best) {
            best = depth + r.len;
            bestPath = p1.slice().concat(r.path);
          }
        }
      }
      if (depth >= target || depth >= best) return;
      const moves = ALLOWED1[prevFace + 1];
      for (let k = 0; k < moves.length; k++) {
        const m = moves[k];
        used++;
        if (used >= budget) {
          aborted = true;
          return;
        }
        p1.push(m);
        dfs1(depth + 1, target, twist18[m][twist], flip18[m][flip], slice18[m][slice], moveFace(m));
        p1.pop();
        if (aborted) return;
      }
    };

    const twist = twistOf(cube.co);
    const flip = flipOf(cube.eo);
    const slice = sliceOf(cube.ep);
    const h0 = Math.max(flipSlice[flip * 495 + slice], twistSlice[twist * 495 + slice]);

    // Outer loop (safety net): deepen the phase-1 target until a solution
    // is found, up to a 25-move total. Once a solution exists, the inner
    // loop keeps sweeping deeper phase-1 depths looking for a shorter one
    // until the budget runs out.
    while (best === Infinity && maxLen <= 25 && !aborted) {
      for (let d1 = h0; d1 <= Math.min(13, maxLen, best - 1); d1++) {
        dfs1(0, d1, twist, flip, slice, -1);
        if (aborted) break;
      }
      if (best === Infinity && !aborted) maxLen++;
    }

    return { moves: bestPath, used, aborted };
  }
}

