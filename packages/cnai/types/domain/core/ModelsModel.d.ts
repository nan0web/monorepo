/**
 * Normalizes heterogeneous benchmark scores into a comparable 0–100 score.
 * Returns null for embedding models or models without benchmark data.
 * @param {Record<string, any>} [scores]
 * @returns {number | null}
 */
export function normalizeScore(scores?: Record<string, any>): number | null;
/**
 * ModelsModel — lists, filters, and exports available LLM models and pricing.
 */
export class ModelsModel extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        usageExamples: string[];
    };
    static filter: {
        help: string;
        type: string;
        alias: string;
        default: string;
        positional: boolean;
    };
    static format: {
        help: string;
        type: string;
        options: string[];
        default: string;
    };
    static noHeader: {
        help: string;
        type: string;
        alias: string;
        default: boolean;
    };
    static width: {
        help: string;
        type: string;
        default: string;
    };
    static noCache: {
        help: string;
        type: string;
        default: boolean;
    };
    static verbose: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * @param {Partial<ModelsModel>} [data] Initial state
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions> & { modelProvider?: any }} [options] Model options
     */
    constructor(data?: Partial<ModelsModel>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions> & {
        modelProvider?: any;
    });
    /** @type {string} Filter expression */ filter: string;
    /** @type {'table' | 'compact' | 'tsv' | 'json'} Output format */ format: "table" | "compact" | "tsv" | "json";
    /** @type {boolean} Omit header row */ noHeader: boolean;
    /** @type {boolean | string | number[]} Column widths */ width: boolean | string | number[];
    /** @type {boolean} Bypass model cache */ noCache: boolean;
    /** @type {boolean} Show source and cache trace */ verbose: boolean;
    /**
     * Executes the models listing command.
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
export type ModelRow = {
    provider: string;
    id: string;
    name: string;
    context_length: number;
    maximum_output: number;
    pricing: {
        prompt: number;
        completion: number;
        input_cache_read: number;
        speed: number;
    };
    scores: Record<string, any>;
    supports_tools: boolean;
};
import { ModelAsApp } from '@nan0web/ui-cli';
