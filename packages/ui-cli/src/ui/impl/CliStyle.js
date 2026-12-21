const ANSI = {
	reset: '\x1b[0m',
	muted: '\x1b[90m',
	accent: '\x1b[36m',
	thought: '\x1b[35m',
	success: '\x1b[32m',
	value: '\x1b[37m',
	cost: '\x1b[33m',
}

/**
 * CliStyle — semantic ANSI formatter for template messages with typed tokens.
 */
export class CliStyle {
	/**
	 * Returns true when ANSI coloring should be disabled.
	 * @param {{ noColor?: boolean, isTTY?: boolean }} [options] Formatting options
	 * @returns {boolean} True if plain output should be used
	 */
	static shouldDisableColor(options = {}) {
		if (options.noColor) return true
		if (process.env.NO_COLOR) return true
		if (options.isTTY === false) return true
		return false
	}

	/**
	 * Wraps text with ANSI escape sequence for the given semantic tone.
	 * @param {string} text Raw text
	 * @param {string} [tone='value'] Semantic tone name
	 * @param {{ noColor?: boolean, isTTY?: boolean }} [options] Formatting options
	 * @returns {string} Styled or plain text
	 */
	static tone(text, tone = 'value', options = {}) {
		const value = String(text ?? '')
		if (CliStyle.shouldDisableColor(options)) return value
		const code = ANSI[tone] || ''
		return code ? `${code}${value}${ANSI.reset}` : value
	}

	/**
	 * Formats a `{ template, tokens }` message by substituting each `{key}` placeholder.
	 * @param {{ template?: string, tokens?: Record<string, { text?: string, tone?: string } | string> }} metric Template contract
	 * @param {{ noColor?: boolean, isTTY?: boolean }} [options] Formatting options
	 * @returns {string} Formatted line
	 */
	static formatTemplate(metric, options = {}) {
		const template = String(metric?.template ?? '')
		const tokens = metric?.tokens || {}
		return template.replace(/\{(\w+)\}/g, (match, key) => {
			if (!Object.prototype.hasOwnProperty.call(tokens, key)) return match
			const entry = tokens[key]
			if (entry && typeof entry === 'object') {
				return CliStyle.tone(entry.text ?? '', entry.tone || 'value', options)
			}
			return String(entry ?? '')
		})
	}
}
