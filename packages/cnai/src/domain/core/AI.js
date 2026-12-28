import { ModelProvider } from './ModelProvider.js'
import { ModelInfo } from './ModelInfo.js'
import { Usage } from './Usage.js'
import { ModelError } from '@nan0web/types'
import { AiStrategy } from './AiStrategy.js'
import { WhisperEngine } from './WhisperEngine.js'
import {
	computeModelScore,
	buildFallbackQueue,
	normalizeModelsMap,
	searchModelsMap,
} from './AiModelScoring.js'
import { createAiProvider } from './AiProviderFactory.js'
import { executeWithFallback, buildSdkParams } from './AiFallback.js'

/** @typedef {"free" | "cheap" | "expensive"} AiStrategyFinance */
/** @typedef {"low" | "mid" | "high"} AiStrategyVolume */
/** @typedef {"slow" | "fast"} AiStrategySpeed */
/** @typedef {"simple" | "smart" | "expert"} AiStrategyLevel */
/** @typedef {import('./AiFallback.js').StreamOptions} StreamOptions */

/**
 * Wrapper for AI providers with multiplicative scoring and automatic fallback.
 */
export class AI {
	static Strategy = AiStrategy

	static UI = {
		errorModelNotFound: 'No such model found in {strategy}',
		errorDbMissing: 'Database instance (db) is missing in AI context.',
	}

	/**
	 * Normalizes AI SDK and provider-specific cache token metrics into Usage.
	 * @param {Record<string, any>} [usage={}]
	 * @param {Record<string, any>} [providerMetadata={}]
	 * @returns {Usage}
	 */
	static normalizeUsage(usage = {}, providerMetadata = {}) {
		const cached =
			usage?.cachedInputTokens ??
			usage?.promptTokensDetails?.cachedTokens ??
			providerMetadata?.anthropic?.cacheReadInputTokens ??
			providerMetadata?.openai?.cachedPromptTokens ??
			providerMetadata?.google?.cachedContentTokenCount ??
			providerMetadata?.openrouter?.cachedTokens ??
			0
		return new Usage({
			...usage,
			cachedInputTokens: Number(cached) || 0,
		})
	}

	/** @type {Map<string, ModelInfo>} */
	#models = new Map()
	/** @type {ModelProvider} */
	#provider = new ModelProvider()
	/** @type {ModelInfo?} */
	selectedModel
	/** @type {Set<string>} */
	#blacklistedModels = new Set()
	/** @type {WhisperEngine?} */
	#whisperEngine = null

	/**
	 * @param {Object} [input={}]
	 * @param {readonly[string, ModelInfo] | Map<string, ModelInfo>} [input.models=[]]
	 * @param {ModelInfo | null} [input.selectedModel=null]
	 * @param {AiStrategy} [input.strategy]
	 * @param {Object} [options={}]
	 */
	constructor(input = {}, options = {}) {
		const { models = [], selectedModel = null, strategy = new AI.Strategy() } = input
		this.setModels(models)
		/** @type {ModelInfo?} */ this.selectedModel = selectedModel
		/** @type {AiStrategy} */ this.strategy = strategy
		this._ = options
	}

	/**
	 * Flatten and normalize models to internal Map.
	 * @param {any} models
	 */
	setModels(models) {
		this.#models = normalizeModelsMap(models)
	}

	/**
	 * Refresh model information from remote providers.
	 * @returns {Promise<void>}
	 */
	async refreshModels() {
		const remote = await this.#provider.getAll()
		for (const [id, info] of remote.entries()) {
			this.#models.set(id, info)
		}
	}

	/**
	 * Computes multiplicative score for a model against current strategy.
	 * @param {ModelInfo} model
	 * @param {number} estimatedTokens
	 * @returns {number}
	 */
	computeModelScore(model, estimatedTokens) {
		return computeModelScore(model, this.strategy, estimatedTokens)
	}

	/**
	 * Builds a fallback queue of models sorted by score descending.
	 * @param {number} [estimatedTokens=1000]
	 * @param {Set<string>} [triedModels]
	 * @returns {ModelInfo[]}
	 */
	buildFallbackQueue(estimatedTokens = 1000, triedModels = new Set()) {
		return buildFallbackQueue(
			this.#models.values(),
			this.strategy,
			estimatedTokens,
			triedModels,
			this.#blacklistedModels
		)
	}

	/** @returns {ModelInfo[]} */
	getModels() {
		return Array.from(this.#models.values()).flat()
	}

	/** @returns {Map<string, ModelInfo>} */
	getModelsMap() {
		return this.#models
	}

	/**
	 * @param {string} modelId
	 * @returns {ModelInfo[]}
	 */
	getModel(modelId) {
		return Array.from(this.#models.entries())
			.filter(([id, info]) => id.startsWith(modelId) && info?.id === modelId)
			.map(([, info]) => info)
	}

	/**
	 * @param {string} model
	 * @param {string} provider
	 * @returns {ModelInfo | undefined}
	 */
	getProviderModel(model, provider) {
		return this.getModel(model).find((p) => p.provider === provider)
	}

	/**
	 * @param {string} modelId
	 * @returns {ModelInfo | undefined}
	 */
	findModel(modelId) {
		const str = String(modelId).toLowerCase()
		for (const [id, info] of this.#models.entries()) {
			if (String(id).toLowerCase().includes(str)) return info
		}
	}

	/**
	 * @param {string} modelId
	 * @returns {ModelInfo[]}
	 */
	findModels(modelId) {
		return searchModelsMap(this.#models, modelId)
	}

	/**
	 * @param {string} id
	 * @param {Partial<ModelInfo>} info
	 */
	addModel(id, info) {
		this.#models.set(`${info.id}@${info.provider}`, new ModelInfo(info))
	}

	/**
	 * @param {string} provider
	 * @returns {Promise<any>}
	 */
	async getProvider(provider) {
		return createAiProvider(provider)
	}

	/**
	 * Executes an AI call with rate-limit retries and scored model fallback.
	 * @template T
	 * @param {ModelInfo} model
	 * @param {import('ai').ModelMessage[]} messages
	 * @param {(provider: any, model: ModelInfo) => Promise<T>} executor
	 * @param {StreamOptions} [options={}]
	 * @returns {Promise<T>}
	 */
	#executeWithFallback(model, messages, executor, options = {}) {
		return executeWithFallback({
			model,
			messages,
			getProvider: (p) => this.getProvider(p),
			buildFallbackQueue: (t, tried) => this.buildFallbackQueue(t, tried),
			blacklistModel: (k) => this.#blacklistedModels.add(k),
			rateLimitRetries: this.strategy.rateLimitRetries || 0,
			rateLimitDelayMs: this.strategy.rateLimitDelayMs || 0,
			fallback: Boolean(options.fallback),
			executor,
			onRetry: options.onRetry,
			onFallback: options.onFallback,
		})
	}

	async streamText(model, messages, options = {}) {
		const { abortSignal, onChunk, onStepFinish, onError, onFinish, onAbort } = options
		const { streamText } = await import('ai')
		return this.#executeWithFallback(
			model,
			messages,
			async (provider, currentModel) => {
				// @ts-ignore
				const res = streamText({
					...buildSdkParams(provider, currentModel, messages, options),
					abortSignal,
					onChunk,
					onStepFinish,
					onError: (err) => onError?.(err),
					onFinish,
					onAbort,
				})
				await new Promise((r) => setTimeout(r, 0))
				return Object.assign(res, {
					usedModel: currentModel.id,
					usedProvider: currentModel.provider,
				})
			},
			options
		)
	}

	/** @returns {AsyncGenerator<string, {text: string, usage: Usage, usedModel: string, usedProvider: string}>} */
	async *streamTextGenerator(model, messages, options = {}) {
		let fullText = ''
		const streamResult = await this.streamText(model, messages, options)
		for await (const textDelta of streamResult.textStream) {
			fullText += textDelta
			yield textDelta
		}
		const usage = await streamResult.usage
		const providerMetadata = await Promise.resolve(streamResult.providerMetadata).catch(() => ({}))
		return {
			text: fullText,
			usage: AI.normalizeUsage(usage, providerMetadata),
			usedModel: streamResult.usedModel || model?.id,
			usedProvider: streamResult.usedProvider || model?.provider,
		}
	}

	/**
	 * Generate text from a model with automatic fallback.
	 * @param {ModelInfo} model
	 * @param {import('ai').ModelMessage[]} messages
	 * @param {StreamOptions & { tools?: import('ai').ToolSet, maxSteps?: number, system?: string, allowSystemInMessages?: boolean }} [options={}]
	 * @returns {Promise<{text: string, usage: Usage, usedModel: string, usedProvider: string}>}
	 */
	async generateText(model, messages, options = {}) {
		const { generateText } = await import('ai')
		return this.#executeWithFallback(
			model,
			messages,
			async (provider, currentModel) => {
				// @ts-ignore
				const { text, usage, providerMetadata } = await generateText(
					buildSdkParams(provider, currentModel, messages, options)
				)
				return {
					text,
					usage: AI.normalizeUsage(usage, providerMetadata),
					usedModel: currentModel.id,
					usedProvider: currentModel.provider,
				}
			},
			options
		)
	}

	/**
	 * @param {ModelInfo} model
	 * @param {number} tokens
	 * @param {number} [safeAnswerTokens=1_000]
	 * @returns {ModelInfo | undefined}
	 */
	ensureModel(model, tokens, safeAnswerTokens = 1e3) {
		if (!this.strategy.shouldChangeModel(model, tokens, safeAnswerTokens)) return model
		const found = this.strategy.findModel(this.#models, tokens, safeAnswerTokens)
		if (!found) {
			throw new ModelError({
				model: AI.UI.errorModelNotFound,
				$strategy: this.strategy.constructor.name,
			})
		}
		this.selectedModel = found
		return found
	}

	/**
	 * Transcribes audio file using best available local whisper backend.
	 * @param {string} audioPath
	 * @param {Object} [options={}]
	 * @returns {Promise<{outputDir: string, baseName: string, format: string, filePaths: string[]}>}
	 */
	async transcribe(audioPath, options = {}) {
		if (!this.#whisperEngine) {
			this.#whisperEngine = await WhisperEngine.detect(options)
		}
		return this.#whisperEngine.transcribe(audioPath, options)
	}
}
