import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

// FUNCTIONS
import { fail } from '../functions/errorHandler.js';
import { ROOT_PATH } from '../constants.js';

// CONSTANTS & TYPES
import type { BitmapEntry } from '../types.js';

/**
 * Reads the workspace components from `.bitmap` (JSON with a comment header).
 */
export const readBitmap = (bitmapPath = join(ROOT_PATH, '.bitmap')) => {
  const result = ts.parseConfigFileTextToJson(bitmapPath, readFileSync(bitmapPath, 'utf8'));
  if (result.error)
    fail(`Cannot parse ${bitmapPath}: ${ts.flattenDiagnosticMessageText(result.error.messageText, ' ')}`);

  const bitmap: unknown = result.config;
  if (typeof bitmap !== 'object' || bitmap === null) fail(`Cannot read ${bitmapPath}: not a JSON object.`);

  return Object.entries(bitmap)
    .filter(([key]) => !key.startsWith('$')) // `$schema-version`
    .map(([, value]) => {
      const entry = value as BitmapEntry;
      // `scope` stays empty until the first export; `defaultScope` applies until then.
      const scopeId = entry.scope || entry.defaultScope;
      if (!scopeId) fail(`Component "${entry.name}" in .bitmap has no scope.`);

      return { name: entry.name, scopeId, rootDir: entry.rootDir, mainFile: entry.mainFile };
    });
};
