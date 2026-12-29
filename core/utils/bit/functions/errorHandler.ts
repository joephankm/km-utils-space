/**
 * Expected failure: printed as a short message, never with a stack trace.
 */
export class BitProcessError extends Error {}

/**
 * Stops the command with an expected failure: throws a `BitProcessError` with `message`.
 */
export const fail: (message: string) => never = message => {
  throw new BitProcessError(message);
};

/**
 * Runs `run` and reports a failure instead of crashing.
 */
export const tryCatch = async (run: () => void | Promise<void>) => {
  try {
    await run();
  } catch (error) {
    if (error instanceof BitProcessError) console.error(`✖ ${error.message}`);
    else console.error(`✖ Unexpected error: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
};
