import { existsSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';

import { execCommand, fail, ROOT_PATH, runBitCommand, validator } from '@/utils/bit';

const LOCKFILE = join(ROOT_PATH, 'pnpm-lock.yaml');
const BACKUP_NAME = 'pnpm-lock.bk.local.yaml';
const BACKUP = join(ROOT_PATH, BACKUP_NAME);
const USAGE_HINT = 'Usage: pnpm bit:prepare | pnpm bit:finish';

/**
 * Asks whether to replace an existing backup. Returns true on y/yes; anything else (no terminal, Ctrl+D, Ctrl+C)
 * cancels `bit:prepare` by throwing.
 */
const confirmReplaceBackup = async () => {
  const createdAt = statSync(BACKUP).birthtime.toLocaleString('sv-SE');
  console.warn(`⚠ A lockfile backup already exists: ${BACKUP_NAME} (created ${createdAt}).`);

  if (readFileSync(LOCKFILE, 'utf8').includes('.bit_roots')) {
    console.warn('  The current pnpm-lock.yaml contains Bit data; replacing will lose the original lockfile.');
  }
  if (!process.stdin.isTTY) fail('bit:prepare cancelled. Nothing was changed.');

  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  let answer = '';
  try {
    answer = await prompt.question('  Replace it with a new backup? [y/N] ');
  } catch {
    console.info(); // the prompt was aborted mid-line (Ctrl+D / Ctrl+C): treated as "no"
  } finally {
    prompt.close();
  }

  if (['y', 'yes'].includes(answer.trim().toLowerCase())) return true;
  fail('bit:prepare cancelled. Nothing was changed.');
};

/**
 * Returns true when no backup exists or the owner confirms replacing it, otherwise throws.
 */
const validateBackupReplaceable = async () => {
  if (existsSync(BACKUP)) await confirmReplaceBackup();

  return true;
};

/**
 * Returns true when a backup exists to restore, otherwise throws.
 */
const validateBackupExists = () => {
  if (!existsSync(BACKUP))
    fail(`No lockfile backup found (${BACKUP_NAME}).\n  Run \`pnpm bit:prepare\` first; there is nothing to restore.`);

  return true;
};

/**
 * Opens the Bit stage: back up the lockfile, then `bit install`. Run with bit.cloud reachable.
 */
const prepare = async () => {
  await validator.validateBitCloudReachable();
  await validateBackupReplaceable();

  // Fresh file so its creation time is now: an in-place overwrite keeps the old time, and on macOS copyFileSync
  // (a clone) takes the lockfile's modification time instead.
  rmSync(BACKUP, { force: true });
  writeFileSync(BACKUP, readFileSync(LOCKFILE));
  console.info(`✔ Backed up pnpm-lock.yaml → ${BACKUP_NAME}`);

  execCommand('bit', ['install'], 'The backup is kept; run `pnpm bit:finish` to restore the original lockfile.');
  console.info('✔ Bit stage ready. Run `pnpm bit:finish` when you are done.');
};

/**
 * Closes the Bit stage: restore the lockfile from the backup (deleting it), then `pnpm install`.
 */
const finish = () => {
  validateBackupExists();

  // One rename replaces pnpm-lock.yaml and removes the backup.
  renameSync(BACKUP, LOCKFILE);
  console.info(`✔ Restored pnpm-lock.yaml from ${BACKUP_NAME} (backup deleted)`);

  execCommand('pnpm', ['install'], 'The lockfile is already restored; fix the problem, then run `pnpm install`.');
  console.info('✔ Bit stage finished. Back to normal work.');
};

await runBitCommand({ prepare, finish }, USAGE_HINT);
