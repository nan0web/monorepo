/** Resolves model info via `ai.findModel()`, parsing `<modelId>@<provider>` before falling back to openrouter. */
export function resolveModelInfo(ai: any, modelId: any): any;
/** Loads conversation history from a session's messages.jsonl. */
export function loadSessionHistory(sessionDb: any): Promise<{
    role: any;
    content: any;
}[]>;
/** Appends a trace event to session_trace.jsonl. */
export function logTrace(currentDb: any, event: any): Promise<void>;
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
/** Gathers user input, builds messages, and streams a valid boundary response across the model queue. */
export function processInput(session: any, ctx: any, UI: any, inputSchema: any): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent | import("@nan0web/ui/src/core/Intent.js").ProgressIntent, string | boolean | import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
/** Processes agent commands (@ls, @get, @search, @workflow) and @bash blocks. */
export function processRequests(session: any, parsed: any, modifiedFiles: any, ctx: any, UI: any): AsyncGenerator<any, boolean | import("@nan0web/ui/src/core/Intent.js").ResultIntent, any>;
