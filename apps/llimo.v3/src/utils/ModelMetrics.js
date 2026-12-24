const LOCAL_PROVIDERS = new Set(['local', 'ollama', 'lmstudio', 'llamacpp', 'vllm'])
const numberFormatter = new Intl.NumberFormat('en-US')

export const STRATEGY_TABLE_COLUMNS = [
	'#',
	'PROVIDER',
	'MODEL',
	'CONTEXT',
	'IN $1/M',
	'OUT $1/M',
	'CACHE $1/M',
	'SPEED T/s',
	'LOCAL',
	'PRIV',
]

export const STRATEGY_TABLE_ALIGNS = [
	'right',
	'left',
	'left',
	'right',
	'right',
	'right',
	'right',
	'right',
	'right',
	'right',
]

/**
 * Computes privacy score (0–10) for an AI provider.
 * @param {string} provider
 * @returns {number}
 */
export function resolvePrivacyScore(provider) {
	const name = String(provider || '').toLowerCase()
	if (LOCAL_PROVIDERS.has(name)) return 10
	if (name === 'hetzner') return 9
	if (['mistral', 'cerebras', 'groq'].includes(name)) return 6
	if (['anthropic', 'openai', 'google', 'deepseek'].includes(name)) return 4
	if (name === 'openrouter') return 3
	return 2
}

/**
 * Aggregates canonical stats.jsonl records by `${modelId}@${provider}`.
 * @param {Array<Record<string, any>>} records
 * @returns {Map<string, { calls: number, total: { input: number, output: number, cached: number }, avgSpeed: number, avgHallucinationRate: number, cost: number }>}
 */
export function aggregateLocalStats(records = []) {
	const buckets = new Map()
	for (const rec of records) {
		if (!rec?.modelId || !rec?.provider) continue
		const key = `${rec.modelId}@${rec.provider}`
		const b = buckets.get(key) || {
			calls: 0,
			input: 0,
			output: 0,
			cached: 0,
			speedSum: 0,
			speedCount: 0,
			hrSum: 0,
			hrCount: 0,
			cost: 0,
		}
		b.calls++
		b.input += rec.inputTokens || 0
		b.output += rec.outputTokens || 0
		b.cached += rec.cachedTokens ?? rec.cacheTokens ?? 0
		if (typeof rec.speed === 'number' && rec.speed > 0) {
			b.speedSum += rec.speed
			b.speedCount++
		}
		if (typeof rec.hallucinationRate === 'number') {
			b.hrSum += rec.hallucinationRate
			b.hrCount++
		}
		b.cost += rec.cost || 0
		buckets.set(key, b)
	}
	const out = new Map()
	for (const [key, b] of buckets.entries()) {
		out.set(key, {
			calls: b.calls,
			total: { input: b.input, output: b.output, cached: b.cached },
			avgSpeed: b.speedCount > 0 ? b.speedSum / b.speedCount : 0,
			avgHallucinationRate: b.hrCount > 0 ? b.hrSum / b.hrCount : 0,
			cost: b.cost,
		})
	}
	return out
}

/**
 * Formats local call count and average hallucination rate for table column.
 * @param {{ calls?: number, avgHallucinationRate?: number } | null | undefined} stat
 * @returns {string}
 */
export function formatLocalColumn(stat) {
	if (!stat || !stat.calls) return '-'
	return `${stat.calls}c/${Math.round((stat.avgHallucinationRate || 0) * 100)}%`
}

/**
 * Formats token price ($/1M) for table display.
 * @param {number | null | undefined} value
 * @returns {string}
 */
export function formatModelPrice(value) {
	if (value === null || value === undefined) return '-'
	const num = Number(value)
	if (Number.isNaN(num) || num < 0) return '-'
	if (num === 0) return 'free'
	return num < 0.01 ? `$${num.toFixed(4)}` : `$${num.toFixed(2)}`
}

/**
 * Splits `modelId@provider` or resolves model info from AI instance.
 * @param {string} modelKey
 * @param {any} [ai]
 * @returns {Record<string, any>}
 */
function lookupModelInfo(modelKey, ai) {
	const found = typeof ai?.findModel === 'function' ? ai.findModel(modelKey) : null
	if (found) return found
	const map = typeof ai?.getModelsMap === 'function' ? ai.getModelsMap() : ai?.models
	if (map instanceof Map && map.has(modelKey)) return map.get(modelKey)
	const raw = String(modelKey || '')
	const atIdx = raw.lastIndexOf('@')
	if (atIdx > 0 && atIdx < raw.length - 1) {
		return { id: raw.slice(0, atIdx), provider: raw.slice(atIdx + 1) }
	}
	return { id: raw, provider: '-' }
}

/**
 * Resolves table row and structured JSON detail for a model in strategy queue.
 * @param {string} modelKey
 * @param {any} ai
 * @param {Map<string, any>} stats
 * @param {number} [index=0]
 * @returns {{ detail: Record<string, any>, row: Record<string, string> }}
 */
export function resolveModelMetrics(modelKey, ai, stats, index = 0) {
	const info = lookupModelInfo(modelKey, ai)
	const id = info.id || modelKey
	const provider = info.provider || '-'
	const fullKey = `${id}@${provider}`
	const local = stats.get(fullKey) || stats.get(modelKey) || null
	const privacy = resolvePrivacyScore(provider)
	const pricing = info.pricing || {}
	const contextLength = Number(info.context_length || 0)

	const row = {
		'#': String(index + 1),
		PROVIDER: provider,
		MODEL: id,
		CONTEXT: contextLength > 0 ? numberFormatter.format(contextLength) : '-',
		'IN $1/M': formatModelPrice(pricing.prompt),
		'OUT $1/M': formatModelPrice(pricing.completion),
		'CACHE $1/M': pricing.input_cache_read > 0 ? formatModelPrice(pricing.input_cache_read) : '-',
		'SPEED T/s': pricing.speed > 0 ? numberFormatter.format(pricing.speed) : '-',
		LOCAL: formatLocalColumn(local),
		PRIV: String(privacy),
	}

	const detail = {
		index: index + 1,
		key: modelKey,
		id,
		provider,
		context_length: contextLength,
		pricing,
		local,
		privacy,
	}

	return { detail, row }
}
