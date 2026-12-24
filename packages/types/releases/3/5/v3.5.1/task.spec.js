import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import NaN0 from '../../../../src/domain/NaN0.js'

describe('@nan0web/types v3.5.1: NaN0 array object round-trip', () => {
	it('preserves remaining keys when first key of array item object is nested object, array, or multiline', () => {
		const input = {
			updatedAt: 1000,
			models: [
				{
					pricing: { prompt: 0.06, completion: 0.33, speed: 92 },
					cacheKey: 'id@provider',
					id: 'llama-3.3-70b',
					provider: 'hetzner',
				},
				{
					tags: ['fast', 'open-weights'],
					id: 'qwen-2.5',
				},
				{
					description: 'Line one\nLine two',
					id: 'multiline',
				},
			],
		}
		const str = NaN0.stringify(input)
		const parsed = NaN0.parse(str)
		assert.deepStrictEqual(parsed, input)
	})
})
