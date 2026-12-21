/**
 * Simple diff patch applicator supporting basic unified diff or +/- line changes.
 * @param {string} original
 * @param {string} patchText
 * @returns {string}
 */
export function applyPatch(original: string, patchText: string): string;
/**
 * Validates and applies file updates from a parsed boundary response.
 * @param {any} session ChatSessionModel instance
 * @param {{ files: Array<{ filename: string, content: string, startLine?: number, lineCount?: number }> }} parsed
 * @param {Record<string, string>} UI
 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, boolean | number | string[], any>}
 */
export function processFileChanges(session: any, parsed: {
    files: Array<{
        filename: string;
        content: string;
        startLine?: number;
        lineCount?: number;
    }>;
}, UI: Record<string, string>): AsyncGenerator<import("@nan0web/ui").Intent, boolean | number | string[], any>;
