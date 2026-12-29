import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  runBitCommand,
  fail,
  readBitmap,
  readTsconfigFile,
  replaceTsconfigContent,
  generatePackageName,
  matchComponentId,
  scopeIdToPrefix,
  ROOT_PATH,
  type BitmapComponent,
  type TsConfigPaths,
} from '@/utils/bit';

const TSCONFIG_NAME = 'tsconfig.base.json';
const TSCONFIG = join(ROOT_PATH, TSCONFIG_NAME);
const USAGE_HINT = 'Usage: pnpm bit:map-tsconfig';

/**
 * Local folder templates of the components, keyed by component ID template. The first key that matches a component ID
 * is used, so the most general key goes last.
 *
 * Format:
 * ```
 *   '<component ID template>': '<local path template>'
 * ```
 * A `{placeholder}` in the key captures that part of the ID, and the same placeholder in the value is replaced with it.
 * Placeholder names are free.
 *
 * Example: `'owner.{type}/{name}': '{type}/{name}'` maps `owner.types/general/object` to `types/general/object`.
 */
const COMPONENT_DIRS: Record<string, string> = {
  'km8.utils/{name}': '{name}',
  'km8.{type}/{name}': '{type}/{name}',
};

/**
 * Patterns for reading `paths` keys and `COMPONENT_DIRS` templates.
 */
const Patterns = {
  // npm-scoped keys (`@<owner>.<scope>/…`) are component aliases.
  ComponentKey: /^@[^/]+\/[^./]+\./,
  // A `{placeholder}` in a template, capturing its name.
  Placeholder: /\{([^{}]+)\}/g,
};

/**
 * Map bit component ID to tsconfig aliases, using the local paths from `COMPONENT_DIRS`.
 */
const mapComponentAliases = (components: BitmapComponent[]) => {
  const aliases: TsConfigPaths = {};

  for (const component of components) {
    const componentId = `${component.scopeId}/${component.name}`;
    let localPath = component.rootDir;

    for (const idTemplate in COMPONENT_DIRS) {
      const placeholderValues = matchComponentId(componentId, idTemplate);

      if (placeholderValues) {
        localPath = (COMPONENT_DIRS[idTemplate] ?? '').replace(
          Patterns.Placeholder,
          (placeholder, name: string) => placeholderValues[name] ?? placeholder
        );
        break;
      }
    }

    const slashPos = component.name.lastIndexOf('/');
    const nameEnding = component.name.slice(slashPos + 1);

    if (slashPos !== -1 && localPath.endsWith(`/${nameEnding}`)) {
      const category = component.name.slice(0, slashPos).replaceAll('/', '.');
      const key = `${scopeIdToPrefix(component.scopeId)}${category}.*`;
      const target = `./${localPath.slice(0, -nameEnding.length)}*/${component.mainFile}`;
      const existing = aliases[key];

      if (!existing) aliases[key] = [target];
      if (!existing || existing[0] === target) continue;
    }

    aliases[generatePackageName(component)] = [`./${localPath}/${component.mainFile}`];
  }

  const outAliases: TsConfigPaths = {};
  for (const key of Object.keys(aliases).sort()) {
    outAliases[key] = aliases[key] ?? [];
  }

  return outAliases;
};

/**
 * Rewrites the component aliases in `tsconfig.base.json` `paths` from `.bitmap`, keeping hand-written aliases.
 */
const map = () => {
  const { parsed: config, raw: content } = readTsconfigFile(TSCONFIG);
  const paths = config.compilerOptions?.paths ?? {};
  if (Object.keys(paths).length === 0) fail(`No "paths" found in ${TSCONFIG_NAME}.`);

  const pathsValues: TsConfigPaths = {};
  for (const key in paths) {
    if (!Patterns.ComponentKey.test(key)) pathsValues[key] = paths[key] ?? [];
  }

  const bitPathsValues = mapComponentAliases(readBitmap());
  const updatedContent = replaceTsconfigContent(content, { paths: { ...pathsValues, ...bitPathsValues } });

  if (updatedContent === content) {
    console.info(`✔ ${TSCONFIG_NAME} paths already match .bitmap.`);
    return;
  }

  writeFileSync(TSCONFIG, updatedContent);
  console.info(
    `✔ Updated ${TSCONFIG_NAME} paths from .bitmap (${Object.keys(bitPathsValues).length} component aliases).`
  );
};

await runBitCommand({ map }, USAGE_HINT);
