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
 */
/**
 * Builds common AI SDK call parameters for streamText and generateText.
 * @param {any} provider
 * @param {ModelInfo} model
 * @param {import('ai').ModelMessage[]} messages
 * @param {Record<string, any>} [options={}]
 * @returns {Record<string, any>}
 */
export function buildSdkParams(provider: any, model: ModelInfo, messages: import("ai").ModelMessage[], options?: Record<string, any>): Record<string, any>;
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
 * @returns {Promise<T>}
 */
export function executeWithFallback<T>({ model, messages, getProvider, buildFallbackQueue, blacklistModel, rateLimitRetries, rateLimitDelayMs, executor, onRetry, onFallback, }: {
    model: ModelInfo;
    messages: import("ai").ModelMessage[];
    getProvider: (provider: string) => Promise<any>;
    buildFallbackQueue: (estimatedTokens: number, triedModels: Set<string>) => ModelInfo[];
    blacklistModel: (modelKey: string) => void;
    rateLimitRetries?: number;
    rateLimitDelayMs?: number;
    executor: (provider: any, model: ModelInfo) => Promise<T>;
    onRetry?: (event: RetryEvent) => void;
    onFallback?: (event: FallbackEvent) => void;
}): Promise<T>;
export type RetryEvent = {
    model: ModelInfo;
    attempt: number;
    reason: string;
};
export type FallbackEvent = {
    from: ModelInfo;
    to: ModelInfo;
    reason: string;
};
export type StreamOptions = {
    abortSignal?: AbortSignal;
    onChunk?: import("ai").StreamTextOnChunkCallback<import("ai").ToolSet>;
    onStepFinish?: import("ai").StreamTextOnStepFinishCallback<import("ai").ToolSet>;
    onError?: import("ai").StreamTextOnErrorCallback;
    onRetry?: (event: RetryEvent) => void;
    onFallback?: (event: FallbackEvent) => void;
    onFinish?: () => void;
    onAbort?: () => void;
};
import { ModelInfo } from './ModelInfo.js';
