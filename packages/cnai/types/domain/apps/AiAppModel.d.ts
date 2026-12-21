/**
 * AiAppModel — domain model for AI toolkit management (RAG, Indexing, MCP).
 */
export class AiAppModel extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        emptyQuery: string;
        unknownCommand: string;
        missingRun: string;
    };
    static command: {
        help: string;
        options: (typeof ModelsModel | typeof AgentsDocument | typeof CheckIntent | typeof GetSourceIntent | typeof ListIndexIntent | typeof RefsIntent | typeof SearchSourcesIntent | typeof TaskIntent | typeof IndexWorkspaceApp | typeof SyncWorkspaceApp | typeof StoreApp | typeof PipelineApp | typeof UpdateApp)[];
        positional: boolean;
    };
    /**
     * Creates a new AiAppModel instance.
     * @param {Partial<AiAppModel>} [data] Initial state
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
     */
    constructor(data?: Partial<AiAppModel>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {any} Selected subcommand instance or string */ command: any;
    /**
     * Main execution entry point for AiAppModel.
     * Acts as a router, delegating execution to the appropriate subcommand.
     * @returns {AsyncGenerator<any, any, any>} Intent stream
     */
    run(): AsyncGenerator<any, any, any>;
    /**
     * Internal search for RAG and programmatic usage.
     * @param {number[] | Float32Array} vector Embedding vector
     * @param {object} [opts] Search options
     * @returns {Promise<Array<any>>} Ranked search results
     */
    internalSearch(vector: number[] | Float32Array, opts?: object): Promise<Array<any>>;
}
import { ModelAsApp } from '@nan0web/ui-cli';
import { ModelsModel } from '../core/ModelsModel.js';
import { AgentsDocument } from '../agents/AgentsDocument.js';
import { CheckIntent } from '../intents/CheckIntent.js';
import { GetSourceIntent } from '../intents/GetSourceIntent.js';
import { ListIndexIntent } from '../intents/ListIndexIntent.js';
import { RefsIntent } from '../intents/RefsIntent.js';
import { SearchSourcesIntent } from '../intents/SearchSourcesIntent.js';
import { TaskIntent } from '../intents/TaskIntent.js';
import { IndexWorkspaceApp } from './IndexWorkspaceApp.js';
import { SyncWorkspaceApp } from './SyncWorkspaceApp.js';
import { StoreApp } from './StoreApp.js';
import { PipelineApp } from './PipelineApp.js';
import { UpdateApp } from './UpdateApp.js';
