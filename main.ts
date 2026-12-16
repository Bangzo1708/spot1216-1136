// Lantern Harbor — hand-in program (Node 22, standard library only).
//
// The entry is the static game in game/ (index.html plus its ES modules,
// playable offline in desktop Chrome) and the four screenshots in
// screenshots/. This program copies both into the output directory — /output
// in the grader, MAKEFUN_OUTPUT_DIR anywhere else — and writes dossier.json
// beside them with the vendored make.fun library, which is the summary the
// judge reads. Run it locally with:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// It writes the same bytes on every run: the copy is verbatim and the dossier
// is a pure function of the copied files.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The scorer's caps, mirrored so a local run refuses exactly what grading
// would refuse: at most 4 screenshots of 256 KiB, game/ within 993 entries
// and 48 MiB, paths within 1000 bytes, dossier text within 160 KiB.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy one entry folder into the output, if it exists. */
function handIn(folder: string): void {
  const from = join(root, folder);
  if (!existsSync(from)) return;
  cpSync(from, join(destination, folder), { recursive: true });
}

mkdirSync(destination, { recursive: true });
handIn("game");
mkdirSync(join(destination, "screenshots"), { recursive: true });
handIn("screenshots");

try {
  const dossier = buildDossier(destination, CAPS);
  writeFileSync(join(destination, "dossier.json"), dossier);
  const shotCount = readdirSync(join(destination, "screenshots"))
    .filter((name) => !name.startsWith(".")).length;
  console.log(
    `Lantern Harbor handed in: game/, ${shotCount} screenshots and ` +
    `dossier.json (${dossier.length} bytes) written to ${destination}.`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list the obvious problems in
  // full so one local run shows everything worth fixing before submitting.
  console.error(`No dossier written: ${err.message}`);
  for (const problem of obviousProblems()) console.error(`  ${problem}`);
  process.exitCode = 1;
}

/** Cheap structural checks over the output tree, for the refusal report. */
function obviousProblems(): string[] {
  const problems: string[] = [];
  const gameDir = join(destination, "game");
  if (!existsSync(join(gameDir, "index.html"))) {
    problems.push("game/index.html is missing (the page a browser opens)");
  }
  let entries = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      entries += 1;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) bytes += lstatSync(path).size;
      else problems.push(`game/ holds a link or special file at ${entry.name}`);
    }
  };
  if (existsSync(gameDir)) walk(gameDir);
  if (entries > 993) problems.push(`game/ has ${entries} files and directories (max 993)`);
  if (bytes > 50331648) problems.push(`game/ files come to ${bytes} bytes (max 50331648)`);
  const shotsDir = join(destination, "screenshots");
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith("."))
    : [];
  if (shots.length === 0) problems.push("screenshots/ holds no image (the first by name is the cover)");
  if (shots.length > 4) problems.push(`screenshots/ has ${shots.length} files (max 4)`);
  for (const name of shots) {
    const size = lstatSync(join(shotsDir, name)).size;
    if (size > 262144) problems.push(`screenshots/${name} is ${size} bytes (max 262144)`);
  }
  return problems;
}
