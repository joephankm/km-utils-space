import { spawnSync } from 'node:child_process';

// FUNCTIONS
import { fail } from '../functions/errorHandler.js';

// CONSTANTS & TYPES
import { ROOT_PATH } from '../constants.js';

/**
 * Runs a command in the repo root with its output shown, stops the process flow when it fails.
 */
export const execCommand = (command: string, args: string[], failureHint: string) => {
  const result = spawnSync(command, args, { cwd: ROOT_PATH, stdio: 'inherit' });

  if (result.error) {
    fail(`${command} ${args.join(' ')} could not start: ${result.error.message}\n  ${failureHint}`);
  }

  if (result.status !== 0) {
    const reason = result.signal ? `signal ${result.signal}` : `exit code ${result.status}`;
    fail(`${command} ${args.join(' ')} failed (${reason}).\n  ${failureHint}`);
  }
};
