import { parseArgs } from 'node:util';

import { fail, tryCatch } from '../functions/errorHandler.js';
import type { CommandFunc } from '../types.js';
import validator from '../validator.js';

/**
 * Runs the command named by the first CLI argument, taken from `commands` (`{ [commandName]: commandFunc }`), after
 * checking that the Bit CLI is installed. Failures are reported through `tryCatch`. A missing, unknown, or extra
 * argument fails with `usageHint`.
 */
export const runBitCommand = async (commands: Record<string, CommandFunc>, usageHint: string) => {
  await tryCatch(async () => {
    validator.validateBitInstalled();

    let positionals: string[];
    try {
      ({ positionals } = parseArgs({ allowPositionals: true }));
    } catch {
      fail(`Invalid arguments: ${process.argv.slice(2).join(' ')}\n  ${usageHint}`);
    }

    const [name, ...extra] = positionals;
    if (extra.length > 0) fail(`Too many arguments: ${positionals.join(' ')}\n  ${usageHint}`);
    if (name === undefined) fail(`Missing command.\n  ${usageHint}`);

    // Own keys only, so names like "toString" are unknown commands, not Object methods.
    const command = Object.hasOwn(commands, name) ? commands[name] : undefined;
    if (!command) fail(`Unknown command "${name}".\n  ${usageHint}`);

    await command();
  });
};
