/** Creates an accumulator for session-level LLM usage and cost stats. */
export function createSessionStats() {
	return { promptTokens: 0, completionTokens: 0, cacheTokens: 0, cost: 0, calls: 0 }
}

/** Adds a single LLM call's usage and cost to session stats. */
export function recordSessionCall(stats, usage, cost = 0) {
	if (!stats) return
	stats.calls += 1
	stats.promptTokens += Number(usage?.promptTokens) || 0
	stats.completionTokens += Number(usage?.completionTokens) || 0
	stats.cacheTokens += Number(usage?.cacheTokens) > 0 ? Number(usage.cacheTokens) : 0
	stats.cost += Number(cost) || 0
}

/** Formats aggregated session usage and cost as a single summary line. */
export function formatSessionSummary(stats) {
	const s = stats || createSessionStats()
	const cache = s.cacheTokens > 0 ? `${s.cacheTokens.toLocaleString('en-US')}T` : '-'
	return `Session total (${s.calls} calls): Prompt ${s.promptTokens.toLocaleString('en-US')}T | Completion ${s.completionTokens.toLocaleString('en-US')}T | Cache ${cache} | Cost $${s.cost.toFixed(6)}`
}

/** Extracts a single clean title line from a ---boundary:@title--- block. */
export function extractTitleText(content) {
	return String(content || '')
		.split(/\r?\n/)
		.map((l) => l.trim())
		.find(Boolean)
		?.replace(/^#+\s*/, '') || ''
}

/** Merges and saves session metadata into `meta` without an explicit extension. */
export async function saveSessionMeta(currentDb, patch = {}) {
	if (!currentDb || typeof currentDb.saveDocument !== 'function') return null
	const existing = (typeof currentDb.loadDocument === 'function'
		? await currentDb.loadDocument('meta').catch(() => null)
		: null) || {}
	const next = { ...existing, ...patch, updatedAt: new Date().toISOString() }
	await currentDb.saveDocument('meta', next)
	return next
}
