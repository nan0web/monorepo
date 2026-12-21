/**
 * Pure glob matching utilities without node:fs or node:path.
 */
/**
 * Normalizes a relative path using forward slashes without leading "./" or "/".
 * @param {string} rawPath
 * @returns {string}
 */
export function normalizePath(rawPath: string): string;
/**
 * Converts a glob pattern into a RegExp.
 * Supports "**\/" (zero or more directories), "**", "*", and "?".
 * @param {string} pattern
 * @returns {RegExp}
 */
export function globToRegExp(pattern: string): RegExp;
/**
 * Tests whether a relative path matches a single glob pattern.
 * @param {string} relPath
 * @param {string} pattern
 * @returns {boolean}
 */
export function matchGlob(relPath: string, pattern: string): boolean;
/**
 * Filters a list of relative file paths by an include glob string or array.
 * Comma-separated strings are treated as multiple OR patterns.
 * @param {string[]} files
 * @param {string | string[] | null | undefined} include
 * @returns {string[]}
 */
export function filterByInclude(files: string[], include: string | string[] | null | undefined): string[];
