/** @typedef {"free" | "cheap" | "expensive"} AiStrategyFinance */
/** @typedef {"low" | "mid" | "high"} AiStrategyVolume */
/** @typedef {"slow" | "fast"} AiStrategySpeed */
/** @typedef {"simple" | "smart" | "expert"} AiStrategyLevel */
/** @typedef {import('./AiFallback.js').StreamOptions} StreamOptions */
/**
 * Wrapper for AI providers with multiplicative scoring and automatic fallback.
 */
export class AI {
    static Strategy: typeof AiStrategy;
    static UI: {
        errorModelNotFound: string;
        errorDbMissing: string;
    };
    /**
     * Normalizes AI SDK and provider-specific cache token metrics into Usage.
     * @param {Record<string, any>} [usage={}]
     * @param {Record<string, any>} [providerMetadata={}]
     * @returns {Usage}
     */
    static normalizeUsage(usage?: Record<string, any>, providerMetadata?: Record<string, any>): Usage;
    /**
     * @param {Object} [input={}]
     * @param {readonly[string, ModelInfo] | Map<string, ModelInfo>} [input.models=[]]
     * @param {ModelInfo | null} [input.selectedModel=null]
     * @param {AiStrategy} [input.strategy]
     * @param {Object} [options={}]
     */
    constructor(input?: {
        models?: readonly [string, ModelInfo] | Map<string, ModelInfo>;
        selectedModel?: ModelInfo | null;
        strategy?: AiStrategy;
    }, options?: any);
    /** @type {ModelInfo?} */
    selectedModel: ModelInfo | null;
    /** @type {AiStrategy} */ strategy: AiStrategy;
    _: any;
    /**
     * Flatten and normalize models to internal Map.
     * @param {any} models
     */
    setModels(models: any): void;
    /**
     * Refresh model information from remote providers.
     * @returns {Promise<void>}
     */
    refreshModels(): Promise<void>;
    /**
     * Computes multiplicative score for a model against current strategy.
     * @param {ModelInfo} model
     * @param {number} estimatedTokens
     * @returns {number}
     */
    computeModelScore(model: ModelInfo, estimatedTokens: number): number;
    /**
     * Builds a fallback queue of models sorted by score descending.
     * @param {number} [estimatedTokens=1000]
     * @param {Set<string>} [triedModels]
     * @returns {ModelInfo[]}
     */
    buildFallbackQueue(estimatedTokens?: number, triedModels?: Set<string>): ModelInfo[];
    /** @returns {ModelInfo[]} */
    getModels(): ModelInfo[];
    /** @returns {Map<string, ModelInfo>} */
    getModelsMap(): Map<string, ModelInfo>;
    /**
     * @param {string} modelId
     * @returns {ModelInfo[]}
     */
    getModel(modelId: string): ModelInfo[];
    /**
     * @param {string} model
     * @param {string} provider
     * @returns {ModelInfo | undefined}
     */
    getProviderModel(model: string, provider: string): ModelInfo | undefined;
    /**
     * @param {string} modelId
     * @returns {ModelInfo | undefined}
     */
    findModel(modelId: string): ModelInfo | undefined;
    /**
     * @param {string} modelId
     * @returns {ModelInfo[]}
     */
    findModels(modelId: string): ModelInfo[];
    /**
     * @param {string} id
     * @param {Partial<ModelInfo>} info
     */
    addModel(id: string, info: Partial<ModelInfo>): void;
    /**
     * @param {string} provider
     * @returns {Promise<any>}
     */
    getProvider(provider: string): Promise<any>;
    streamText(model: any, messages: any, options?: {}): Promise<import("ai").StreamTextResult<import("ai").ToolSet, never> & {
        usedModel: string;
        usedProvider: string;
    }>;
    /** @returns {AsyncGenerator<string, {text: string, usage: Usage, usedModel: string, usedProvider: string}>} */
    streamTextGenerator(model: any, messages: any, options?: {}): AsyncGenerator<string, {
        text: string;
        usage: Usage;
        usedModel: string;
        usedProvider: string;
    }>;
    /**
     * Generate text from a model with automatic fallback.
     * @param {ModelInfo} model
     * @param {import('ai').ModelMessage[]} messages
     * @param {StreamOptions & { tools?: import('ai').ToolSet, maxSteps?: number, system?: string, allowSystemInMessages?: boolean }} [options={}]
     * @returns {Promise<{text: string, usage: Usage, usedModel: string, usedProvider: string}>}
     */
    generateText(model: ModelInfo, messages: import("ai").ModelMessage[], options?: StreamOptions & {
        tools?: import("ai").ToolSet;
        maxSteps?: number;
        system?: string;
        allowSystemInMessages?: boolean;
    }): Promise<{
        text: string;
        usage: Usage;
        usedModel: string;
        usedProvider: string;
    }>;
    /**
     * @param {ModelInfo} model
     * @param {number} tokens
     * @param {number} [safeAnswerTokens=1_000]
     * @returns {ModelInfo | undefined}
     */
    ensureModel(model: ModelInfo, tokens: number, safeAnswerTokens?: number): ModelInfo | undefined;
    /**
     * Transcribes audio file using best available local whisper backend.
     * @param {string} audioPath
     * @param {Object} [options={}]
     * @returns {Promise<{outputDir: string, baseName: string, format: string, filePaths: string[]}>}
     */
    transcribe(audioPath: string, options?: any): Promise<{
        outputDir: string;
        baseName: string;
        format: string;
        filePaths: string[];
    }>;
    #private;
}
export type AiStrategyFinance = "free" | "cheap" | "expensive";
export type AiStrategyVolume = "low" | "mid" | "high";
export type AiStrategySpeed = "slow" | "fast";
export type AiStrategyLevel = "simple" | "smart" | "expert";
export type StreamOptions = import("./AiFallback.js").StreamOptions;
import { ModelInfo } from './ModelInfo.js';
import { AiStrategy } from './AiStrategy.js';
import { Usage } from './Usage.js';
