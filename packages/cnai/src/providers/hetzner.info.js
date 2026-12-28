import { ModelInfo } from '../domain/core/ModelInfo.js'
import { Pricing } from '../domain/core/Pricing.js'
import { HETZNER_PRICING } from './hetzner.pricing.js'

/**
 * Supported Models for Hetzner Inference
 * Base URL: https://inference.hetzner.com/v1
 */
const HETZNER_MODELS_DATA = {
	'Aleph-Alpha/Bienenelfe-1': {
		context_length: 262_144,
		maximum_output: 8_192,
		supports_tools: true,
		volume: 78e9,
	},
	'Aleph-Alpha/Kolibri-1': {
		context_length: 262_144,
		maximum_output: 8_192,
		supports_tools: true,
		volume: 78e9,
	},
	'BAAI/bge-m3': {
		context_length: 8_192,
		maximum_output: 8_192,
		supports_tools: false,
	},
	'zai-org/GLM-5.3': {
		context_length: 1_048_576,
		maximum_output: 8_192,
		supports_tools: true,
	},
	'zai-org/GLM-5.3-Flash': {
		context_length: 1_048_576,
		maximum_output: 8_192,
		supports_tools: true,
	},
	'Qwen/Qwen4-35B-A3B': {
		context_length: 1_048_576,
		maximum_output: 8_192,
		supports_tools: true,
		volume: 35e9,
	},
}

/**
 * Normalizes Hetzner model ID for deduplication (case-insensitive + z-ai/zai-org alias).
 * @param {string} id
 * @returns {string}
 */
function canonicalKey(id = '') {
	return id.toLowerCase().replace(/^zai-org\//, 'z-ai/')
}

/**
 * Counts uppercase characters to prefer canonical casing when deduplicating.
 * @param {string} id
 * @returns {number}
 */
function casingScore(id = '') {
	return (id.match(/[A-Z]/g) || []).length
}

/**
 * Deduplicates provider model entries by canonical key, keeping canonical casing.
 * @param {object[]} models
 * @returns {object[]}
 */
function deduplicateModels(models = []) {
	const best = new Map()
	for (const m of models) {
		const key = canonicalKey(m?.id)
		if (!key) continue
		const prev = best.get(key)
		if (!prev || casingScore(m.id) > casingScore(prev.id)) {
			best.set(key, m)
		}
	}
	return Array.from(best.values())
}

/**
 * Converts raw provider model objects into unified ModelInfo instances.
 * @param {object[]} models
 * @returns {ModelInfo[]}
 */
function makeFlat(models = []) {
	return deduplicateModels(models).map((m) => {
		const staticInfo = HETZNER_MODELS_DATA[m.id] || {}
		const priceOverride = HETZNER_PRICING[m.id] || HETZNER_PRICING[m.id?.toLowerCase()]
		const pricingInput = m.pricing ||
			priceOverride ||
			staticInfo.pricing || {
				prompt: -1,
				completion: -1,
			}
		const scores = priceOverride?.scores || staticInfo.scores || m.scores || {}
		const supportsTools =
			priceOverride?.supports_tools ?? staticInfo.supports_tools ?? m.supports_tools ?? false
		return new ModelInfo({
			...m,
			...staticInfo,
			provider: 'hetzner',
			context_length: staticInfo.context_length || m.context_length || m.max_model_len || 32_768,
			maximum_output: staticInfo.maximum_output || m.maximum_output || 8_192,
			pricing: new Pricing(pricingInput),
			supports_tools: supportsTools,
			scores,
		})
	})
}

export default {
	makeFlat,
	freeModels: [],
	models: [
		{
			id: 'Aleph-Alpha/Bienenelfe-1',
			object: 'model',
			created: 0,
			owned_by: 'Hetzner',
		},
		{
			id: 'Aleph-Alpha/Kolibri-1',
			object: 'model',
			created: 0,
			owned_by: 'Hetzner',
		},
		{
			id: 'BAAI/bge-m3',
			object: 'model',
			created: 0,
			owned_by: 'Hetzner',
		},
		{
			id: 'zai-org/GLM-5.3',
			object: 'model',
			created: 0,
			owned_by: 'Hetzner',
		},
		{
			id: 'zai-org/GLM-5.3-Flash',
			object: 'model',
			created: 0,
			owned_by: 'Hetzner',
		},
		{
			id: 'Qwen/Qwen4-35B-A3B',
			object: 'model',
			created: 0,
			owned_by: 'Hetzner',
		},
	],
}
