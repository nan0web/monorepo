/**
 * Formats a single-line preview for a session message.
 * @param {{ role?: string, content?: string }} msg
 * @param {number} [maxLen]
 * @returns {string}
 */
export function formatMessagePreview(msg: {
    role?: string;
    content?: string;
}, maxLen?: number): string;
/**
 * Resolves continuation state for `--continue`, `--from <N>`, and `--messages`.
 * @param {any} session
 * @param {any} ctx
 * @param {Record<string, string>} UI
 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, { pendingReplayAnswer: string | null, abortResult?: any }, any>}
 */
export function resolveContinueState(session: any, ctx: any, UI: Record<string, string>): AsyncGenerator<import("@nan0web/ui").Intent, {
    pendingReplayAnswer: string | null;
    abortResult?: any;
}, any>;
