/**
 * ModelsModel — lists, filters, and exports available LLM models and pricing.
 */
export class ModelsModel extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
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
        default: boolean;
    };
    static noCache: {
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
    /** @type {boolean} Bypass model cache */ noCache: boolean;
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
    };
    supports_tools: boolean;
};
import { ModelAsApp } from '@nan0web/ui-cli';
