# Rubik's Cube Solver — make.fun bounty

[![make.fun](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/metano0206/rubiks-cube-solver-01-run-20261206/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/metano0206/rubiks-cube-solver-01-run-20261206/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)

A Kociemba two-phase Rubik's Cube solver, written in erasable TypeScript for
Node 22. It answers a set of 10 scrambled cubes in one run, searching with
IDA\* over pruning tables built at startup, and budgets the search by counted
node expansions — never by the wall clock — so two runs write byte-identical
output.

Entry for the make.fun bounty:
https://make.fun/bounty/rubiks-cube-solver-01-run-20261206

## Layout

- `main.ts` — driver: reads `/input/<id>/cube.txt`, writes
  `/output/<id>/solution.txt` for each of the 10 instances.
- `cube.ts` — cubie model, facelet parsing, coordinates and move tables.
- `solver.ts` — pruning tables, phase-2 tables and the IDA\* search.

## How it works

- Phase 1 drives the cube into the subgroup G1 (oriented corners and edges,
  slice edges in place), guided by the `flipSlice` and `twistSlice` pruning
  tables. Corner permutation is not tracked in phase 1; it is reconstructed
  at G1 states by replaying the phase-1 path.
- Phase 2 solves within G1 with the `cornerSlice` and `edgeSlice` pruning
  tables, memoised per G1 state. Its move tables are built by applying the
  ten phase-2 moves directly to G1 representatives.
- Budgets: 20,000,000 expansions per cube, 200,000,000 for the set, with a
  3,000,000 reserve per cube still to come. The search exhausts its budget on
  every cube and returns the best solution found so far.

## Practice score

667,388 on the kit practice set (house baseline 585,405), all 10 instances
answered, both executions byte-identical, about 16 s per run on this machine
against a 60 s wall budget.

## License

0BSD — see [LICENSE](LICENSE).
