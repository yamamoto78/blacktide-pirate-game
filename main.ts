// Blacktide — A Pirate's Fortune: the hand-in.
// Node 22, standard library only. It copies game/ and screenshots/ from
// this repository into the output directory and writes the dossier the
// gate checks, with buildDossier from vendor/makefun-game.ts.
//
// Run it from anywhere: every path is resolved from this file, never from
// the working directory. The output directory itself is never removed —
// only its contents are cleared, since the grader mounts it. The run is
// deterministic: the same repository writes the same bytes every time.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The grader hands the game in to /output; outside it, MAKEFUN_OUTPUT_DIR
// stands in for /output, so the entry can be checked locally.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Everything below is resolved from this file, so the working directory
// never matters.
const repoRoot = dirname(fileURLToPath(import.meta.url));
const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');

/** Clear the contents of a directory without removing the directory. */
function clearContents(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

/** Count files and bytes under a directory, for the run summary. */
function countTree(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const walk = (path: string): void => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        files += 1;
        bytes += statSync(full).size;
      }
    }
  };
  walk(dir);
  return { files, bytes };
}

function main(): void {
  if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) {
    throw new Error(`game/ is missing beside main.ts: ${gameDir}`);
  }
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    throw new Error(`screenshots/ is missing beside main.ts: ${shotsDir}`);
  }
  const shotCount = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).length;
  if (shotCount < 3 || shotCount > 4) {
    throw new Error(`screenshots/ must hold 3 or 4 images, found ${shotCount}`);
  }

  // Fresh output: clear what a previous run left, keep the directory.
  clearContents(outputDir);
  mkdirSync(join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });

  // The game and its screenshots, copied whole.
  cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

  // The dossier, byte for byte what the gate's library writes from them.
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);

  const game = countTree(join(outputDir, 'game'));
  const shots = countTree(join(outputDir, 'screenshots'));
  console.log(`Blacktide handed in to ${outputDir}`);
  console.log(`  game/: ${game.files} files, ${game.bytes} bytes`);
  console.log(`  screenshots/: ${shots.files} files, ${shots.bytes} bytes`);
  console.log(`  dossier.json: ${dossier.length} bytes`);
}

main();
