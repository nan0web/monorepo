/**
 * Declarative pricing (EUR per 1M tokens, excl. VAT), measured speed (tokens/s),
 * and benchmark scores for Hetzner Inference models.
 * Sources:
 * - Pricing: Hetzner Inference API documentation / product pricing pages.
 * - Speed: Direct empirical benchmark on https://inference.hetzner.com/v1/chat/completions (max_tokens=512, temp=0).
 * - Scores: Public benchmarks (MMLU, MMLU-Pro, LiveCodeBench, SWE-Atlas, DeepSWE, Arena Elo, MTEB).
 * Keys are lowercase for case-insensitive lookup, with aliases for provider ID variants.
 *
 * @type {Record<string, { prompt: number, completion: number, input_cache_read?: number, speed?: number, supports_tools?: boolean, scores?: Record<string, number | string> }>}
 */
export const HETZNER_PRICING = {
	'aleph-alpha/bienenelfe-1': {
		prompt: 0.07,
		input_cache_read: 0.018,
		completion: 0.28,
		speed: 229,
		supports_tools: true,
		scores: { volumeTotalB: 78, volumeActiveB: 3.46 },
	},
	'aleph-alpha/kolibri-1': {
		prompt: 0.07,
		input_cache_read: 0.018,
		completion: 0.28,
		speed: 209,
		supports_tools: true,
		scores: { volumeTotalB: 78, volumeActiveB: 3.46, aliasOf: 'Aleph-Alpha/Bienenelfe-1' },
	},
	'baai/bge-m3': {
		prompt: 0.01,
		input_cache_read: 0,
		completion: 0,
		speed: 0,
		supports_tools: false,
		scores: { mteb: 63.0, modality: 'embedding' },
	},
	'qwen/qwen4-35b-a3b': {
		prompt: 0.055,
		input_cache_read: 0.01,
		completion: 0.33,
		speed: 92,
		supports_tools: true,
		scores: { mmlu: 89.9, mmluPro: 85.8, liveCodeBench: 82.0 },
	},
	'z-ai/glm-5.3': {
		prompt: 0.63,
		input_cache_read: 0.158,
		completion: 2.52,
		speed: 54,
		supports_tools: true,
		scores: { arenaElo: 1621, sweAtlas: 58.6, vibeCodeBench: 66.3, askClash: 45.3 },
	},
	'zai-org/glm-5.3': {
		prompt: 0.63,
		input_cache_read: 0.158,
		completion: 2.52,
		speed: 54,
		supports_tools: true,
		scores: { arenaElo: 1621, sweAtlas: 58.6, vibeCodeBench: 66.3, askClash: 45.3 },
	},
	'z-ai/glm-5.3-flash': {
		prompt: 0.1,
		input_cache_read: 0.025,
		completion: 0.4,
		speed: 90,
		supports_tools: true,
		scores: { deepSwe: 63.4, sweAtlas: 55.6, automationBench: 54.0, askClash: 33.4 },
	},
	'zai-org/glm-5.3-flash': {
		prompt: 0.1,
		input_cache_read: 0.025,
		completion: 0.4,
		speed: 90,
		supports_tools: true,
		scores: { deepSwe: 63.4, sweAtlas: 55.6, automationBench: 54.0, askClash: 33.4 },
	},
}
