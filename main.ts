// TRODDEN — the world has no roads until you walk them. Entry program for make.fun's
// "Make the best open world game" bounty (best-open-world-game-20261224-0000).
//
// The game: a 3D open upland written on raw WebGL2 (no library), in game/. Six regions, thirty places
// (six villages, twenty-four landmarks), two rivers with fords and three bridge sites, ten traveller
// types in rounded low-poly forms, weather and a day cycle, wind, steps and bells in WebAudio, a pony to
// ride, eighty tasks generated from the place data, and a save in localStorage. Where you walk, grass
// bends, wears to earth and becomes road; raising a cairn lifts the mist for good; villagers walk the
// paths you made, light them, bridge them and trade on them; the ending is a map of the roads you made.
//
// This program hands the game in: it copies game/ and screenshots/ to /output (or $MAKEFUN_OUTPUT_DIR)
// and writes /output/dossier.json with the kit's buildDossier, after checking the hand-in limits itself.
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, as the gate reads them.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every file under a directory, with its size: what the gate counts. */
function walk(dir: string, base = dir): { path: string; bytes: number }[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p, base) : [{ path: p.slice(base.length + 1), bytes: statSync(p).size }];
  });
}

/** The hand-in limits checked before copying, so a broken entry fails here with a reason, not at the gate. */
function precheck(): string[] {
  const problems: string[] = [];
  const game = walk(join(root, 'game'));
  if (!game.some((f) => f.path === 'index.html')) problems.push('game/index.html is missing');
  if (game.length > caps.game_max_files) problems.push(`game/ has ${game.length} files (cap ${caps.game_max_files})`);
  const shots = existsSync(join(root, 'screenshots')) ? walk(join(root, 'screenshots')).filter((f) => !f.path.startsWith('.')) : [];
  if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (3 or 4 wanted)`);
  for (const s of shots) if (s.bytes > caps.screenshots.max_bytes) problems.push(`screenshots/${s.path} is ${s.bytes} bytes (cap 262144)`);
  return problems;
}

const problems = precheck();
if (problems.length) {
  console.error(`main.ts: not handing in TRODDEN:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
mkdirSync(out, { recursive: true });
cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: TRODDEN handed in to ${out} (game/, screenshots/, dossier.json)`);
  // the judge reads the source in the dossier text: say so if any of it had to be left out
  const cut = /\[Cut at \d+ bytes: [^\]]*\]/.exec(JSON.parse(Buffer.from(dossier).toString('utf8')).text ?? '');
  if (cut) console.warn(`main.ts: dossier text ${cut[0]}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: buildDossier refused the entry: ${err.message}`);
  process.exitCode = 1;
}
