/**
 * CnaiSearchAgent — searches Golden Standards and workflows using VectorDB/Embedder or FractalIndexer.
 */
export class CnaiSearchAgent extends Model {
    static alias: string;
    static query: {
        help: string;
        type: string;
    };
    static limit: {
        help: string;
        type: string;
        default: number;
    };
    static tier: {
        help: string;
        type: string;
        default: string;
        options: string[];
    };
    static UI: {
        searching: string;
        missingDeps: string;
        completed: string;
    };
    /**
     * @param {Partial<CnaiSearchAgent>} [data] Initial state
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Options
     */
    constructor(data?: Partial<CnaiSearchAgent>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Query for searching Golden Standards or Workflows */ query: string;
    /** @type {number} Maximum number of search results */ limit: number;
    /** @type {'L0' | 'L1' | 'L2' | 'all'} Target fractal tier */ tier: "L0" | "L1" | "L2" | "all";
    /**
     * Resolves raw search hits into standardized Projection instances.
     * @param {Array<Record<string, any>>} hits
     * @returns {Projection[]}
     */
    _toProjections(hits: Array<Record<string, any>>): Projection[];
    /**
     * Runs the search task against injected fractalIndexer or vectorDb + embedder.
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
import { Model } from '@nan0web/types';
import { Projection } from '../index/Projection.js';
