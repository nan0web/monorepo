/**
 * Truncates long command stdout/stderr keeping head and tail lines/chars.
 * @param {string} text
 * @param {{ headLines?: number, tailLines?: number, maxChars?: number }} [options]
 * @returns {string}
 */
export function truncateOutput(text: string, options?: {
    headLines?: number;
    tailLines?: number;
    maxChars?: number;
}): string;
