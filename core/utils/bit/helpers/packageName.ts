// CONSTANTS & TYPES
import type { BitmapComponent } from '../types.js';

/**
 * Convert Bit scope ID to package prefix.
 *
 * @examples
 *   - `me.utils` → `@me/utils/`
 *   - `utils` → `@utils/`
 */
export const scopeIdToPrefix = (scopeId: string) => {
  const dotPos = scopeId.indexOf('.');

  return dotPos === -1 ? `@${scopeId}/` : `@${scopeId.slice(0, dotPos)}/${scopeId.slice(dotPos + 1)}.`;
};

/**
 * Generate package name from Bit component ID.
 *
 * @examples
 *   - `me.utils` + `hello/world` → `me/utils.hello.world`
 */
export const generatePackageName = ({ scopeId, name }: Pick<BitmapComponent, 'scopeId' | 'name'>) =>
  `${scopeIdToPrefix(scopeId)}${name.replaceAll('/', '.')}`;
