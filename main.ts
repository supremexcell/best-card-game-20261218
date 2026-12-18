// EMBERFALL DUELS hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json with the kit's buildDossier, under the same
// caps the sealed scorer applies. Paths resolve from this file's
// own URL, never from the working directory, and the output
// directory itself is never deleted — only created and filled.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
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
  // The dossier text carries the full game sources, including the
  // 48-card gallery and nine-rival ladder in game/src/gallery.js;
  // measure its UTF-8 size against the 163,840-byte cap and confirm
  // the gallery roster survived into the handed-in text.
  const shotFiles = readdirSync(join(outputDir, 'screenshots')).sort();
  const parsed = JSON.parse(new TextDecoder().decode(dossier)) as { text?: string; images?: unknown[] };
  const textBytes = Buffer.byteLength(parsed.text ?? '', 'utf8');
  const galleryCards = (parsed.text?.match(/'wildfire-colossus'|'tide-oracle'|'obsidian-warden'|'cyclone-duelist'|'inferno-surge'|'undertow'|'quake-slam'|'crosswind'/g) ?? []).length;
  const bossPresent = (parsed.text ?? '').includes('Aurelia Voss');
  const expectedShots = ['1-cover.jpg', '2-title.jpg', '3-victory.jpg', '4-defeat.jpg'];
  const missingShots = expectedShots.filter((name) => !shotFiles.includes(name));
  // Weigh each screenshot against the 262,144-byte cap so an
  // oversize render is caught in the hand-in log, not at submission.
  const shotSizes = shotFiles.map((name) => ({ name, bytes: statSync(join(outputDir, 'screenshots', name)).size }));
  const oversizeShots = shotSizes.filter((s) => s.bytes > caps.screenshots.max_bytes);
  const shotTotal = shotSizes.reduce((sum, s) => sum + s.bytes, 0);
  // v3 renders every screenshot natively at the judge's 768x480
  // slot (the v2 1280x800 cover downscaled worse in the contact
  // sheet). Flag a cover that grows past 200,000 bytes: at native
  // size that means the JPEG quality crept up without buying
  // legibility, and the headroom under the 262,144 cap is the
  // safety margin worth keeping.
  const coverShot = shotSizes.find((s) => s.name === '1-cover.jpg');
  const coverHeavy = coverShot !== undefined && coverShot.bytes > 200000;
  console.log('EMBERFALL DUELS: dossier.json written (' + dossier.length + ' bytes, ' + shotFiles.length + ' screenshots).');
  console.log('EMBERFALL DUELS: dossier text ' + textBytes + ' bytes (cap 163840), v2 gallery cards referenced ' + galleryCards + ', final boss in text: ' + bossPresent + '.');
  console.log('EMBERFALL DUELS: screenshots [' + shotSizes.map((s) => s.name + ' ' + s.bytes + 'B').join(', ') + '], total ' + shotTotal + ' bytes' + (missingShots.length ? ' — MISSING: ' + missingShots.join(', ') : ' — full set present.'));
  if (textBytes > caps.text_max_bytes) console.error('EMBERFALL DUELS: dossier text is over the cap; trim game sources before submitting.');
  if (oversizeShots.length) console.error('EMBERFALL DUELS: oversize screenshots over 262144 bytes: ' + oversizeShots.map((s) => s.name).join(', ') + '; recompress before submitting.');
  if (coverHeavy) console.error('EMBERFALL DUELS: cover screenshot is ' + coverShot.bytes + ' bytes at native 768x480; recompress toward the v3 target under 200000 bytes before submitting.');
  if (missingShots.length) console.error('EMBERFALL DUELS: expected cover/title/victory/defeat screenshots; retake the missing shots before submitting.');
} catch (err) {
  if (err instanceof DossierError) {
    console.error('EMBERFALL DUELS: buildDossier refused this entry: ' + err.message);
    console.error('Check the caps: dossier text 163840 bytes, at most 4 screenshots of 262144 bytes, game/ within 993 entries and 48 MiB.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
