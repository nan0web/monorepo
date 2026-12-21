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
export const HETZNER_PRICING: Record<string, {
    prompt: number;
    completion: number;
    input_cache_read?: number;
    speed?: number;
    supports_tools?: boolean;
    scores?: Record<string, number | string>;
}>;
