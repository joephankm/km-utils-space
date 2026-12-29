import { spawnSync } from 'node:child_process';

import { REACH_TIMEOUT_MS, REGISTRY_URL } from './constants.js';
import { fail } from './functions/errorHandler.js';

const validator = {
  /**
   * Returns true when the Bit CLI runs, otherwise throws.
   */
  validateBitInstalled() {
    const { error } = spawnSync('bit', ['--version'], { stdio: 'ignore' });

    if (error) {
      if ('code' in error && error.code === 'ENOENT') {
        fail('Bit is not installed on this machine.');
      } else {
        fail(`Could not run bit: ${error.message}`);
      }
    }

    return true;
  },

  /**
   * Returns true when bit.cloud answers 2xx, otherwise throws. Network errors, timeouts, and blocked responses
   * (e.g. 403) all count as unreachable.
   */
  async validateBitCloudReachable() {
    console.info('Checking bit.cloud…');

    try {
      const response = await fetch(REGISTRY_URL, { signal: AbortSignal.timeout(REACH_TIMEOUT_MS) });
      await response.body?.cancel();
      if (response.ok) return true;
    } catch {
      // unreachable: reported below
    }

    fail(`bit.cloud is not reachable (${REGISTRY_URL}).`);
  },
};

export default validator;
