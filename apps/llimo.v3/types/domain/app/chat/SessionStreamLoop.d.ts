/**
 * Resolves model info via `ai.findModel()`, parsing `<modelId>@<provider>` before falling back to openrouter.
 * @param {any} ai AI engine
 * @param {string} modelId Requested model identifier
 * @returns {{ id: string, provider: string, [key: string]: any }}
 */
export function resolveModelInfo(ai: any, modelId: string): {
    id: string;
    provider: string;
    [key: string]: any;
};
/**
 * Loads conversation history from a session's messages.jsonl.
 * @param {any} sessionDb DBFS instance for the session directory
 * @returns {Promise<Array<{ role: string, content: string }>>}
 */
export function loadSessionHistory(sessionDb: any): Promise<Array<{
    role: string;
    content: string;
}>>;
/**
 * Appends a trace event to session_trace.jsonl.
 * @param {any} currentDb
 * @param {any} event
 * @returns {Promise<void>}
 */
export function logTrace(currentDb: any, event: any): Promise<void>;
/**
 * Gathers user input, builds messages, and streams a valid boundary response across the model queue.
 * @param {any} session ChatSessionModel instance
 * @param {any} ctx ChatSessionContext
 * @param {Record<string, string>} UI
 * @param {any} inputSchema
 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, boolean | string, any>}
 */
export function processInput(session: any, ctx: any, UI: Record<string, string>, inputSchema: any): AsyncGenerator<import("@nan0web/ui").Intent, boolean | string, any>;
/**
 * Processes agent commands (@ls, @get, @search, @workflow) and @bash blocks.
 * @param {any} session
 * @param {any} parsed
 * @param {string[]} modifiedFiles
 * @param {any} ctx
 * @param {Record<string, string>} UI
 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, boolean | import('@nan0web/ui').ResultIntent, any>}
 */
export function processRequests(session: any, parsed: any, modifiedFiles: string[], ctx: any, UI: Record<string, string>): AsyncGenerator<import("@nan0web/ui").Intent, boolean | import("@nan0web/ui").ResultIntent, any>;
