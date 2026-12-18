/**
 * Multiplicative scoring matrix: if any factor is 0, final score is 0.
 * @param {ModelInfo} model
 * @param {AiStrategy} strategy
 * @param {number} estimatedTokens
 * @returns {number}
 */
export function computeModelScore(model: ModelInfo, strategy: AiStrategy, estimatedTokens: number): number;
/**
 * Builds a queue of fallback models sorted by their score descending.
 * @param {Iterable<ModelInfo>} models
 * @param {AiStrategy} strategy
 * @param {number} [estimatedTokens=1000]
 * @param {Set<string>} [triedModels]
 * @param {Set<string>} [blacklistedModels]
 * @returns {ModelInfo[]}
 */
export function buildFallbackQueue(models: Iterable<ModelInfo>, strategy: AiStrategy, estimatedTokens?: number, triedModels?: Set<string>, blacklistedModels?: Set<string>): ModelInfo[];
/**
 * Normalizes various model collection inputs into a Map<string, ModelInfo>.
 * @param {any} models
 * @returns {Map<string, any>}
 */
export function normalizeModelsMap(models: any): Map<string, any>;
/**
 * Searches models map by full or partial modelId.
 * @param {Map<string, ModelInfo>} models
 * @param {string} modelId
 * @returns {ModelInfo[]}
 */
export function searchModelsMap(models: Map<string, ModelInfo>, modelId: string): ModelInfo[];
import { ModelInfo } from './ModelInfo.js';
import { AiStrategy } from './AiStrategy.js';
