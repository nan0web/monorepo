/**
 * Parses the NaN0 format into an object or array using a state machine.
 * @param {string} input
 * @param {import('./value.js').Context} context
 * @param {any} host
 * @returns {any}
 */
export function parse(input: string, context: import("./value.js").Context | undefined, host: any): any;
