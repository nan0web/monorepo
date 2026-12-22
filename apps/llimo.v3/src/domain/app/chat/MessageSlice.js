export const MESSAGE_SLICE_HELP = 'Message slice (1-based or negative from end): 1, -1, 2..5, -3..-1, 2.., ..3, -2.., ..-1, 1,3..5,-1'

/**
 * Resolves a single 1-based or negative index to a 0-based integer.
 * @param {string} raw
 * @param {number} total
 * @returns {number}
 */
function resolveOneBased(raw, total) {
	if (!/^-?\d+$/.test(raw)) {
		throw new Error(`Invalid message index: "${raw}"`)
	}
	const num = Number(raw)
	if (num === 0) {
		throw new Error('Message index is 1-based and cannot be 0')
	}
	return num > 0 ? num - 1 : total + num
}

/**
 * Adds indices from a single slice token into the destination Set.
 * @param {string} part
 * @param {number} total
 * @param {Set<number>} out
 */
function applySliceToken(part, total, out) {
	if (part.includes('..')) {
		const segments = part.split('..')
		if (segments.length !== 2) {
			throw new Error(`Invalid message range: "${part}"`)
		}
		const [startRaw, endRaw] = segments.map((s) => s.trim())
		const start = startRaw === '' ? 0 : resolveOneBased(startRaw, total)
		const end = endRaw === '' ? total - 1 : resolveOneBased(endRaw, total)
		const lo = Math.max(0, start)
		const hi = Math.min(total - 1, end)
		for (let i = lo; i <= hi; i++) out.add(i)
		return
	}
	const idx = resolveOneBased(part, total)
	if (idx >= 0 && idx < total) out.add(idx)
}

/**
 * Parses a slice-style `--msg` specification into unique 0-based indices.
 * @param {string | null | undefined} spec
 * @param {number} total
 * @returns {number[]}
 */
export function parseMessageSlice(spec, total) {
	const count = Number(total) || 0
	if (count <= 0) return []
	const normalized = String(spec ?? '').trim()
	if (!normalized) {
		return Array.from({ length: count }, (_, i) => i)
	}
	const out = new Set()
	for (const rawPart of normalized.split(',')) {
		const part = rawPart.trim()
		if (!part) continue
		applySliceToken(part, count, out)
	}
	return [...out]
}
