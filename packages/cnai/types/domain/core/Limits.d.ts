/**
 * Limits — represents rate limits for AI requests and tokens.
 * Inherits from Model to follow the universal Model-as-Schema pattern.
 * Supports provider-specific aliases for mapping during instantiation.
 */
export class Limits extends Model {
    static rpd: {
        help: string;
        default: number;
        alias: string;
    };
    static rph: {
        help: string;
        default: number;
        alias: string;
    };
    static rpm: {
        help: string;
        default: number;
        alias: string;
    };
    static tpd: {
        help: string;
        default: number;
        alias: string;
    };
    static tph: {
        help: string;
        default: number;
        alias: string;
    };
    static tpm: {
        help: string;
        default: number;
        alias: string;
    };
    /**
     * @param {Partial<Limits> & Record<string, any>} [data] Initial state with optional aliased headers
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
     */
    constructor(data?: Partial<Limits> & Record<string, any>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {number} Requests per Day remaining */ rpd: number;
    /** @type {number} Requests per Hour remaining */ rph: number;
    /** @type {number} Requests per Minute remaining */ rpm: number;
    /** @type {number} Tokens per Day remaining */ tpd: number;
    /** @type {number} Tokens per Hour remaining */ tph: number;
    /** @type {number} Tokens per Minute remaining */ tpm: number;
    /** @returns {boolean} */
    get empty(): boolean;
}
import { Model } from '@nan0web/types';
