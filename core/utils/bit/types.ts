/**
 * A workspace component as tracked in `.bitmap`.
 */
export type BitmapComponent = {
  /** Name without the scope, e.g. `sandbox/hello-bit`. */
  name: string;
  /** Scope id, e.g. `owner.utils` (the default scope until the component is exported). */
  scopeId: string;
  /** Folder relative to the repo root, e.g. `sandbox/hello-bit`. */
  rootDir: string;
  /** Entry file inside `rootDir`, e.g. `index.ts`. */
  mainFile: string;
};

/**
 * The `.bitmap` fields this util reads. Bit writes the file, so its shape is trusted rather than validated field by
 * field.
 */
export type BitmapEntry = {
  name: string;
  scope: string;
  defaultScope?: string;
  rootDir: string;
  mainFile: string;
};

/**
 * Import aliases from package name to source file, shaped like `tsconfig` `paths`.
 */
export type TsConfigPaths = Record<string, string[]>;

/**
 * `compilerOptions` of a tsconfig.
 */
export type TsCompilerOptions = { paths?: TsConfigPaths } & Record<string, unknown>;

/**
 * The basic top-level structure of a tsconfig file.
 */
export type TsConfig = {
  compilerOptions?: TsCompilerOptions;
};

/**
 * Blocks `replaceTsconfigContent` can replace, each with its new value.
 */
export type TsconfigReplacements = {
  paths?: TsConfigPaths;
};

/**
 * How `replaceTsconfigContent` finds and writes one replaceable value.
 */
export type ReplaceConfigDef = {
  /** Indent level of the value, each level is 2 spaces. */
  indent: number;
  /** Finds the value to replace in the content. */
  findPattern: RegExp;
  /** Type of the value, `'string'` when omitted. */
  type?: 'string' | 'object';
};

/**
 * A command run by `runBitCommand`.
 */
export type CommandFunc = () => void | Promise<void>;
