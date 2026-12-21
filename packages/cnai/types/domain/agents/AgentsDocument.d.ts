/**
 * AgentsDocument — ModelAsApp for validating and composing cascading AGENTS.md rules.
 */
export class AgentsDocument extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        icon: string;
        errorNoDb: string;
        loadedLayer: string;
        shortLayer: string;
        defaultLayer: string;
        parentAboveRoot: string;
        usageExamples: string[];
    };
    static path: {
        help: string;
        type: string;
        default: string;
        positional: boolean;
    };
    static cascade: {
        help: string;
        type: string;
        default: boolean;
    };
    static short: {
        alias: string;
        help: string;
        type: string;
        default: boolean;
    };
    static json: {
        help: string;
        type: string;
        default: boolean;
    };
    static $schema: {
        help: string;
        type: string;
        default: string;
    };
    static fractal: {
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
    static locale: {
        help: string;
        type: string;
        default: string;
    };
    static parent: {
        help: string;
        type: string;
        default: string;
    };
    static intent: {
        help: string;
        type: string;
        default: string;
    };
    static rules: {
        help: string;
        type: string;
        default: any[];
    };
    /**
     * Parses raw AGENTS.md content via @nan0web/markdown (zero regex frontmatter).
     * @param {string} raw Raw markdown text
     * @param {string} [docPath='AGENTS.md'] Logical document path
     * @returns {AgentsDocument} Parsed document model
     */
    static parse(raw: string, docPath?: string): AgentsDocument;
    /**
     * Composes ordered layers (L0 -> leaf), splitting system/user prompts and building trace.
     * @param {AgentsDocument[]} layers Ordered layer documents
     * @param {{ unresolvedParent?: string | null, warnings?: AgentsWarning[] }} [meta] Optional cascade metadata
     * @returns {{ system: string, user: string, rules: AgentsRule[], trace: AgentsTrace }} Composed output
     */
    static compose(layers: AgentsDocument[], meta?: {
        unresolvedParent?: string | null;
        warnings?: AgentsWarning[];
    }): {
        system: string;
        user: string;
        rules: AgentsRule[];
        trace: AgentsTrace;
    };
    /**
     * Creates a new AgentsDocument instance.
     * @param {Partial<AgentsDocument>} [data] Initial document data
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
     */
    constructor(data?: Partial<AgentsDocument>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Path to AGENTS.md file */ path: string;
    /** @type {boolean} Whether to follow parent cascade */ cascade: boolean;
    /** @type {boolean} Show only path and intent for each layer */ short: boolean;
    /** @type {boolean} Output results in JSON format without text noise */ json: boolean;
    /** @type {string} Schema URI */ $schema: string;
    /** @type {string} Fractal domain name */ fractal: string;
    /** @type {string} Hierarchy layer identifier (L0..L4) */ layer: string;
    /** @type {string} Intent language locale */ locale: string;
    /** @type {string} Relative path to parent AGENTS.md */ parent: string;
    /** @type {string} Document intent (defaults to first H1) */ intent: string;
    /** @type {AgentsRule[]} Parsed H2 rules */ rules: AgentsRule[];
    /**
     * Streams loaded documents (L0 -> leaf) via show() and yields composed result with trace.
     * @returns {AsyncGenerator<any, any, any>} Intent stream
     */
    run(): AsyncGenerator<any, any, any>;
}
export type AgentsWarning = {
    /**
     * Document path containing the unresolved parent reference
     */
    path: string;
    /**
     * Relative parent path blocked by the VFS root boundary
     */
    parent: string;
    /**
     * Formatted warning message
     */
    message: string;
};
export type AgentsTrace = {
    /**
     * Loaded layers
     */
    loaded: Array<{
        path: string;
        layer: string;
        rulesCount: number;
    }>;
    /**
     * Added rule keys
     */
    added: string[];
    /**
     * Duplicate rule keys
     */
    duplicates: Array<{
        key: string;
        sources: string[];
    }>;
    /**
     * Overridden rule keys
     */
    overridden: Array<{
        key: string;
        from: string;
        to: string;
    }>;
    /**
     * Appended rule keys
     */
    appended: Array<{
        key: string;
        from: string;
        to: string;
    }>;
    /**
     * Headings without tags
     */
    unknown: Array<{
        title: string;
        source: string;
    }>;
    /**
     * Parent path blocked by VFS root boundary
     */
    unresolvedParent: string | null;
    /**
     * Boundary warnings collected during cascade
     */
    warnings: AgentsWarning[];
};
import { ModelAsApp } from '@nan0web/ui-cli';
import { AgentsRule } from './AgentsRule.js';
import { validateAgentLayer } from './AgentsRule.js';
