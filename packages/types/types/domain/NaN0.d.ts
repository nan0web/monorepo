/**
 * @typedef {import('./NaN0/value.js').Context} Context
 */
/**
 * NaN0 format - "0 is not a number" - zero is a universe that is a source of any
 * other numbers and else.
 */
export default class NaN0 {
    static NEW_LINE: string;
    static TAB: string;
    static EMPTY_ARRAY: string;
    static EMPTY_DATE: string;
    static EMPTY_OBJECT: string;
    static MULTILINE_START: string;
    static VALUE_DELIMITER: (string | RegExp)[];
    static COMMENT_START: string;
    static numberRegex: RegExp;
    static dateRegex: RegExp;
    static tzSuffixRegex: RegExp;
    static tzMatchRegex: RegExp;
    /**
     * @param {string} str
     * @param {string} [key]
     * @param {Context} [context]
     * @returns {any}
     */
    static parseValue(str: string, key?: string, context?: Context): any;
    /**
     * @param {any} value
     * @returns {string}
     */
    static formatValue(value: any): string;
    /**
     * @param {string} key
     * @returns {string}
     */
    static formatKey(key: string): string;
    /**
     * @param {string} content
     * @returns {{ key: string, valPart: string } | null}
     */
    static parseKeyValue(content: string): {
        key: string;
        valPart: string;
    } | null;
    /**
     * @param {string} text
     * @param {string | RegExp | Array<string | RegExp>} condition
     * @returns {{ condition: string | RegExp, name: string } | false}
     */
    static match(text: string, condition: string | RegExp | Array<string | RegExp>): {
        condition: string | RegExp;
        name: string;
    } | false;
    static parseComments(allChildren: any, startIdx?: number): {
        comments: string;
        nextIdx: string;
        i: number;
    };
    /**
     * @param {any[]} allChildren
     * @param {number} level
     * @param {Context} context
     * @returns {any}
     */
    static parseContainer(allChildren: any[], level?: number, context?: Context): any;
    /**
     * @param {any[]} allChildren
     * @param {number} level
     * @param {Context} [context]
     * @returns {Record<string, any>}
     */
    static parseObjectWithComments(allChildren: any[], level?: number, context?: Context): Record<string, any>;
    /**
     * @param {any[]} allChildren
     * @param {number} level
     * @param {Context} context
     * @returns {any[]}
     */
    static parseArrayWithComments(allChildren: any[], level?: number, context?: Context): any[];
    static addValueToNode(parent: any, value: any, level: any, key: any): void;
    static addArrayItemToNode(parent: any, item: any, level: any): void;
    /**
     * Parses the NaN0 format into an object or array using a high-performance state machine.
     * @param {string} input
     * @param {Context} [context={ comments: [], Body: undefined }]
     * @returns {any}
     */
    static parse(input: string, context?: Context): any;
    /**
     * Stringifies any input object or array into .NaN0 format.
     * @param {Object|Array} input
     * @param {Context} [context={ comments: [] }]
     * @returns {string}
     */
    static stringify(input: any | any[], context?: Context): string;
}
export type Context = import("./NaN0/value.js").Context;
