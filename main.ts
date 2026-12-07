// Riverside Cup — Street Soccer: entry point for make.fun.
//
// This is the program the grader runs (Node 22, standard library only). It
// hands the game in: it copies game/ and screenshots/ from this repository
// into the output directory and writes output/dossier.json with buildDossier
// from the kit's vendor/makefun-game.ts. Outside the grader, the
// MAKEFUN_OUTPUT_DIR environment variable stands in for /output, so
// `MAKEFUN_OUTPUT_DIR=out node main.ts` writes out/ locally.
//
// The dossier is built from the COPIED files, so the bytes the grader
// rebuilds from the repository match the bytes written here exactly.
// Building from the output (rather than the repository root) also proves
// the copy itself is complete: a missing file would fail here, not later.
// Written fresh for this entry (7 Dec 2026) from the kit's documented
// contract — copy game/ + screenshots/, buildDossier, write dossier.json.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The game and its four screenshots, copied whole into the output.
mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, "game"), join(outDir, "game"), { recursive: true });
cpSync(join(repoRoot, "screenshots"), join(outDir, "screenshots"), { recursive: true });

// The dossier text is capped at 160 KiB of source, per the kit's rules.
const dossier = buildDossier(outDir, { text_max_bytes: 163840 });
writeFileSync(join(outDir, "dossier.json"), dossier);

console.log(`wrote ${join(outDir, "dossier.json")} (${dossier.length} bytes)`);
