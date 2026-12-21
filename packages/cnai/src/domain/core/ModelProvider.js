/**
 * ModelProvider – fetches model metadata from supported providers and caches it.
 *
 * Each provider has its own endpoint that returns a list of available models.
 * The result is stored in a JSON file under the project cache directory so that
 * subsequent calls within the cache TTL do not hit the network.
 *
 * The public API:
 *   - `getAll()` – returns a `Map<string, ModelInfo>`
 *     with the union of all provider models (local + remote).
 *
 * @module llm/ModelProvider
 */

import { ModelError } from '@nan0web/types'

import CerebrasInfo from '../../providers/cerebras.info.js'
import HuggingFaceInfo from '../../providers/huggingface.info.js'
import OpenrouterInfo from '../../providers/openrouter.info.js'
import { ModelInfo } from './ModelInfo.js'
import { Pricing } from './Pricing.js'
import llamacppInfo from '../../providers/llamacpp.info.js'
import GoogleInfo from '../../providers/google.info.js'
import GroqInfo from '../../providers/groq.info.js'
import MistralInfo from '../../providers/mistral.info.js'
import HetznerInfo from '../../providers/hetzner.info.js'

const transformers = {
	cerebras: CerebrasInfo.makeFlat,
	huggingface: HuggingFaceInfo.makeFlat,
	openrouter: OpenrouterInfo.makeFlat,
	llamacpp: llamacppInfo.makeFlat,
	google: GoogleInfo.makeFlat,
	groq: GroqInfo.makeFlat,
	mistral: MistralInfo.makeFlat,
	hetzner: HetznerInfo.makeFlat,
}

/** @typedef {"cerebras" | "openrouter" | "huggingface" | "llamacpp" | "google" | "groq" | "mistral" | "hetzner"} AvailableProvider */
/**
 * @typedef {Object} HuggingFaceProviderInfo
 * @property {string} provider
 * @property {string} status
 * @property {number} context_length
 * @property {{ input: number, output: number }} pricing
 * @property {boolean} supports_tools
 * @property {boolean} supports_structured_output
 * @property {boolean} is_model_author
 */

/**
 * @typedef {Object} ProviderTrace
 * @property {string} provider
 * @property {'cache' | 'api' | 'fallback' | 'skipped'} source
 * @property {string} cacheFile
 * @property {number | null} updatedAt
 * @property {'fresh' | 'stale' | 'missing' | 'bypassed'} ttlStatus
 * @property {number} count
 * @property {string} [reason]
 * @property {string} [error]
 */

export class CacheConfig {
	/** @type {number} Cache duration – 1 hour (in milliseconds) */
	ttl
	/** @type {string} Path template for cache files */
	file
	/**
	 * @param {Partial<CacheConfig> | Record<string, any>} [input] Initial cache settings
	 */
	constructor(input = {}) {
		const { ttl = 60 * 60 * 1e3, file = '@nan0/cache/models/{provider}.jsonl' } = input
		/** @type {number} Cache lifetime in ms */ this.ttl = Number(ttl)
		/** @type {string} Path template for cache files */ this.file = String(file)
	}
	/**
	 * @param {string} provider
	 * @return {string}
	 */
	getFile(provider) {
		return this.file.replaceAll('{provider}', provider)
	}
	/**
	 * @param {number} time File change time in milliseconds
	 * @param {number} [now] Now time in milliseconds
	 * @returns {boolean}
	 */
	isAlive(time, now = Date.now()) {
		return now - time < this.ttl
	}
}

export const ProviderConfig = {}

export class ModelProvider {
	/** @type {AvailableProvider[]} */
	static AvailableProviders = [
		'cerebras',
		'huggingface',
		'openrouter',
		'llamacpp',
		'google',
		'groq',
		'mistral',
		'hetzner',
	]
	/** @type {any} */
	#fs
	/** @type {CacheConfig} */
	#cache

	static ui = {
		errorApiKeyReq: '{provider} API key is missing. Set the {envVar} environment variable.',
		errorCerebrasNotice: `Cerebras API key is missing. Set the {envVar} environment variable.\n\nTo get an API key:\n1. Visit https://inference-docs.cerebras.ai/\n2. Sign up and get your API key\n3. Export it: export {envVar}=your_key_here`,
		errorHetznerNotice: `Hetzner API token is missing. Set the {envVar} environment variable.\n\nTo get a token:\n1. Visit https://experiments.hetzner.com/\n2. Go to Inference section and generate API token\n3. Export it: export {envVar}=your_key_here`,
		errorUnsupportedProvider: 'Unsupported provider "{provider}"',
		errorFetchFailed: 'Failed to fetch {url}: {status} {statusText}',
	}

	/**
	 * Returns true if the API key for the provider is present.
	 * @param {string} provider
	 * @returns {boolean}
	 */
	static hasApiKey(provider) {
		switch (provider) {
			case 'cerebras':
				return !!process.env.CEREBRAS_API_KEY
			case 'openai':
				return !!process.env.OPENAI_API_KEY
			case 'openrouter':
				return !!process.env.OPENROUTER_API_KEY
			case 'huggingface':
				return !!(process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY)
			case 'google':
				return !!(
					process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
					process.env.GOOGLE_API_KEY ||
					process.env.GEMINI_API_KEY
				)
			case 'groq':
				return !!process.env.GROQ_API_KEY
			case 'mistral':
				return !!process.env.MISTRAL_API_KEY
			case 'hetzner':
				return !!(process.env.HETZNER_API_TOKEN || process.env.HETZNER_API_KEY)
			case 'llamacpp':
				return true
			default:
				return false
		}
	}

	/**
	 * Validates API key for a provider and throws if missing.
	 * @param {string} provider - Provider name (e.g., 'openai')
	 * @throws {ModelError} If API key is missing, with provider-specific help.
	 */
	static validateApiKey(provider) {
		if (this.hasApiKey(provider)) return
		switch (provider) {
			case 'cerebras':
				throw new ModelError({
					api: ModelProvider.ui.errorCerebrasNotice,
					$provider: 'Cerebras',
					$envVar: 'CEREBRAS_API_KEY',
				})
			case 'hetzner':
				throw new ModelError({
					api: ModelProvider.ui.errorHetznerNotice,
					$provider: 'Hetzner',
					$envVar: 'HETZNER_API_TOKEN',
				})
			case 'openai':
				throw new ModelError({
					api: ModelProvider.ui.errorApiKeyReq,
					$provider: 'OpenAI',
					$envVar: 'OPENAI_API_KEY',
				})
			case 'openrouter':
				throw new ModelError({
					api: ModelProvider.ui.errorApiKeyReq,
					$provider: 'OpenRouter',
					$envVar: 'OPENROUTER_API_KEY',
				})
			case 'huggingface':
				throw new ModelError({
					api: ModelProvider.ui.errorApiKeyReq,
					$provider: 'Hugging Face',
					$envVar: 'HF_TOKEN',
				})
			case 'google':
				throw new ModelError({
					api: ModelProvider.ui.errorApiKeyReq,
					$provider: 'Google',
					$envVar: 'GOOGLE_API_KEY',
				})
			case 'groq':
				throw new ModelError({
					api: ModelProvider.ui.errorApiKeyReq,
					$provider: 'Groq',
					$envVar: 'GROQ_API_KEY',
				})
			case 'mistral':
				throw new ModelError({
					api: ModelProvider.ui.errorApiKeyReq,
					$provider: 'Mistral',
					$envVar: 'MISTRAL_API_KEY',
				})
			case 'llamacpp':
				// No API key needed for local llama.cpp
				break
			default:
				throw new ModelError({
					provider: ModelProvider.ui.errorUnsupportedProvider,
					$provider: provider,
				})
		}
	}

	/**
	 * @param {Object} [input] Initial provider settings
	 * @param {any} [input.fs] Optional DB facade for cache persistence
	 * @param {CacheConfig} [input.cache] Optional custom cache config
	 * @param {string} [input.cacheFile] Optional override for cache path template
	 */
	constructor(input = {}) {
		const {
			fs = null,
			cacheFile,
			cache = new CacheConfig(cacheFile ? { file: cacheFile } : {}),
		} = input
		/** @type {any} Internal storage handle */ this.#fs = fs
		/** @type {CacheConfig} Active cache configuration */ this.#cache = cache
	}

	get cachePath() {
		return this.#cache.file
	}

	get cacheConfig() {
		return this.#cache
	}

	/**
	 * Inspect cache status and load rows if fresh.
	 * @param {string} provider
	 * @returns {Promise<{ rows: object[] | null, file: string, mtimeMs: number | null, ttlStatus: 'fresh' | 'stale' | 'missing' }>}
	 */
	async inspectCache(provider) {
		const file = this.cacheConfig.getFile(provider)
		if (!this.#fs) return { rows: null, file, mtimeMs: null, ttlStatus: 'missing' }
		try {
			const hasAccess = typeof this.#fs.access === 'function' ? await this.#fs.access(file) : true
			if (!hasAccess) return { rows: null, file, mtimeMs: null, ttlStatus: 'missing' }

			const stats =
				typeof this.#fs.stat === 'function'
					? await this.#fs.stat(file)
					: await this.#fs.info?.(file)
			if (!stats || stats.error || stats.exists === false) {
				return { rows: null, file, mtimeMs: null, ttlStatus: 'missing' }
			}
			const mtimeMs = typeof stats.mtimeMs === 'number' && stats.mtimeMs > 0 ? stats.mtimeMs : null
			const loaded =
				typeof this.#fs.loadDocument === 'function'
					? await this.#fs.loadDocument(file)
					: await this.#fs.load?.(file)
			const rows = Array.isArray(loaded) ? loaded : []
			if (rows.length && mtimeMs !== null && this.cacheConfig.isAlive(mtimeMs)) {
				return { rows, file, mtimeMs, ttlStatus: 'fresh' }
			}
			if (mtimeMs !== null) return { rows: null, file, mtimeMs, ttlStatus: 'stale' }
		} catch {
			// Ignore cache read errors – fall back to fresh fetch.
		}
		return { rows: null, file, mtimeMs: null, ttlStatus: 'missing' }
	}

	/**
	 * Load the cache file if it exists and is fresh.
	 * @param {string} provider
	 * @returns {Promise<object[] | null>}
	 */
	async loadCache(provider) {
		const { rows } = await this.inspectCache(provider)
		return rows
	}

	/**
	 * Write fresh data to the cache as JSONL (one model per line).
	 * @param {any} data
	 * @param {string} provider
	 */
	async writeCache(data, provider) {
		if (!this.#fs) return
		const file = this.cacheConfig.getFile(provider)
		if (typeof this.#fs.saveDocument === 'function') {
			await this.#fs.saveDocument(file, data)
			return
		}
		await this.#fs.save(file, data)
	}

	/**
	 * Fetch model list from a provider endpoint.
	 *
	 * The function knows how to call each supported provider.
	 *
	 * @param {AvailableProvider} provider
	 * @returns {Promise<Array<Partial<ModelInfo> & {id: string}>>} Raw model data.
	 */
	async fetchFromProvider(provider) {
		ModelProvider.validateApiKey(provider)
		switch (provider) {
			case 'cerebras':
				return CerebrasInfo.freeModels
				return await this.#jsonFetch(`https://api.cerebras.ai/v1/models`, {
					Authorization: `Bearer ${process.env.CEREBRAS_API_KEY}`,
				})
			case 'openrouter':
				return await this.#jsonFetch(`https://openrouter.ai/api/v1/models`, {
					Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
				})
			case 'huggingface':
				const HF_TOKEN = process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY
				// Note: Hugging Face router API may not provide full model list; fallback to static.
				// Endpoint for inference models: https://huggingface.co/docs/api-inference/models
				try {
					return await this.#jsonFetch('https://router.huggingface.co/v1/models', {
						Authorization: `Bearer ${HF_TOKEN}`,
					})
				} catch {
					return [] // Fallback to static info only.
				}
			case 'google':
				// @todo implement fetch models from google
				return []
			case 'groq':
				return await this.#jsonFetch(`https://api.groq.com/openai/v1/models`, {
					Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
				})
			case 'mistral':
				return await this.#jsonFetch(`https://api.mistral.ai/v1/models`, {
					Authorization: `Bearer ${process.env.MISTRAL_API_KEY}`,
				})
			case 'hetzner': {
				const token = process.env.HETZNER_API_TOKEN || process.env.HETZNER_API_KEY
				return await this.#jsonFetch(`https://inference.hetzner.com/v1/models`, {
					Authorization: `Bearer ${token}`,
				})
			}
			default:
				return []
		}
	}

	/**
	 *
	 * @param {string | URL | globalThis.Request} url
	 * @param {RequestInit} options
	 * @returns {Promise<Response>}
	 */
	async fetch(url, options) {
		return await fetch(url, options)
	}

	/**
	 * Generic JSON fetch – uses native fetch (Node ≥ 18) and validates response.
	 * Adds provider‑specific headers (e.g. Authorization for Cerebras).
	 *
	 * @param {string} url
	 * @param {object} [headers={}]
	 * @returns {Promise<Array>}
	 */
	async #jsonFetch(url, headers = {}) {
		const resp = await this.fetch(url, { headers: { ...headers, Accept: 'application/json' } })
		if (!resp.ok) {
			throw new ModelError({
				api: ModelProvider.ui.errorFetchFailed,
				$url: url,
				$status: resp.status,
				$statusText: resp.statusText,
			})
		}
		const json = /** @type {any} */ (await resp.json())
		// Providers may return an array directly or wrap it in a property.
		if (Array.isArray(json)) return json
		if (Array.isArray(json.data)) return json.data
		if (Array.isArray(json.models)) return json.models
		// Fallback to empty array – caller will handle absence gracefully.
		return []
	}

	/**
	 * Flatten multi-provider entries into separate ModelInfo instances.
	 * @param {Array<ModelInfo & { providers?: HuggingFaceProviderInfo[] }>} arr
	 * @param {AvailableProvider} provider
	 * @param {Array<[string, Partial<ModelInfo>]>} [predefined]
	 * @returns {ModelInfo[]}
	 */
	_makeFlat(arr, provider, predefined = []) {
		const map = new Map(predefined)
		const result = []
		const push = (item) => {
			if (item) {
				if ('openrouter' === provider) {
					this.#multiply(item, 1e6)
				}
				result.push(item)
			}
		}
		for (const model of arr) {
			const pre = map.get(model.id) ?? {}
			if (model.providers && Array.isArray(model.providers)) {
				for (const opts of model.providers) {
					const pro = provider + '/' + (opts.provider ?? '')
					if (pro.endsWith('/')) {
						continue
					}
					const { providers, ...rest } = model
					// @todo transform platform-specific info into ModelInfo before pushing it
					// supports only HuggingFace providers, and OpenRouter flat version
					// @ts-ignore
					push(new ModelInfo({ ...pre, ...rest, ...opts, provider: pro }))
				}
			} else {
				push(new ModelInfo({ ...pre, ...model, provider: provider ?? model.provider }))
			}
		}
		return result
	}

	/**
	 *
	 * @param {ModelInfo} model
	 * @param {number} rate
	 */
	#multiply(model, rate = 1) {
		const fields = [
			'completion',
			'input_cache_read',
			'input_cache_write',
			'internal_reasoning',
			'prompt',
		]
		model.pricing ??= new Pricing({})
		for (const field of fields) {
			if (model.pricing[field] > 0) {
				model.pricing[field] *= rate
			}
		}
		return model
	}

	/**
	 * Return a map of model-id → array of ModelInfo (one per provider variant).
	 *
	 * Attempts cache first. If stale/missing, fetches from providers, merges with static info,
	 * updates cache, and returns. Errors per-provider are swallowed, falling back to static.
	 *
	 * @param {object} [options={}]
	 * @param {function(string, string[]): void} [options.onBefore] Called before fetch.
	 * @param {function(string, any, ModelInfo[]): void} [options.onData] Called after normalization.
	 * @param {function(ProviderTrace): void} [options.onTrace] Called with cache/source trace.
	 * @param {boolean} [options.noCache]
	 * @returns {Promise<Map<string, ModelInfo>>}
	 */
	async getAll(options = {}) {
		const { onBefore = () => {}, onData = () => {}, onTrace = () => {}, noCache = false } = options
		/** @type {ModelInfo[]} */
		const all = []

		for (const name of ModelProvider.AvailableProviders) {
			try {
				onBefore(name, ModelProvider.AvailableProviders)
				const { raw, trace } = await this.#resolveProvider(name, noCache)
				const flat =
					trace.source === 'skipped' || (trace.source === 'fallback' && !raw.length)
						? []
						: this.flatten(raw, name)
				trace.count = flat.length
				onData(name, raw, flat)
				onTrace(trace)
				all.push(...flat)
			} catch {
				// Ignore provider processing errors
			}
		}

		const map = new Map()
		for (const m of all) {
			if (typeof m.id === 'string' && m.id.length > 0) {
				map.set([m.id, m.provider].join('@'), m)
			}
		}
		return map
	}

	/**
	 * Resolves raw models and trace metadata for a single provider.
	 * @param {AvailableProvider} name
	 * @param {boolean} noCache
	 * @returns {Promise<{ raw: any[], trace: ProviderTrace }>}
	 */
	async #resolveProvider(name, noCache) {
		const cacheFile = this.cacheConfig.getFile(name)
		const resolvedCacheFile =
			typeof this.#fs?.location === 'function'
				? this.#fs.location(cacheFile) || cacheFile
				: cacheFile
		/** @type {ProviderTrace} */
		const trace = {
			provider: name,
			source: 'skipped',
			cacheFile: resolvedCacheFile,
			updatedAt: null,
			ttlStatus: noCache ? 'bypassed' : 'missing',
			count: 0,
		}
		if (!noCache) {
			const info = await this.inspectCache(name)
			trace.ttlStatus = info.ttlStatus
			trace.updatedAt = info.mtimeMs
			if (info.rows) {
				trace.source = 'cache'
				return { raw: info.rows, trace }
			}
		}
		if (!ModelProvider.hasApiKey(name)) {
			trace.reason = 'API key not set'
			return { raw: [], trace }
		}
		let raw = []
		try {
			raw = await this.fetchFromProvider(name)
			trace.source = 'api'
		} catch (/** @type {any} */ err) {
			trace.source = 'fallback'
			trace.error = err?.message || String(err)
			return { raw: [], trace }
		}
		if (!noCache && raw.length) {
			try {
				await this.writeCache(raw, name)
				trace.updatedAt = Date.now()
				trace.ttlStatus = 'fresh'
			} catch (/** @type {any} */ err) {
				trace.error = err?.message || String(err)
			}
		}
		return { raw, trace }
	}

	/**
	 * @param {Array} raw
	 * @param {AvailableProvider} name
	 * @returns {ModelInfo[]}
	 */
	flatten(raw, name) {
		const transformer = transformers[name] ?? ((models) => models)
		return transformer(raw)
	}
}
