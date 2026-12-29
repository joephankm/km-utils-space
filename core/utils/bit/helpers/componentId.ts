/**
 * Patterns for reading component ID templates.
 */
const Patterns = {
  // A `{placeholder}` in a template, capturing its name.
  Placeholder: /\{([^{}]+)\}/g,
  // A character with a special meaning in a regex.
  RegExpSpecialChar: /[.*+?^${}()|[\]\\/]/g,
};

/**
 * Matches a component ID against a component ID template.
 *
 * @example
 * matchComponentId('owner.utils/string/case', 'owner.{type}/{name}'); // { type: 'utils', name: 'string/case' }
 * matchComponentId('owner.utils/string/case', 'owner.types/{name}'); // false
 */
export const matchComponentId = (componentId: string, template: string) => {
  // `split` with a capture group keeps the placeholder names at the odd positions.
  const templateParts = template.split(Patterns.Placeholder);
  const placeholderNames: string[] = [];
  let patternSource = '';

  for (let partPos = 0; partPos < templateParts.length; partPos++) {
    const part = templateParts[partPos] ?? '';

    if (partPos % 2 === 0) {
      patternSource += part.replace(Patterns.RegExpSpecialChar, '\\$&');
    } else {
      placeholderNames.push(part);
      patternSource += '(.+?)';
    }
  }

  const matchResult = new RegExp(`^${patternSource}$`).exec(componentId);
  if (!matchResult) return false;

  const outputValues: Record<string, string> = {};

  for (let namePos = 0; namePos < placeholderNames.length; namePos++) {
    const name = placeholderNames[namePos] ?? '';
    const value = matchResult[namePos + 1] ?? '';

    // The same placeholder used twice must capture the same value.
    if (name in outputValues && outputValues[name] !== value) return false;

    outputValues[name] = value;
  }

  return outputValues;
};
