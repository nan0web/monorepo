/**
 * Computes privacy score (0–10) for an AI provider.
 * @param {string} provider
 * @returns {number}
 */
export function resolvePrivacyScore(provider: string): number;
/**
 * Aggregates canonical stats.jsonl records by `${modelId}@${provider}`.
 * @param {Array<Record<string, any>>} records
 * @returns {Map<string, { calls: number, totalTokens: number, avgSpeed: number, avgHallucinationRate: number, cost: number }>}
 */
export function aggregateLocalStats(records?: Array<Record<string, any>>): Map<string, {
    calls: number;
    totalTokens: number;
    avgSpeed: number;
    avgHallucinationRate: number;
    cost: number;
}>;
/**
 * LlimoApp — main domain model as app for llimo.v3
 */
export class LlimoApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
    };
    static command: {
        help: string;
        options: (typeof StrategyApp | typeof ChatSessionModel | typeof StatsReportModel | typeof WorkflowApp | typeof InspectorApp | typeof PipelineApp | typeof ModelsModel | typeof AgentsDocument)[];
        positional: boolean;
        default: typeof ChatSessionModel;
    };
    /**
     * @param {Partial<LlimoApp>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<LlimoApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {any} Command to execute */ command: any;
    runModels(): AsyncGenerator<any, void, unknown>;
    run(): AsyncGenerator<any, any, any>;
}
import { ModelAsApp } from '@nan0web/ui';
import { StrategyApp } from '../strategy/AiStrategyModel.js';
import { ChatSessionModel } from './ChatSessionModel.js';
import { StatsReportModel } from '../stats/StatsReportModel.js';
import { WorkflowApp } from '../workflow/WorkflowApp.js';
import InspectorApp from '@nan0web/inspect/ui/cli';
import { PipelineApp } from '../pipeline/PipelineApp.js';
import { ModelsModel } from '@nan0web/cnai';
import { AgentsDocument } from '@nan0web/cnai';
