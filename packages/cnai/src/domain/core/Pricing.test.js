import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { Pricing } from './Pricing.js'

describe('Pricing', () => {
	it('creates with defaults', () => {
		const pricing = new Pricing()
		assert.strictEqual(pricing.completion, 0)
		assert.strictEqual(pricing.prompt, 0)
		assert.strictEqual(pricing.image, 0)
		assert.strictEqual(pricing.input_cache_read, 0)
		assert.strictEqual(pricing.input_cache_write, 0)
		assert.strictEqual(pricing.internal_reasoning, 0)
		assert.strictEqual(pricing.request, 0)
		assert.strictEqual(pricing.web_search, 0)
	})

	it('sets values from input', () => {
		const input = {
			completion: 1.5,
			prompt: 0.8,
			image: 0.2,
		}
		const pricing = new Pricing(input)
		assert.strictEqual(pricing.completion, 1.5)
		assert.strictEqual(pricing.prompt, 0.8)
		assert.strictEqual(pricing.image, 0.2)
		// Others remain defaults
		assert.strictEqual(pricing.input_cache_read, 0)
	})

	it('handles invalid numbers', () => {
		const input = {
			completion: '1.2',
			prompt: null,
		}
		// @ts-ignore handles invalid numbers
		const pricing = new Pricing(input)
		assert.strictEqual(pricing.completion, 1.2)
		assert.strictEqual(pricing.prompt, 0)
	})

	it('calculates cost without double-charging cacheRead and bills cachedInputTokens separately', () => {
		const pricing = new Pricing({ prompt: 0.2, completion: 1.25, input_cache_read: 0.02 })
		// No cache tokens: 10,000 * $0.20 / 1M + 1,000 * $1.25 / 1M = 0.002 + 0.00125 = 0.00325
		const uncached = pricing.calc({ inputTokens: 10000, outputTokens: 1000 })
		assert.ok(Math.abs(uncached - 0.00325) < 1e-9, `expected 0.00325, got ${uncached}`)
		// 8,000 cached + 2,000 uncached: (2000 * 0.2 + 8000 * 0.02) / 1e6 + 0.00125 = 0.00056 + 0.00125 = 0.00181
		const cached = pricing.calc({ inputTokens: 10000, cachedInputTokens: 8000, outputTokens: 1000 })
		assert.ok(Math.abs(cached - 0.00181) < 1e-9, `expected 0.00181, got ${cached}`)
	})

	it('clamps cachedInputTokens to inputTokens when provider reports cache > prompt', () => {
		const pricing = new Pricing({ prompt: 0.35, completion: 0.75, input_cache_read: 0.05 })
		const cost = pricing.calc({ inputTokens: 8000, cachedInputTokens: 10000, outputTokens: 0 })
		assert.ok(Math.abs(cost - 0.0004) < 1e-9, `expected 0.0004, got ${cost}`)
	})
})
