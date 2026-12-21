/**
 * CLI Application Model for Workspace Indexing.
 */
export class IndexWorkspaceApp extends ModelAsApp {
    static alias: string;
    static UI: {
        done: string;
        info: string;
        noProjects: string;
        projectCached: string;
        projectIndexed: string;
        agentsStart: string;
        scanning: string;
        verifyingCache: string;
        verifyingCacheProject: string;
        generatingVectors: string;
        errorIndexing: string;
        agentsDone: string;
        generatingVectorsProgress: string;
        scanningProgress: string;
        scanningProject: string;
        noFilesForScope: string;
        projectNoFiles: string;
        projectSkippedInfo: string;
        projectIndexedSuccess: string;
        projectError: string;
        fractalDone: string;
    };
    static project: {
        help: string;
        type: string;
        alias: string;
        default: any;
    };
    static scope: {
        help: string;
        type: string;
        alias: string;
        options: string[];
    };
    static force: {
        help: string;
        type: string;
        alias: string;
        default: boolean;
    };
    static agents: {
        help: string;
        type: string;
        alias: string;
        default: boolean;
    };
    static concurrency: {
        help: string;
        type: string;
        alias: string;
        default: number;
    };
    static ignore: {
        help: string;
        type: string;
        alias: string;
        default: string[];
    };
    static sources: {
        help: string;
        type: string;
        alias: string;
        default: boolean;
    };
    static skipData: {
        help: string;
        type: string;
        alias: string;
        default: boolean;
    };
    static skipSources: {
        help: string;
        type: string;
        alias: string;
        default: boolean;
    };
    static skipDocs: {
        help: string;
        type: string;
        alias: string;
        default: boolean;
    };
    static tier: {
        help: string;
        type: string;
        alias: string;
        options: string[];
        default: string;
    };
    static include: {
        help: string;
        type: string;
        default: string;
    };
    /**
     * @param {Partial<IndexWorkspaceApp>} [data] Initial state
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
     */
    constructor(data?: Partial<IndexWorkspaceApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string|null} Project id */ project: string | null;
    /** @type {string|null} Scope target */ scope: string | null;
    /** @type {boolean} Shortcut for source scope */ sources: boolean;
    /** @type {boolean} Skip data indexing */ skipData: boolean;
    /** @type {boolean} Skip source indexing */ skipSources: boolean;
    /** @type {boolean} Skip docs indexing */ skipDocs: boolean;
    /** @type {string} Fractal index tier */ tier: string;
    /** @type {string} Glob include filter */ include: string;
    /** @type {boolean} Force re-indexing */ force: boolean;
    /** @type {boolean} Build agents index */ agents: boolean;
    /** @type {string[]} Target indexing scopes */ scopes: string[];
    /** @type {number} Concurrent indexing limit */ concurrency: number;
    /** @type {boolean} Silent mode */ silent: boolean;
    /** @type {string[]} Directories to ignore */ ignore: string[];
    /**
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
     */
    run(): AsyncGenerator<import("@nan0web/ui").Intent, any, any>;
    /**
     * Runs fractal indexing (L0/L1/L2) via FractalIndexer.
     * @param {object} [deps]
     * @param {any} [deps.FractalIndexer]
     * @param {any} [deps.Embedder]
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
     */
    indexFractal(deps?: {
        FractalIndexer?: any;
        Embedder?: any;
    }): AsyncGenerator<import("@nan0web/ui").Intent, any, any>;
    /**
     * @param {object} [deps]
     * @param {any} [deps.MarkdownIndexer]
     * @param {any} [deps.Embedder]
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, void, unknown>}
     */
    indexFull(deps?: {
        MarkdownIndexer?: any;
        Embedder?: any;
    }): AsyncGenerator<import("@nan0web/ui").Intent, void, unknown>;
    /**
     * Shared event handler for indexing progress events
     * @param {any} it - indexing event
     * @param {any} stateOrDeps
     * @returns {Generator<import('@nan0web/ui').Intent, void, unknown>}
     */
    _handleEvent(it: any, stateOrDeps: any): Generator<import("@nan0web/ui").Intent, void, unknown>;
    /**
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, void, unknown>}
     */
    indexAgents(): AsyncGenerator<import("@nan0web/ui").Intent, void, unknown>;
    _getProjectsToIndex(storeDb: any, workspaceRoot: any, vault?: any): Promise<{
        name: any;
        dir: any;
    }[]>;
}
export type TFunction = import("@nan0web/types").TFunction;
import { ModelAsApp } from '@nan0web/ui-cli';
