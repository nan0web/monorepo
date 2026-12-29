/**
 * LlimoApp — main domain model as app for llimo.v3
 */
export class LlimoApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
    };
    static refreshModels: {
        help: string;
        type: string;
        default: boolean;
    };
    static command: {
        help: string;
        options: (typeof StrategyApp | typeof ChatSessionModel | typeof StatsReportModel | typeof WorkflowApp | typeof InspectorApp | typeof PipelineApp | typeof PackCommand | typeof UnpackCommand | typeof ModelsModel | typeof AgentsDocument)[];
        positional: boolean;
        default: typeof ChatSessionModel;
    };
    /**
     * @param {Partial<LlimoApp>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<LlimoApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {any} Command to execute */ command: any;
    /** @type {boolean} Force refresh models cache */ refreshModels: boolean;
    runModels(): AsyncGenerator<any, void, unknown>;
    run(): AsyncGenerator<any, any, any>;
}
import { resolvePrivacyScore } from '../../utils/ModelMetrics.js';
import { aggregateLocalStats } from '../../utils/ModelMetrics.js';
import { formatLocalColumn } from '../../utils/ModelMetrics.js';
import { ModelAsApp } from '@nan0web/ui';
import { StrategyApp } from '../strategy/AiStrategyModel.js';
import { ChatSessionModel } from './ChatSessionModel.js';
import { StatsReportModel } from '../stats/StatsReportModel.js';
import { WorkflowApp } from '../workflow/WorkflowApp.js';
import InspectorApp from '@nan0web/inspect/ui/cli';
import { PipelineApp } from '../pipeline/PipelineApp.js';
import { PackCommand } from '../pack/PackCommands.js';
import { UnpackCommand } from '../pack/PackCommands.js';
import { ModelsModel } from '@nan0web/cnai';
import { AgentsDocument } from '@nan0web/cnai';
export { resolvePrivacyScore, aggregateLocalStats, formatLocalColumn };
