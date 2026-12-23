import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';

const ROOT = join(import.meta.dirname, '../..');
const LOCKFILE = join(ROOT, 'pnpm-lock.yaml');
const BACKUP_NAME = 'pnpm-lock.bk.local.yaml';
const BACKUP = join(ROOT, BACKUP_NAME);
const REGISTRY_URL = 'https://node-registry.bit.cloud/';
const REACH_TIMEOUT_MS = 10_000;
const USAGE_HINT = 'Usage: pnpm bit:prepare | pnpm bit:finish';

/**
 * Expected failure: printed as a short message, never with a stack trace.
 */
class BitProcessError extends Error {}

/**
 * Runs a command in the repo root with its output shown; stops the process flow when it fails.
 */
const execCommand = (command: string, args: string[], failureHint: string) => {
  const result = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit' });

  if (result.error) {
    throw new BitProcessError(
      `${command} ${args.join(' ')} could not start: ${result.error.message}\n  ${failureHint}`
    );
  }

  if (result.status !== 0) {
    const reason = result.signal ? `signal ${result.signal}` : `exit code ${result.status}`;
    throw new BitProcessError(`${command} ${args.join(' ')} failed (${reason}).\n  ${failureHint}`);
  }
};

/**
 * The Bit stage is owner-only: returns true when the Bit CLI runs, otherwise throws.
 */
const verifyBitInstalled = (): true => {
  const { error } = spawnSync('bit', ['--version'], { stdio: 'ignore' });

  if (error) {
    if ('code' in error && error.code === 'ENOENT') {
      throw new BitProcessError(
        'Bit is not installed on this machine.\n' +
          '  The Bit stage is only for publishing Bit components (owner only).\n' +
          '  For normal work you only need: pnpm install'
      );
    } else {
      throw new BitProcessError(`Could not run bit: ${error.message}`);
    }
  }

  return true;
};

/**
 * Returns true when bit.cloud answers 2xx, otherwise throws. Network errors, timeouts, and blocked responses
 * (e.g. 403) all count as unreachable.
 */
const validateBitCloudReachable = async (): Promise<true> => {
  console.info('Checking bit.cloud…');

  try {
    const response = await fetch(REGISTRY_URL, { signal: AbortSignal.timeout(REACH_TIMEOUT_MS) });
    await response.body?.cancel();
    if (response.ok) return true;
  } catch {
    // unreachable: reported below
  }

  throw new BitProcessError(`bit.cloud is not reachable (${REGISTRY_URL}).\n  Nothing was changed.`);
};

/**
 * Asks whether to replace an existing backup. Returns true on y/yes; anything else (no terminal, Ctrl+D, Ctrl+C)
 * cancels `bit:prepare` by throwing.
 */
const confirmReplaceBackup = async (): Promise<true> => {
  const createdAt = statSync(BACKUP).birthtime.toLocaleString('sv-SE');
  console.warn(`⚠ A lockfile backup already exists: ${BACKUP_NAME} (created ${createdAt}).`);

  if (readFileSync(LOCKFILE, 'utf8').includes('.bit_roots')) {
    console.warn('  The current pnpm-lock.yaml contains Bit data; replacing will lose the original lockfile.');
  }
  if (!process.stdin.isTTY) throw new BitProcessError('bit:prepare cancelled. Nothing was changed.');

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
  throw new BitProcessError('bit:prepare cancelled. Nothing was changed.');
};

/**
 * Returns true when no backup exists or the owner confirms replacing it, otherwise throws.
 */
const validateBackupReplaceable = async (): Promise<true> => {
  if (existsSync(BACKUP)) await confirmReplaceBackup();

  return true;
};

/**
 * Returns true when a backup exists to restore, otherwise throws.
 */
const validateBackupExists = (): true => {
  if (!existsSync(BACKUP))
    throw new BitProcessError(
      `No lockfile backup found (${BACKUP_NAME}).\n  Run \`pnpm bit:prepare\` first; there is nothing to restore.`
    );

  return true;
};

/**
 * Opens the Bit stage: back up the lockfile, then `bit install`. Run with bit.cloud reachable.
 */
const prepareCommand = async () => {
  await validateBitCloudReachable();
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
const finishCommand = () => {
  validateBackupExists();

  // One rename replaces pnpm-lock.yaml and removes the backup.
  renameSync(BACKUP, LOCKFILE);
  console.info(`✔ Restored pnpm-lock.yaml from ${BACKUP_NAME} (backup deleted)`);

  execCommand('pnpm', ['install'], 'The lockfile is already restored; fix the problem, then run `pnpm install`.');
  console.info('✔ Bit stage finished. Back to normal work.');
};

try {
  verifyBitInstalled();

  let positionals: string[];
  try {
    ({ positionals } = parseArgs({ allowPositionals: true }));
  } catch {
    throw new BitProcessError(`Invalid arguments: ${process.argv.slice(2).join(' ')}\n  ${USAGE_HINT}`);
  }

  const [command, ...extra] = positionals;
  if (extra.length > 0) {
    throw new BitProcessError(`Too many arguments: ${positionals.join(' ')}\n  ${USAGE_HINT}`);
  }

  switch (command) {
    case 'prepare':
      await prepareCommand();
      break;

    case 'finish':
      finishCommand();
      break;

    case undefined:
      throw new BitProcessError(`Missing command.\n  ${USAGE_HINT}`);

    default:
      throw new BitProcessError(`Unknown command "${command}".\n  ${USAGE_HINT}`);
  }
} catch (error) {
  if (error instanceof BitProcessError) console.error(`✖ ${error.message}`);
  else console.error(`✖ Unexpected error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
