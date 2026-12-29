import { readFileSync } from 'node:fs';
import { basename, relative } from 'node:path';
import ts from 'typescript';

// FUNCTIONS
import { fail } from '../functions/errorHandler.js';

// CONSTANTS & TYPES
import { ROOT_PATH } from '../constants.js';
import type { ReplaceConfigDef, TsConfig, TsconfigReplacements } from '../types.js';

const Patterns = {
  // `tsconfig.json` and its variants (`tsconfig.base.json`, `tsconfig.app.json`, …).
  TsconfigFileName: /^tsconfig(\.[\w-]+)*\.json$/,
  // The `"paths": { … }` block, with its leading indent. Its entries are single-line arrays, so it holds no other `}`.
  PathsBlock: /^[ \t]*"paths": \{[^}]*\}/m,
};

// 2 spaces per indent level, the common JSON style.
const INDENT_UNIT = '  ';

/**
 * Replace definitions of the tsconfig values.
 */
const REPLACE_CONFIG_DEFS: Record<keyof TsconfigReplacements, ReplaceConfigDef> = {
  paths: { indent: 2, findPattern: Patterns.PathsBlock, type: 'object' },
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Load a tsconfig file.
 */
export const readTsconfigFile = (tsconfigFile: string): { parsed: TsConfig; raw: string } => {
  const name = relative(ROOT_PATH, tsconfigFile);
  if (!Patterns.TsconfigFileName.test(basename(tsconfigFile))) fail(`${name} is not a tsconfig file (tsconfig*.json).`);

  const raw = readFileSync(tsconfigFile, 'utf8');
  const parseResult = ts.parseConfigFileTextToJson(tsconfigFile, raw);
  if (parseResult.error) {
    fail(`Cannot parse ${name}: ${ts.flattenDiagnosticMessageText(parseResult.error.messageText, ' ')}`);
  }

  const parsed: unknown = parseResult.config;
  if (!isObject(parsed)) fail(`${name} is not a tsconfig object.`);

  if (parsed.compilerOptions !== undefined && !isObject(parsed.compilerOptions)) {
    fail(`${name} "compilerOptions" must be an object.`);
  }

  return { parsed, raw };
};

/**
 * Formats a value on one line.
 */
const formatInlineValue = (value: unknown): string =>
  Array.isArray(value) ? `[${value.map(formatInlineValue).join(', ')}]` : JSON.stringify(value);

/**
 * Formats a `"key": value` entry.
 */
const formatValueContent = (key: string, value: unknown, indentString: string, type: ReplaceConfigDef['type']) => {
  if (type !== 'object' || !isObject(value))
    return `${indentString}${JSON.stringify(key)}: ${formatInlineValue(value)}`;

  const childValues = Object.entries(value).map(
    ([entryKey, entryValue]) =>
      `${indentString}${INDENT_UNIT}${JSON.stringify(entryKey)}: ${formatInlineValue(entryValue)}`
  );

  return childValues.length === 0
    ? `${indentString}${JSON.stringify(key)}: {}`
    : `${indentString}${JSON.stringify(key)}: {\n${childValues.join(',\n')}\n${indentString}}`;
};

/**
 * Replaces values in a tsconfig file content.
 */
export const replaceTsconfigContent = (content: string, replacements: TsconfigReplacements) => {
  let finalContent = content;

  for (const key of Object.keys(replacements) as Array<keyof TsconfigReplacements>) {
    const value = replacements[key];
    if (value === undefined) continue;

    const { indent, findPattern, type = 'string' } = REPLACE_CONFIG_DEFS[key];
    finalContent = finalContent.replace(findPattern, () =>
      formatValueContent(key, value, INDENT_UNIT.repeat(indent), type)
    );
  }

  return finalContent;
};
