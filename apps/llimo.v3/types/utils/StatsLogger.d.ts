/**
 * StatsLogger - logs AI model performance to ~/.llimo/stats.jsonl
 */
export class StatsLogger {
    /**
     * Get absolute path to the stats.jsonl file
     * @param {string} [customBase]
     * @returns {string}
     */
    static getStatsPath(customBase?: string): string;
    /**
     * Log a performance metric
     * @param {Object} metrics
     * @param {string} metrics.modelId
     * @param {string} metrics.provider
     * @param {number} metrics.inputTokens
     * @param {number} metrics.outputTokens
     * @param {number} [metrics.cachedTokens]
     * @param {number} metrics.speed - tokens / sec
     * @param {number} metrics.taskDuration - seconds
     * @param {number} metrics.cost - USD
     * @param {number} [metrics.hallucinationRate] - Jaccard dissimilarity H_r (0..1)
     * @param {number} [metrics.missingCount] - Declared but missing targets count
     * @param {number} [metrics.unexpectedCount] - Emitted but undeclared targets count
     * @param {string} [customBase]
     * @returns {Promise<void>}
     */
    static log(metrics: {
        modelId: string;
        provider: string;
        inputTokens: number;
        outputTokens: number;
        cachedTokens?: number | undefined;
        speed: number;
        taskDuration: number;
        cost: number;
        hallucinationRate?: number | undefined;
        missingCount?: number | undefined;
        unexpectedCount?: number | undefined;
    }, customBase?: string): Promise<void>;
    /**
     * Read all logged stats
     * @param {string} [customBase]
     * @returns {Promise<Array<Object>>}
     */
    static readAll(customBase?: string): Promise<Array<any>>;
    /**
     * Formats token, cache, speed, duration, and cost fields for UI metrics summary.
     * @param {{ promptTokens: number, completionTokens: number, cacheTokens?: number | null }} usage
     * @param {number} elapsed
     * @param {number} cost
     * @returns {Record<string, string>}
     */
    static formatMetrics(usage: {
        promptTokens: number;
        completionTokens: number;
        cacheTokens?: number | null;
    }, elapsed: number, cost: number): Record<string, string>;
}
