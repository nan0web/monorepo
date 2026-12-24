/**
 * Computes privacy score (0–10) for an AI provider.
 * @param {string} provider
 * @returns {number}
 */
export function resolvePrivacyScore(provider: string): number;
/**
 * Aggregates canonical stats.jsonl records by `${modelId}@${provider}`.
 * @param {Array<Record<string, any>>} records
 * @returns {Map<string, { calls: number, total: { input: number, output: number, cached: number }, avgSpeed: number, avgHallucinationRate: number, cost: number }>}
 */
export function aggregateLocalStats(records?: Array<Record<string, any>>): Map<string, {
    calls: number;
    total: {
        input: number;
        output: number;
        cached: number;
    };
    avgSpeed: number;
    avgHallucinationRate: number;
    cost: number;
}>;
/**
 * Formats local call count and average hallucination rate for table column.
 * @param {{ calls?: number, avgHallucinationRate?: number } | null | undefined} stat
 * @returns {string}
 */
export function formatLocalColumn(stat: {
    calls?: number;
    avgHallucinationRate?: number;
} | null | undefined): string;
/**
 * Formats token price ($/1M) for table display.
 * @param {number | null | undefined} value
 * @returns {string}
 */
export function formatModelPrice(value: number | null | undefined): string;
/**
 * Resolves table row and structured JSON detail for a model in strategy queue.
 * @param {string} modelKey
 * @param {any} ai
 * @param {Map<string, any>} stats
 * @param {number} [index=0]
 * @returns {{ detail: Record<string, any>, row: Record<string, string> }}
 */
export function resolveModelMetrics(modelKey: string, ai: any, stats: Map<string, any>, index?: number): {
    detail: Record<string, any>;
    row: Record<string, string>;
};
export const STRATEGY_TABLE_COLUMNS: string[];
export const STRATEGY_TABLE_ALIGNS: string[];
