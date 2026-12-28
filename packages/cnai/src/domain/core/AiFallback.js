import { ModelInfo } from './ModelInfo.js'

const RATE_LIMIT_PATTERNS = ['429', 'too many', 'traffic', 'limit exceeded', 'rate limit']

/**
 * @typedef {Object} RetryEvent
 * @property {ModelInfo} model
 * @property {number} attempt
 * @property {string} reason
 */

/**
 * @typedef {Object} FallbackEvent
 * @property {ModelInfo} from
 * @property {ModelInfo} to
 * @property {string} reason
 */

/**
 * @typedef {Object} StreamOptions
 * @property {AbortSignal} [abortSignal]
 * @property {import('ai').StreamTextOnChunkCallback<import('ai').ToolSet>} [onChunk]
 * @property {import('ai').StreamTextOnStepFinishCallback<import('ai').ToolSet>} [onStepFinish]
 * @property {import('ai').StreamTextOnErrorCallback} [onError]
 * @property {(event: RetryEvent) => void} [onRetry]
 * @property {(event: FallbackEvent) => void} [onFallback]
 * @property {()=>void} [onFinish]
 * @property {()=>void} [onAbort]
 * @property {boolean} [fallback=false]
 */

/**
 * Builds provider-specific prompt caching options and tagged messages.
 * @param {ModelInfo} model
 * @param {string | undefined} system
 * @param {import('ai').ModelMessage[]} messages
 * @param {Record<string, any>} options
 * @returns {{ messages: import('ai').ModelMessage[], providerOptions?: Record<string, any> }}
 */
function buildCacheOptions(model, system, messages, options) {
	const existing = options.providerOptions ? { ...options.providerOptions } : {}
	if (!options.cacheControl) {
		return Object.keys(existing).length ? { messages, providerOptions: existing } : { messages }
	}
	const provider = String(model?.provider || '').toLowerCase()
	const ephemeral = { type: 'ephemeral' }
	let nextMessages = messages

	if (provider === 'anthropic') {
		existing.anthropic = { ...existing.anthropic, cacheControl: ephemeral }
	} else if (provider === 'openai') {
		existing.openai = {
			...existing.openai,
			...(options.cacheKey ? { promptCacheKey: options.cacheKey } : {}),
			cacheControl: ephemeral,
		}
	} else if (provider === 'google') {
		existing.google = {
			...existing.google,
			...(options.cachedContent ? { cachedContent: options.cachedContent } : {}),
			cacheControl: ephemeral,
		}
	} else if (provider === 'openrouter') {
		existing.openrouter = { ...existing.openrouter, cacheControl: ephemeral }
		if (system) {
			nextMessages = [
				{
					role: 'system',
					content: system,
					providerOptions: { openrouter: { cacheControl: ephemeral } },
				},
				...messages,
			]
		}
	}
	return { messages: nextMessages, providerOptions: existing }
}

/**
 * Builds common AI SDK call parameters for streamText and generateText.
 * @param {any} provider
 * @param {ModelInfo} model
 * @param {import('ai').ModelMessage[]} messages
 * @param {Record<string, any>} [options={}]
 * @returns {Record<string, any>}
 */
export function buildSdkParams(provider, model, messages, options = {}) {
	const { tools, maxSteps, system, allowSystemInMessages = true } = options
	const cached = buildCacheOptions(model, system, messages, options)
	const sdkModel =
		model?.provider === 'hetzner' && typeof provider?.chat === 'function'
			? provider.chat(model.id)
			: provider(model.id)
	return {
		model: sdkModel,
		messages: cached.messages,
		system,
		allowSystemInMessages,
		tools,
		maxRetries: 0,
		maxSteps: tools && Object.keys(tools).length > 0 ? maxSteps || 5 : undefined,
		...(cached.providerOptions ? { providerOptions: cached.providerOptions } : {}),
	}
}

/**
 * Executes an AI provider call with rate-limit retries and scored fallback switching.
 * @template T
 * @param {Object} params
 * @param {ModelInfo} params.model
 * @param {import('ai').ModelMessage[]} params.messages
 * @param {(provider: string) => Promise<any>} params.getProvider
 * @param {(estimatedTokens: number, triedModels: Set<string>) => ModelInfo[]} params.buildFallbackQueue
 * @param {(modelKey: string) => void} params.blacklistModel
 * @param {number} [params.rateLimitRetries=0]
 * @param {number} [params.rateLimitDelayMs=0]
 * @param {(provider: any, model: ModelInfo) => Promise<T>} params.executor
 * @param {(event: RetryEvent) => void} [params.onRetry]
 * @param {(event: FallbackEvent) => void} [params.onFallback]
 * @param {boolean} [params.fallback=false]
 * @returns {Promise<T>}
 */
export async function executeWithFallback({
	model,
	messages,
	getProvider,
	buildFallbackQueue,
	blacklistModel,
	rateLimitRetries = 0,
	rateLimitDelayMs = 0,
	executor,
	onRetry,
	onFallback,
	fallback = false,
}) {
	let currentModel = model
	let attempts = rateLimitRetries
	const triedModels = new Set()

	while (true) {
		const provider = await getProvider(currentModel.provider)
		try {
			return await executor(provider, currentModel)
		} catch (/** @type {any} */ err) {
			const msg = String(err?.message || err).toLowerCase()
			if (RATE_LIMIT_PATTERNS.some((p) => msg.includes(p)) && attempts > 0) {
				onRetry?.({ model: currentModel, attempt: attempts, reason: 'rate_limit' })
				attempts--
				if (rateLimitDelayMs > 0) {
					await new Promise((r) => setTimeout(r, rateLimitDelayMs))
				}
				continue
			}

			if (!fallback) throw err

			const currentKey = `${currentModel.id}@${currentModel.provider}`
			triedModels.add(currentKey)
			const estimatedTokens = JSON.stringify(messages).length / 4
			const candidates = buildFallbackQueue(estimatedTokens, triedModels)
			if (!candidates.length) throw err

			const prevModel = currentModel
			currentModel = candidates[0]
			if (msg.includes('unsupported model version v3')) {
				blacklistModel(currentKey)
				continue
			}
			onFallback?.({ from: prevModel, to: currentModel, reason: msg.split('\n')[0] })
			attempts = rateLimitRetries
		}
	}
}
