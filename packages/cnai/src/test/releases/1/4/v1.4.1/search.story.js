import { describe, it, mock } from 'node:test'
import assert from 'node:assert/strict'
import { SpecRunner } from '@nan0web/ui/testing'
import { SearchSourcesIntent } from '../../../../../domain/intents/SearchSourcesIntent.js'
import { FractalIndexer } from '../../../../../domain/index/FractalIndexer.js'

describe('SearchSourcesIntent Story (SpecRunner)', () => {
	const workspaceRoot = '/mock/root'
	const mockEmbedder = { embed: async () => [1, 0] }

	it('Scenario: Successful search yielding results', async () => {
		mock.method(FractalIndexer.prototype, 'search', async () => [
			{ file: '/packages/test/README.md', content: 'hello world', tier: 'L1', distance: 0.1 },
		])

		const stream = [
			{ SearchSourcesIntent: { query: 'hello' } },
			{ progress: '*' },
			{ show: '*' },
			{ result: '*' },
		]

		const runner = new SpecRunner(
			{ stream, registry: { SearchSourcesIntent } },
			{ workspaceRoot, embedder: mockEmbedder }
		)
		for await (const it of runner.run()) {
		}

		mock.restoreAll()
	})

	it('Scenario: Search with no results', async () => {
		mock.method(FractalIndexer.prototype, 'search', async () => [])

		const stream = [
			{ SearchSourcesIntent: { query: 'nothing' } },
			{ progress: '*' },
			{ show: '*' }, // warning about no results
		]

		const runner = new SpecRunner(
			{ stream, registry: { SearchSourcesIntent } },
			{ workspaceRoot, embedder: mockEmbedder }
		)
		for await (const it of runner.run()) {
		}

		mock.restoreAll()
	})
})
