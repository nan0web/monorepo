/**
 * Loads and parses YAML file.
 * @function
 * @param {string} file - Path to YAML file.
 * @param {boolean} [softError=false] - Suppress errors.
 * @returns {*} Parsed YAML content.
 * @throws {Error} If parsing fails and softError is false.
 */
export function loadYAML(file: string, softError?: boolean): any;
/**
 * Saves data as YAML file.
 * @function
 * @param {string} file - Path to save YAML.
 * @param {*} data - Data to save.
 * @returns {string} Stringified YAML.
 */
export function saveYAML(file: string, data: any): string;
/**
 * Loads and parses YAML file asynchronously.
 * @param {string} file
 * @param {boolean} softError
 * @returns {Promise<any>}
 */
export function loadYAMLAsync(file: string, softError?: boolean): Promise<any>;
/**
 * Saves data as YAML file asynchronously.
 * @param {string} file
 * @param {any} data
 * @returns {Promise<string>}
 */
export function saveYAMLAsync(file: string, data: any): Promise<string>;
/**
 * Parses a YAML string into a JavaScript value.
 * @param {string} text - YAML string to parse.
 * @returns {*} Parsed YAML content.
 */
export function parseYAML(text: string): any;
/**
 * Serializes a JavaScript value into a YAML string.
 * @param {*} data - Data to serialize.
 * @returns {string} Stringified YAML.
 */
export function stringifyYAML(data: any): string;
