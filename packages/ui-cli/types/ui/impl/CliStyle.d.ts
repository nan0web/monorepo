/**
 * CliStyle — semantic ANSI formatter for template messages with typed tokens.
 */
export class CliStyle {
    /**
     * Returns true when ANSI coloring should be disabled.
     * @param {{ noColor?: boolean, isTTY?: boolean }} [options] Formatting options
     * @returns {boolean} True if plain output should be used
     */
    static shouldDisableColor(options?: {
        noColor?: boolean;
        isTTY?: boolean;
    }): boolean;
    /**
     * Wraps text with ANSI escape sequence for the given semantic tone.
     * @param {string} text Raw text
     * @param {string} [tone='value'] Semantic tone name
     * @param {{ noColor?: boolean, isTTY?: boolean }} [options] Formatting options
     * @returns {string} Styled or plain text
     */
    static tone(text: string, tone?: string, options?: {
        noColor?: boolean;
        isTTY?: boolean;
    }): string;
    /**
     * Formats a `{ template, tokens }` message by substituting each `{key}` placeholder.
     * @param {{ template?: string, tokens?: Record<string, { text?: string, tone?: string } | string> }} metric Template contract
     * @param {{ noColor?: boolean, isTTY?: boolean }} [options] Formatting options
     * @returns {string} Formatted line
     */
    static formatTemplate(metric: {
        template?: string;
        tokens?: Record<string, {
            text?: string;
            tone?: string;
        } | string>;
    }, options?: {
        noColor?: boolean;
        isTTY?: boolean;
    }): string;
}
