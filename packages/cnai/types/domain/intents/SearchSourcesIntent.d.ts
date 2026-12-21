/**
 * SearchSourcesIntent — OLMUI Intent for fractal semantic search across workspace indices.
 */
export class SearchSourcesIntent extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        emptyQuery: string;
        noResults: string;
    };
    static query: {
        help: string;
        type: string;
        required: boolean;
        positional: boolean;
    };
    static project: {
        help: string;
        type: string;
        alias: string;
        default: any;
    };
    static limit: {
        help: string;
        type: string;
        alias: string;
        default: number;
    };
    static maxDistance: {
        help: string;
        type: string;
        alias: string;
        default: number;
    };
    static scope: {
        help: string;
        type: string;
        alias: string;
        options: string[];
        default: string;
    };
    static tier: {
        help: string;
        type: string;
        alias: string;
        options: string[];
        default: string;
    };
    static strictSearch: {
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
    static sources: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * @param {Partial<SearchSourcesIntent>} [data] Initial state
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
     */
    constructor(data?: Partial<SearchSourcesIntent>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Query text to search for */ query: string;
    /** @type {string|null} Filter by project name */ project: string | null;
    /** @type {"docs"|"source"} Search scope */ scope: "docs" | "source";
    /** @type {'L0'|'L1'|'L2'|'all'} Fractal index tier */ tier: "L0" | "L1" | "L2" | "all";
    /** @type {number} Number of results to return */ limit: number;
    /** @type {number} Maximum distance threshold */ maxDistance: number;
    /** @type {boolean} Strict search mode */ strictSearch: boolean;
    /** @type {boolean} Output results in JSON format */ json: boolean;
    /** @type {boolean} Shortcut for --scope source */ sources: boolean;
    /**
     * Formats Projection[] into human-readable markdown without filesystem reads.
     * @param {import('../index/Projection.js').Projection[]} projections
     * @returns {string}
     */
    _formatProjections(projections: import("../index/Projection.js").Projection[]): string;
    /**
     * Renders help output for CLI or interactive viewer.
     * @returns {AsyncGenerator<any, void, any>}
     */
    _renderHelp(): AsyncGenerator<any, void, any>;
    /**
     * Executes fractal search through CnaiSearchAgent and FractalIndexer.
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
import { ModelAsApp } from '@nan0web/ui-cli';
