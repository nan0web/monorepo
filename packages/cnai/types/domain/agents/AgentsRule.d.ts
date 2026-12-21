/**
 * Validates that a layer value belongs to AGENT_LAYERS.
 * @param {string} value Layer identifier to validate
 * @returns {boolean} True when value is valid
 */
export function validateAgentLayer(value: string): boolean;
/**
 * Valid hierarchy layer identifiers for cascading AGENTS.md documents.
 */
export const AGENT_LAYERS: string[];
/**
 * AgentsRule — represents a single H2 rule parsed from an AGENTS.md layer.
 */
export class AgentsRule extends Model {
    static key: {
        help: string;
        type: string;
        default: string;
    };
    static title: {
        help: string;
        type: string;
        default: string;
    };
    static tags: {
        help: string;
        type: string;
        default: any[];
    };
    static role: {
        help: string;
        type: string;
        options: string[];
        default: string;
    };
    static mode: {
        help: string;
        type: string;
        options: string[];
        default: string;
    };
    static content: {
        help: string;
        type: string;
        default: string;
    };
    static source: {
        help: string;
        type: string;
        default: string;
    };
    static layer: {
        help: string;
        type: string;
        options: string[];
        validate: typeof validateAgentLayer;
        default: string;
    };
    /**
     * Creates a new AgentsRule instance.
     * @param {Partial<AgentsRule>} [data] Initial rule data
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
     */
    constructor(data?: Partial<AgentsRule>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Primary functional #tag or "unknown" */ key: string;
    /** @type {string} Clean heading title without tags */ title: string;
    /** @type {string[]} Normalized heading tags */ tags: string[];
    /** @type {'system' | 'user'} Target prompt role */ role: "system" | "user";
    /** @type {'replace' | 'append'} Merge mode for cascading layers */ mode: "replace" | "append";
    /** @type {string} Rule body markdown content */ content: string;
    /** @type {string} Source AGENTS.md path */ source: string;
    /** @type {string} Hierarchy layer identifier (L0..L4) */ layer: string;
}
import { Model } from '@nan0web/types';
