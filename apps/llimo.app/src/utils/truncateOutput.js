/**
 * Truncates long command stdout/stderr keeping head and tail lines/chars.
 * @param {string} text
 * @param {{ headLines?: number, tailLines?: number, maxChars?: number }} [options]
 * @returns {string}
 */
export function truncateOutput(text, options = {}) {
	const headLines = options.headLines ?? 40
	const tailLines = options.tailLines ?? 40
	const maxChars = options.maxChars ?? 6000
	const raw = String(text ?? '')
	if (!raw) return raw

	const lines = raw.split('\n')
	let out = raw
	if (lines.length > headLines + tailLines) {
		const omitted = lines.length - headLines - tailLines
		const head = lines.slice(0, headLines).join('\n')
		const tail = lines.slice(-tailLines).join('\n')
		out = `${head}\n\n... [${omitted} lines omitted] ...\n\n${tail}`
	}

	if (out.length > maxChars) {
		const half = Math.max(0, Math.floor((maxChars - 40) / 2))
		const omittedChars = out.length - half * 2
		out = `${out.slice(0, half)}\n... [${omittedChars} chars omitted] ...\n${out.slice(-half)}`
	}

	return out
}
