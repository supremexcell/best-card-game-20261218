// EMBERFALL DUELS hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json with the kit's buildDossier, under the same
// caps the sealed scorer applies. Paths resolve from this file's
// own URL, never from the working directory, and the output
// directory itself is never deleted — only created and filled.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });

const shotsSource = join(repoRoot, 'screenshots');
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(shotsSource)) {
  cpSync(shotsSource, join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  // Report what was handed in alongside the dossier size, so a local
  // run shows at a glance that the screenshots actually copied over.
  const shotCount = readdirSync(join(outputDir, 'screenshots')).length;
  console.log('EMBERFALL DUELS: dossier.json written (' + dossier.length + ' bytes, ' + shotCount + ' screenshots).');
} catch (err) {
  if (err instanceof DossierError) {
    console.error('EMBERFALL DUELS: buildDossier refused this entry: ' + err.message);
    console.error('Check the caps: dossier text 163840 bytes, at most 4 screenshots of 262144 bytes, game/ within 993 entries and 48 MiB.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
