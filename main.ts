/**
 * KESTREL DUSK — make.fun entry point (Node 22+ erasable TypeScript).
 * Stages the offline browser game (game/) and 4 rendered captures (screenshots/)
 * into the output directory, then builds the canonical makefun/dossier/v1 manifest.
 */
import { cpSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, readGameTree } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = resolve(process.env.OUTPUT_DIR ?? '/output');

const GATE_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

function ensureDirectory(dirPath: string): void {
  const st = statSync(dirPath);
  if (!st.isDirectory()) {
    throw new Error(`Expected directory at ${dirPath}`);
  }
}

function stageSubdirectory(name: 'game' | 'screenshots'): void {
  const sourceDir = join(REPO_ROOT, name);
  const targetDir = join(OUTPUT_DIR, name);
  ensureDirectory(sourceDir);

  rmSync(targetDir, { recursive: true, force: true });
  cpSync(sourceDir, targetDir, { recursive: true });
}

function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });

  stageSubdirectory('game');
  stageSubdirectory('screenshots');

  const tree = readGameTree(join(OUTPUT_DIR, 'game'), {
    game_max_files: GATE_CAPS.game_max_files,
    game_max_bytes: GATE_CAPS.game_max_bytes,
  });

  const dossierBytes = buildDossier(OUTPUT_DIR, GATE_CAPS);
  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossierBytes);

  console.log(
    `[KESTREL DUSK] Staged ${tree.files.length} game files (${tree.totalBytes} bytes) and wrote ${dossierPath} (${dossierBytes.byteLength} bytes).`
  );
}

main();
