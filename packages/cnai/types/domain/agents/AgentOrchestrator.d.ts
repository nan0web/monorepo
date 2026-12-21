/**
 * AgentOrchestrator — manages and executes subagents based on intent.
 */
export class AgentOrchestrator extends Model {
    static $agents: {
        [SysBuildAgent.alias]: typeof SysBuildAgent;
        'cnai:refactor': typeof CnaiRefactorAgent;
        'cnai:search': typeof CnaiSearchAgent;
    };
    static intent: {
        help: string;
        default: {};
    };
    /**
     * @param {Partial<AgentOrchestrator>} [data] Initial state
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Options
     */
    constructor(data?: Partial<AgentOrchestrator>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {any} Intent object with task and context */ intent: any;
    /**
     * Executes the requested agent task.
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
import { Model } from '@nan0web/types';
import { SysBuildAgent } from './SysBuildAgent.js';
import { CnaiRefactorAgent } from './CnaiRefactorAgent.js';
import { CnaiSearchAgent } from './CnaiSearchAgent.js';
