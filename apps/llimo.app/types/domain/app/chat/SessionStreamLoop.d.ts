/** Resolves model info via `ai.findModel()`, parsing `<modelId>@<provider>` before falling back to openrouter. */
export function resolveModelInfo(ai: any, modelId: any): any;
/** Loads conversation history from a session's messages.jsonl. */
export function loadSessionHistory(sessionDb: any): Promise<{
    role: any;
    content: any;
}[]>;
/** Appends a trace event to session_trace.jsonl. */
export function logTrace(currentDb: any, event: any): Promise<void>;
export function deduplicateLsTargets(targets?: any[]): string[];
/** Gathers user input, builds messages, and streams a valid boundary response across the model queue. */
export function processInput(session: any, ctx: any, UI: any, inputSchema: any): AsyncGenerator<any, string | boolean | import("@nan0web/ui/src/core/Intent.js").ResultIntent, any>;
/** Processes agent commands (@ls, @get, @search, @workflow) and @bash blocks. */
export function processRequests(session: any, parsed: any, modifiedFiles: any, ctx: any, UI: any): AsyncGenerator<any, boolean | import("@nan0web/ui/src/core/Intent.js").ResultIntent, any>;
import { createSessionStats } from './SessionMeta.js';
import { recordSessionCall } from './SessionMeta.js';
import { formatSessionSummary } from './SessionMeta.js';
import { extractTitleText } from './SessionMeta.js';
import { saveSessionMeta } from './SessionMeta.js';
export { createSessionStats, recordSessionCall, formatSessionSummary, extractTitleText, saveSessionMeta };
