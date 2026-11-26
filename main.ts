// Ember Archipelago — a golden-hour flight game for the make.fun Best Flight Game bounty.
// You fly the twin-prop Cendrawasih-7 as pilot Arun "Ember" over a volcanic archipelago at
// sunset: sea glitter, low green islands, one fogged volcano on the horizon. Six sorties — ring
// runs, island landings, a supply drop, a rescue, a night patrol and a landing against a closing
// storm front — with fuel, hull and a G-limit turning each flight into decisions, plus a full
// cockpit (8 gauges, switches, yoke), branched lightning in the dark storm, and a campaign map
// with stars and an S-grade debrief. The game itself is plain static files under game/ (an
// offline Three.js app: game/index.html plus ES modules, no library fetched from the network and
// no network request at all), and the four screenshots in screenshots/ show it running: chase
// view, cockpit landing, storm drop and campaign map. The first screenshot by name is the cover.
//
// This file is only the hand-in: it copies game/ and screenshots/ from beside itself into the
// output folder and writes output/dossier.json, the summary the judge reads, using the vendored
// make.fun library. Run it locally with `node serve.ts` first and open http://localhost:8080 to
// play. Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// --- Hand-in preflight, written for this entry -------------------------------------------
// Fail fast with a readable message instead of handing in a broken bundle, and print a short
// summary of what is being handed in so a bad run is obvious in the log before the dossier is
// built. Nothing here touches the files that get copied or the dossier's bytes.

function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    total += statSync(path).isDirectory() ? countFiles(path) : 1;
  }
  return total;
}

function countSorties(): number {
  // The campaign lives in game/src/flight.js as one MISSIONS entry per sortie, each opening
  // with "{ id: N," at the start of its line. Counting those lines keeps this log honest if a
  // sortie is ever added or cut, instead of hard-coding the number here.
  const flight = readFileSync(join(here, 'game', 'src', 'flight.js'), 'utf8');
  return (flight.match(/^\s*\{\s*id:\s*\d+,/gm) ?? []).length;
}

function listScreenshots(): string[] {
  const dir = join(here, 'screenshots');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort();
}

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const entrypoint = join(here, 'game', 'index.html');
if (!existsSync(entrypoint)) {
  throw new Error(`Ember Archipelago hand-in aborted: ${entrypoint} is missing, nothing to hand in.`);
}
const shots = listScreenshots();
if (shots.length === 0 || shots.length > 4) {
  console.warn(`[ember] warning: ${shots.length} screenshot(s) found, the competition wants 1-4.`);
}
console.log(
  `[ember] handing in Ember Archipelago — ${countSorties()} sorties, ` +
  `${countFiles(join(here, 'game'))} files in game/, ${shots.length} screenshot(s) ` +
  `(${shots[0] ?? 'none'} is the cover) → ${out}`,
);

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's caps, passed through to buildDossier: at most 4 screenshots, each at most
// 256 KiB; at most 993 files in game/, 48 MiB of game files in all, and no path under game/
// longer than 1000 bytes. text_max_bytes only shapes the dossier text; the rest refuse an
// entry the scorer itself would refuse.
const dossierPath = join(out, 'dossier.json');
writeFileSync(
  dossierPath,
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
console.log(`[ember] dossier written: ${statSync(dossierPath).size} bytes → ${dossierPath}`);
