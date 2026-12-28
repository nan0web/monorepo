/**
 * Parses a scalar NaN0 value string with optional schema type override.
 * @param {string} str
 * @param {string} [key]
 * @param {Context} [context]
 * @returns {any}
 */
export function parseValue(str: string, key?: string, context?: Context): any;
/**
 * Formats a JavaScript scalar value into its NaN0 string representation.
 * @param {any} value
 * @returns {string}
 */
export function formatValue(value: any): string;
/**
 * Wraps an object key in double quotes when it contains colons, quotes, newlines, or edge whitespace.
 * @param {string} key
 * @returns {string}
 */
export function formatKey(key: string): string;
/**
 * Splits a NaN0 field line into an unquoted key and raw value part.
 * Supports single- and double-quoted keys containing colons.
 * @param {string} content
 * @returns {{ key: string, valPart: string } | null}
 */
export function parseKeyValue(content: string): {
    key: string;
    valPart: string;
} | null;
/**
 * Matches a line against string or RegExp delimiter conditions.
 * @param {string} text
 * @param {string | RegExp | Array<string | RegExp>} condition
 * @returns {{ condition: string | RegExp, name: string } | false}
 */
export function match(text: string, condition: string | RegExp | Array<string | RegExp>): {
    condition: string | RegExp;
    name: string;
} | false;
/**
 * @typedef {Object} Context
 * @property {Array<{ text: string, id: string }>} [comments=[]]
 * @property {number} [i]
 * @property {string} [next]
 * @property {typeof Object} [Body]
 */
export const NEW_LINE: "\n";
export const TAB: "  ";
export const EMPTY_ARRAY: "[]";
export const EMPTY_DATE: "0000-00-00";
export const EMPTY_OBJECT: "{}";
export const MULTILINE_START: "|";
export const VALUE_DELIMITER: (string | RegExp)[];
export const COMMENT_START: "# ";
export const numberRegex: RegExp;
export const dateRegex: RegExp;
export const tzSuffixRegex: RegExp;
export const tzMatchRegex: RegExp;
export type Context = {
    comments?: {
        text: string;
        id: string;
    }[] | undefined;
    i?: number | undefined;
    next?: string | undefined;
    Body?: ObjectConstructor | undefined;
};
