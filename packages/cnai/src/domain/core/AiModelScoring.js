import { ModelInfo } from './ModelInfo.js'
import { AiStrategy } from './AiStrategy.js'

/**
 * Finance multiplier for model scoring.
 * @param {ModelInfo} model
 * @param {AiStrategy} strategy
 * @returns {number}
 */
function scoreFinance(model, strategy) {
	const isFree = model.pricing.prompt === 0 && model.pricing.completion === 0
	if (strategy.finance === 'free') {
		return isFree ? 1.5 : 0
	}
	if (strategy.finance === 'cheap') {
		return isFree ? 1.5 : 1 / (1 + model.pricing.completion * 1000)
	}
	return 1.0
}

/**
 * Volume multiplier based on parameter count.
 * @param {ModelInfo} model
 * @param {AiStrategy} strategy
 * @returns {number}
 */
function scoreVolume(model, strategy) {
	const vol = model.volume || 0
	if (!vol) return 1.0

	if (strategy.volume === 'high') {
		return vol >= 100e9 ? 1.5 : vol >= 30e9 ? 1.0 : 0.3
	}
	if (strategy.volume === 'low') {
		return vol <= 20e9 ? 1.5 : vol <= 50e9 ? 1.0 : 0.3
	}
	return 1.0
}

/**
 * Speed multiplier based on throughput or volume heuristic.
 * @param {ModelInfo} model
 * @param {AiStrategy} strategy
 * @returns {number}
 */
function scoreSpeed(model, strategy) {
	if (strategy.speed !== 'fast') return 1.0
	if (model.pricing.speed > 0) {
		return model.pricing.speed >= 100 ? 1.5 : model.pricing.speed >= 30 ? 1.0 : 0.5
	}
	return (model.volume || 0) > 100e9 ? 0.5 : 1.0
}

/**
 * Context length fit multiplier.
 * @param {ModelInfo} model
 * @param {number} estimatedTokens
 * @returns {number}
 */
function scoreContextFit(model, estimatedTokens) {
	if (!model.context_length || !estimatedTokens) return 1.0
	const ratio = model.context_length / (estimatedTokens + 1000)
	if (ratio >= 3) return 1.3
	if (ratio >= 1.5) return 1.1
	if (ratio >= 1) return 1.0
	return 0
}

/**
 * Multiplicative scoring matrix: if any factor is 0, final score is 0.
 * @param {ModelInfo} model
 * @param {AiStrategy} strategy
 * @param {number} estimatedTokens
 * @returns {number}
 */
export function computeModelScore(model, strategy, estimatedTokens) {
	if (strategy.shouldChangeModel(model, estimatedTokens)) return 0

	const multipliers = [
		scoreFinance(model, strategy),
		scoreVolume(model, strategy),
		scoreSpeed(model, strategy),
		scoreContextFit(model, estimatedTokens),
	]
	return multipliers.reduce((acc, m) => acc * m, 100)
}

/**
 * Builds a queue of fallback models sorted by their score descending.
 * @param {Iterable<ModelInfo>} models
 * @param {AiStrategy} strategy
 * @param {number} [estimatedTokens=1000]
 * @param {Set<string>} [triedModels]
 * @param {Set<string>} [blacklistedModels]
 * @returns {ModelInfo[]}
 */
export function buildFallbackQueue(
	models,
	strategy,
	estimatedTokens = 1000,
	triedModels = new Set(),
	blacklistedModels = new Set()
) {
	const scores = new Map()
	const candidates = Array.from(models).filter((info) => {
		if (!info?.provider) return false
		const cacheKey = info.id + '@' + info.provider
		if (triedModels.has(cacheKey) || blacklistedModels.has(cacheKey)) return false
		const score = computeModelScore(info, strategy, estimatedTokens)
		if (score <= 0) return false
		scores.set(info, score)
		return true
	})

	candidates.sort((a, b) => (scores.get(b) || 0) - (scores.get(a) || 0))
	return candidates
}

/**
 * Normalizes various model collection inputs into a Map<string, ModelInfo>.
 * @param {any} models
 * @returns {Map<string, any>}
 */
export function normalizeModelsMap(models) {
	const map = new Map()
	if (models instanceof Map) {
		for (const [id, value] of models) {
			const item = Array.isArray(value) ? value[0] : value
			if (item) map.set(id, new ModelInfo(item))
		}
		return map
	}
	if (!Array.isArray(models)) return map

	for (const entry of models) {
		if (Array.isArray(entry)) {
			const [id, value] = entry
			const item = Array.isArray(value) ? value[0] : value
			if (item) map.set(id, new ModelInfo(item))
		} else if (entry?.providers && Array.isArray(entry.providers)) {
			for (const prov of entry.providers) {
				const prefixedId = `${entry.id}:${prov.provider}`
				const arr = map.get(prefixedId) ?? []
				arr.push(new ModelInfo({ ...entry, provider: prov.provider }))
				map.set(prefixedId, arr)
			}
		} else if (entry) {
			map.set(entry.id, new ModelInfo(entry))
		}
	}
	return map
}

/**
 * Searches models map by full or partial modelId.
 * @param {Map<string, ModelInfo>} models
 * @param {string} modelId
 * @returns {ModelInfo[]}
 */
export function searchModelsMap(models, modelId) {
	const str = String(modelId).toLowerCase()
	const parts = str.split(/[^\w]+/)
	const result = []
	for (const [id, info] of models.entries()) {
		const lc = String(id).toLowerCase()
		if (lc.includes(str) || parts.some((p) => lc.includes(p))) {
			result.push(info)
		}
	}
	return result.sort((a, b) => a.id.localeCompare(b.id))
}
