import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * Nearest folder at or above `dir` with a `package.json`: the repo root, at any depth and with any package manager.
 */
const findRootPath = (dir: string) => {
  if (existsSync(join(dir, 'package.json'))) return dir;
  const parent = dirname(dir);
  if (parent === dir) throw new Error('No package.json found above this file.');
  return findRootPath(parent);
};

// Absolute path of the project root.
export const ROOT_PATH = findRootPath(import.meta.dirname);

// URL of the bit.cloud npm registry.
export const REGISTRY_URL = 'https://node-registry.bit.cloud/';

// Timeout for reaching bit.cloud, in milliseconds.
export const REACH_TIMEOUT_MS = 10_000;
