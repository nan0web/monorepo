/** Creates an accumulator for session-level LLM usage and cost stats. */
export function createSessionStats(): {
    promptTokens: number;
    completionTokens: number;
    cacheTokens: number;
    cost: number;
    calls: number;
};
/** Adds a single LLM call's usage and cost to session stats. */
export function recordSessionCall(stats: any, usage: any, cost?: number): void;
/** Formats aggregated session usage and cost as a single summary line. */
export function formatSessionSummary(stats: any): string;
/** Extracts a single clean title line from a ---boundary:@title--- block. */
export function extractTitleText(content: any): string;
/** Merges and saves session metadata into `meta` without an explicit extension. */
export function saveSessionMeta(currentDb: any, patch?: {}): Promise<any>;
