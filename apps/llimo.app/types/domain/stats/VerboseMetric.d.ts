/**
 * Valid semantic tones for verbose metric tokens.
 */
export const VERBOSE_TONES: string[];
/**
 * VerboseToken — single formatted fragment within a VerboseMetric template.
 */
export class VerboseToken extends Model {
    static text: {
        help: string;
        type: string;
        default: string;
    };
    static tone: {
        help: string;
        type: string;
        options: string[];
        default: string;
    };
    /**
     * Creates a VerboseToken instance.
     * @param {Partial<VerboseToken>} [data] Initial token data
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
     */
    constructor(data?: Partial<VerboseToken>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Formatted token text */ text: string;
    /** @type {string} Semantic visual tone */ tone: string;
}
/**
 * VerboseMetric — contract for structured template messages with typed visual tokens.
 */
export class VerboseMetric extends Model {
    static template: {
        help: string;
        type: string;
        default: string;
    };
    static tokens: {
        help: string;
        type: string;
        default: () => {};
    };
    /**
     * Creates a VerboseMetric instance.
     * @param {Partial<VerboseMetric>} [data] Initial metric data
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
     */
    constructor(data?: Partial<VerboseMetric>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Template string with {key} placeholders */ template: string;
    /** @type {Record<string, VerboseToken>} Named token map */ tokens: Record<string, VerboseToken>;
}
import { Model } from '@nan0web/types';
