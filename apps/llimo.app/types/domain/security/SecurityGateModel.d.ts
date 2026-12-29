/**
 * SecurityGateModel — declarative security guard for LLiMo proxy commands.
 * Supports loading and merging rules from `@data/security` and `@local/security`.
 */
export class SecurityGateModel extends Model {
    static allowedProxies: {
        help: string;
        default: string[];
        type: string;
    };
    static forbiddenPatterns: {
        help: string;
        default: string[];
        type: string;
    };
    static UI: {
        errorBlockedPattern: string;
        errorUnregisteredProxy: string;
    };
    /**
     * Loads and merges security policies from `@data/security` and `@local/security` via DB.
     * @param {any} db
     * @returns {Promise<SecurityGateModel>}
     */
    static fromDB(db: any): Promise<SecurityGateModel>;
    /**
     * Static shortcut using default policy rules.
     * @param {string} proxy
     * @param {string[]} args
     * @returns {true | string}
     */
    static validate(proxy: string, args?: string[]): true | string;
    /**
     * @param {Partial<SecurityGateModel>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
     */
    constructor(data?: Partial<SecurityGateModel>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string[]} */ allowedProxies: string[];
    /** @type {Array<string | RegExp>} */ forbiddenPatterns: Array<string | RegExp>;
    /**
     * Merges extra policy rules into this gate instance.
     * @param {{ allowedProxies?: string[], forbiddenPatterns?: Array<string | RegExp> }} [policy]
     * @returns {this}
     */
    merge(policy?: {
        allowedProxies?: string[];
        forbiddenPatterns?: Array<string | RegExp>;
    }): this;
    /**
     * Adds a single forbidden pattern dynamically.
     * @param {string | RegExp} pattern
     * @returns {this}
     */
    addForbiddenPattern(pattern: string | RegExp): this;
    /**
     * Validates a proxy command and its arguments against this gate.
     * @param {string} proxy
     * @param {string[]} args
     * @returns {true | string}
     */
    check(proxy: string, args?: string[]): true | string;
}
import { Model } from '@nan0web/types';
