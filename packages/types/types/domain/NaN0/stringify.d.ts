/**
 * Adds a formatted key-value field node and its nested children to a parent AST node.
 * @param {any} parent
 * @param {any} value
 * @param {number} level
 * @param {string} key
 * @param {any} host
 */
export function addValueToNode(parent: any, value: any, level: number, key: string, host: any): void;
/**
 * Adds an array item AST node and its nested children to a parent node.
 * @param {any} parent
 * @param {any} item
 * @param {number} level
 * @param {any} host
 */
export function addArrayItemToNode(parent: any, item: any, level: number, host: any): void;
/**
 * Stringifies an object or array into NaN0 format with optional comments.
 * @param {Object|Array} input
 * @param {import('./value.js').Context} context
 * @param {any} host
 * @returns {string}
 */
export function stringify(input: any | any[], context: import("./value.js").Context | undefined, host: any): string;
