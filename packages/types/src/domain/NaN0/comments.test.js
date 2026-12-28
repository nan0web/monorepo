import { describe, it } from 'node:test'
import assert from 'node:assert'
import NaN0 from '../NaN0.js'

describe('NaN0 comments & round-trip regressions', () => {
	it('How to parse retrieve comments from the source', () => {
		const str = [
			`# This is a top‑level comment`,
			`name: Example`,
			`# Multiline comment attached to the next key`,
			`  More details about the value.`,
			`description: |`,
			`  First line`,
			`  Second line`,
		].join('\n')
		const ctx = { comments: [] }
		const parsed = NaN0.parse(str, ctx)
		assert.deepStrictEqual(ctx.comments, [
			{ id: 'name', text: 'This is a top‑level comment' },
			{
				id: 'description',
				text: 'Multiline comment attached to the next key\nMore details about the value.',
			},
		])
		assert.deepStrictEqual(parsed, {
			name: 'Example',
			description: 'First line\nSecond line',
		})
	})

	it('should preserve comment order for 3+ keys', () => {
		const str = [`# C1`, `k1: v1`, `# C2`, `k2: v2`, `# C3`, `k3: v3`].join('\n')
		const ctx = { comments: [] }
		NaN0.parse(str, ctx)
		assert.deepStrictEqual(ctx.comments, [
			{ id: 'k1', text: 'C1' },
			{ id: 'k2', text: 'C2' },
			{ id: 'k3', text: 'C3' },
		])
	})

	it('should round-trip array objects when first key is nested object, array, or multiline', () => {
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
		assert.deepStrictEqual(NaN0.parse(NaN0.stringify(input)), input)
	})
})
