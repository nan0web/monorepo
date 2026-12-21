/**
 * Projection — standardized Intent -> Resolver -> Projection result contract
 * exposing resource metadata and exact line slice before full file reads.
 */
export class Projection extends Model {
    static source: {
        help: string;
        type: string;
        default: string;
    };
    static totalLines: {
        help: string;
        type: string;
        default: number;
    };
    static bytes: {
        help: string;
        type: string;
        default: number;
    };
    static totalTokens: {
        help: string;
        type: string;
        default: number;
    };
    static hash: {
        help: string;
        type: string;
        default: string;
    };
    static slice: {
        help: string;
        default: () => number[];
    };
    static content: {
        help: string;
        type: string;
        default: string;
    };
    /**
     * Builds a Projection with computed line/byte/token/hash metadata and optional line slice.
     * @param {string} source
     * @param {string} fullContent
     * @param {{ slice?: [number, number] }} [opts={}]
     * @returns {Projection}
     */
    static fromContent(source: string, fullContent: string, opts?: {
        slice?: [number, number];
    }): Projection;
    /**
     * @param {Partial<Projection> | Record<string, any>} [data={}]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
     */
    constructor(data?: Partial<Projection> | Record<string, any>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Relative or virtual source path */ source: string;
    /** @type {number} Total line count of full source */ totalLines: number;
    /** @type {number} Byte size of full source (UTF-8) */ bytes: number;
    /** @type {number} Estimated token count of full source */ totalTokens: number;
    /** @type {string} SHA-256 hex digest of full source */ hash: string;
    /** @type {[number, number]} 1-based inclusive [startLine, endLine] range */ slice: [number, number];
    /** @type {string} Projected text slice content */ content: string;
}
import { Model } from '@nan0web/types';
