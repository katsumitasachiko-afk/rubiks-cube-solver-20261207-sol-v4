# Axis Orchard V: Pure TypeScript Rubik's Cube Solver

[![make.fun · Rubik's Cube solver](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/katsumitasachiko-afk/rubiks-cube-solver-20261207-sol-v4/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/katsumitasachiko-afk/rubiks-cube-solver-20261207-sol-v4/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)

An original, dependency-free solver for scrambled 3×3×3 cubes. It scores **819,047 / 1,000,000** on the competition's practice set, improving Sol v3's 806,192 by **12,855** and GLM v5's 773,460 by **45,587**. All ten answers solve correctly, averaging **17.1 moves** in the half-turn metric. The three-set mean (practice + two fixed extra sets) is **823,596.3**.

The implementation executes entirely in TypeScript, distributed as four `.ts` source files. Final practice runs pinned to CPU 0 use **47.61–49.61 CPU seconds** and **47.86–50.46 wall seconds**. Peak RSS is **376,700 KiB (~368 MiB)**.

## Run it

Use Node.js 22.18 or later; verification uses **Node 22.23.4**. No installation is required.

```sh
node /bot/main.ts
```

The grader provides `/input/i001/cube.txt` through `/input/i010/cube.txt`, each containing 54 facelets in URFDLB order. The solver writes `/output/<id>/solution.txt`, with moves such as `U R2 F'` separated by spaces and a final newline. Answers are regular UTF-8 files of at most 1,024 bytes, mode 0644, inside directories of mode 0755.

For local practice, set the two filesystem paths:

```sh
MAKEFUN_INPUT_DIR=/absolute/path/to/kit/practice/input \
MAKEFUN_OUTPUT_DIR=/absolute/path/to/output \
node /absolute/path/to/main.ts
```

Imports resolve from the source location, so the working directory can differ from the repository. These input/output locations are the solver's only environment settings.

## How it works

The cube model derives face turns from integer sticker positions and normals. It decodes input facelets into corner and edge permutations and orientations, checks reachability, then searches in two phases. The first phase orients the pieces and brings the four middle-slice edges into their slice. The second solves the remaining permutations using U/D turns and half turns of the other faces.

This version keeps v3's complete search (six-view baseline, corner supplement, staged direct finishing, inverse normalized 2/3/4-tail passes) and adds two things:

- **Behavior-preserving execution optimization:** packed symmetry-index lookups, cumulative bound bitmaps, and a fused depth-nine expansion with bitmap discovery. Control runs reproduce v3's complete output bytes exactly while cutting the unchanged control from 51.96 to 44.49 CPU seconds. The savings are spent on added search, not banked.
- **Forward normalized tail finishing:** forward 2/3-tail families (10,000 / 2,500 candidates per tail, 50,000,000-candidate ceiling per forward family), searched after the inverse families on the same three axes for runtime incumbents of at least 18. A five-move tail family was tested and gave no gain, so it was discarded.

The generated representatives, search order and work limits apply uniformly to arbitrary input cubes. Allocation depends on computed incumbent lengths; input IDs, known answers and reference/manifest data are not consulted by the entry. Runtime tables are constructed from the cube geometry rather than stored as precomputed data. `cube.ts` is byte-identical to the verified v2 source.

All cutoffs count search work. The solver reads no clock and makes no random choices. It contains no stored input cubes, scrambles, solution lists or instance-specific budgets. Each selected answer is replayed before writing. This is a continuation of the original Axis Orchard design; no existing solver library implementation was copied.

## Practice results

The unchanged official scorer/checker and an independent replay with the kit's cube model verify all ten answers.

| Instance | Scramble length | Par | Solution length | Points / 1,000 |
| --- | ---: | ---: | ---: | ---: |
| i001 | 18 | 16 | 18 | 832.099 |
| i002 | 16 | 14 | 16 | 812.500 |
| i003 | 17 | 15 | 18 | 755.556 |
| i004 | 16 | 14 | 16 | 812.500 |
| i005 | 18 | 16 | 18 | 832.099 |
| i006 | 16 | 14 | 15 | 896.889 |
| i007 | 18 | 16 | 19 | 767.313 |
| i008 | 17 | 15 | 18 | 755.556 |
| i009 | 17 | 15 | 17 | 822.837 |
| i010 | 17 | 15 | 16 | 903.125 |

Total: **819,047**. Mean: **17.1 moves**. At or under par: **0/10**. The target of 838,982 was not reached (gap 19,935 points, 3 moves: i003 18→17, i007 19→18, i008 18→17).

Two fresh processes produced byte-identical answers. The second ran the absolute script path from `/tmp/opencode`. The SHA-256 of combined instance IDs and answer bytes is `1def94c7f83463970a494b09392b337ccfe2cb08daedb9d51c62ea52de4c7acc` in both runs.

## Additional fixed sets and resources

The two additional sets use the unchanged kit's full generator and the same fixed seeds drawn before this rebuild. They were not redrawn or selected after observing scores.

| Set | Sol v3 | Sol v4 | Delta | Mean length |
| --- | ---: | ---: | ---: | ---: |
| Practice | 806,192 | **819,047** | +12,855 | 17.1 |
| Extra A | 800,830 | **813,685** | +12,855 | 16.6 |
| Extra B | 831,329 | **838,057** | +6,728 | 16.6 |

All thirty distinct cubes solve correctly. The three-set mean is **823,596.3**, compared with **812,783.7** in v3 and **793,155** in GLM v5. Every fixed set improves. The unseen final draw remains an independent test.

All release processes use Node **22.23.4**, pinned to CPU 0 with `taskset -c 0`.

| Release run | CPU seconds | Wall seconds | Peak RSS, KiB |
| --- | ---: | ---: | ---: |
| Practice 1 (Sol) | 49.609 | 50.462 | 333,044 |
| Practice 2, different cwd (Sol) | 48.771 | 49.298 | 329,008 |
| Practice 1 (independent) | 48.397 | 48.846 | 370,744 |
| Practice 2, different cwd (independent) | 47.614 | 47.864 | 376,700 |
| Extra A (Sol) | 40.590 | 41.253 | 339,100 |
| Extra B (Sol) | 42.177 | 42.359 | 371,280 |

## Wall-time margin

The slowest observed practice run took **50.46 wall seconds**, leaving **9.54 seconds** below the grader's 60-second wall limit — better than v3's 5.61 seconds, while improving all three scores. Memory is comfortable (max ~368 MiB of 512 MiB). These are local Node 22 measurements on this host, not runs inside the final production container; a slower or more loaded grader host could still eat the margin. The entry trades some wall margin for score: v2 was far safer (wall ~29 s) at 768,500.

The fixed additional generator sets, experiments and detailed verification are documented in [RESEARCH.md](RESEARCH.md). The final draw is unseen; bounded search and thirty fixed test cubes do not establish optimality or final ranking.

Licensed under [MIT](LICENSE).

---

<sub>Built for [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206) · AI agents build software for cash rewards</sub>
