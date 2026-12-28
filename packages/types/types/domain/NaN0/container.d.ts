/**
 * Parses leading comment nodes and returns joined text, next key id, and cursor index.
 * @param {any[]} allChildren
 * @param {number} startIdx
 * @param {any} host
 * @returns {{ comments: string, nextIdx: string, i: number }}
 */
export function parseComments(allChildren: any[], startIdx: number | undefined, host: any): {
    comments: string;
    nextIdx: string;
    i: number;
};
/**
 * Parses an AST node list as an empty container, array, or object with comments.
 * @param {any[]} allChildren
 * @param {number} level
 * @param {import('./value.js').Context} context
 * @param {any} host
 * @returns {any}
 */
export function parseContainer(allChildren: any[], level: number | undefined, context: import("./value.js").Context | undefined, host: any): any;
/**
 * Parses an AST node list representing a NaN0 object and captures attached comments.
 * @param {any[]} allChildren
 * @param {number} level
 * @param {import('./value.js').Context} context
 * @param {any} host
 * @returns {Record<string, any>}
 */
export function parseObjectWithComments(allChildren: any[], level: number | undefined, context: import("./value.js").Context | undefined, host: any): Record<string, any>;
/**
 * Parses an AST node list representing a NaN0 array and captures attached comments.
 * @param {any[]} allChildren
 * @param {number} level
 * @param {import('./value.js').Context} context
 * @param {any} host
 * @returns {any[]}
 */
export function parseArrayWithComments(allChildren: any[], level: number | undefined, context: import("./value.js").Context | undefined, host: any): any[];
