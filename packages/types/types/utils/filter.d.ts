/**
 * Converts a glob pattern (`*`, `?`) into an anchored RegExp (`^...$`).
 * @param {string} pattern - Glob pattern string.
 * @param {boolean} [caseSensitive=false] - Whether matching is case-sensitive.
 * @returns {RegExp}
 */
export function globToRegExp(pattern: string, caseSensitive?: boolean): RegExp;
/**
 * Creates a reusable predicate function `(row) => boolean` from a filter expression.
 * @param {string} expression - Filter query string (e.g. `'openai/*:free, p=openai, $<=1'`).
 * @param {FilterOptions} [options={}] - Filter configuration options.
 * @returns {(row: any) => boolean}
 */
export function createFilter(expression: string, options?: FilterOptions): (row: any) => boolean;
/**
 * Supported primitive types for filter comparisons.
 */
export type FilterFieldType = "string" | "number" | "boolean";
/**
 * Extractor contract for a single filterable field.
 */
export type FilterFieldConfig = {
    /**
     * - Dotted property path (e.g. 'pricing.prompt').
     */
    path?: string | undefined;
    /**
     * - Custom value extractor function.
     */
    get?: ((row: any) => any) | undefined;
    /**
     * - Coercion and comparison mode ('string' | 'number' | 'boolean').
     */
    type?: FilterFieldType | undefined;
    /**
     * - Optional short or symbol field alias (e.g. 'p', '$', 'ctx').
     */
    alias?: string | undefined;
};
/**
 * Value extractor for bare (operator-less) glob or regex search tokens.
 * Either a dotted field path string or a pure selector function.
 */
export type FilterSearchTarget = string | ((row: any) => string);
/**
 * Transforms an entire row/object into a single searchable string
 * used by bare (operator-less) substring, glob, or regex tokens.
 */
export type FilterStringify = (row: any) => string;
/**
 * Strict contract for `createFilter(expression, options)`.
 */
export type FilterOptions = {
    /**
     * - Optional Model-as-Schema class for auto-generating `fields` via `getMetadata(model)`.
     */
    model?: Function | undefined;
    /**
     * - Explicit field definitions or dotted paths (merged on top of auto-generated `model` fields).
     */
    fields?: Record<string, string | FilterFieldConfig> | undefined;
    /**
     * - Target strings/paths matched by bare glob or regex tokens (OR logic across targets).
     */
    search?: FilterSearchTarget[] | undefined;
    /**
     * - Custom object-to-string serializer matched by bare substring, glob, or regex tokens (overrides default `row.toString()`).
     */
    stringify?: FilterStringify | undefined;
    /**
     * - Delimiter between filter tokens (AND logic across tokens).
     */
    separator?: string | undefined;
    /**
     * - Enables case-sensitive string, glob, and regex matching.
     */
    caseSensitive?: boolean | undefined;
    /**
     * - Allows `/pattern/flags` regex literals in tokens and after `~`.
     */
    allowRegex?: boolean | undefined;
};
