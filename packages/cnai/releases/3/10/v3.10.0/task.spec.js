import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { Model } from '@nan0web/types'
import { Projection } from '../../../../src/domain/index/Projection.js'
import { FractalIndexer } from '../../../../src/domain/index/FractalIndexer.js'
import { CnaiSearchAgent } from '../../../../src/domain/agents/CnaiSearchAgent.js'
import { buildSdkParams } from '../../../../src/domain/core/AiFallback.js'
import { AI } from '../../../../src/domain/core/AI.js'
import { ModelInfo } from '../../../../src/domain/core/ModelInfo.js'

describe('v3.10.0 — Context Projection, AST Deduplication, Search Agent & Prompt Caching', () => {
	describe('Projection contract', () => {
		it('extends Model and computes metadata via Projection.fromContent', () => {
			const text = 'line 1\nline 2\nline 3\nline 4'
			const proj = Projection.fromContent('src/example.js', text, { slice: [2, 3] })
			assert.ok(proj instanceof Model)
			assert.equal(proj.source, 'src/example.js')
			assert.equal(proj.totalLines, 4)
			assert.equal(proj.bytes, Buffer.byteLength(text, 'utf8'))
			assert.ok(proj.totalTokens > 0)
			assert.equal(typeof proj.hash, 'string')
			assert.equal(proj.hash.length, 64)
			assert.deepEqual(proj.slice, [2, 3])
			assert.equal(proj.content, 'line 2\nline 3')
		})

		it('defaults slice to full range when not provided', () => {
			const text = 'alpha\nbeta'
			const proj = Projection.fromContent('README.md', text)
			assert.deepEqual(proj.slice, [1, 2])
			assert.equal(proj.content, text)
		})
	})

	describe('FractalIndexer AST deduplication & CallGraphIndex', () => {
		it('delegates L1 extraction to FastApiDiscovery from @nan0web/inspect', () => {
			const indexer = new FractalIndexer()
			const sample = [
				'/** Greeting service */',
				'export class Greeter {',
				'  static prefix = { help: "Greeting prefix", default: "Hello" }',
				'  async greet(name) {',
				'    return `${this.prefix} ${name}`',
				'  }',
				'}',
			].join('\n')
			const card = indexer._extractApiCard('src/Greeter.js', sample)
			assert.ok(card.includes('// src/Greeter.js'))
			assert.ok(card.includes('class Greeter'))
			assert.ok(card.includes('async greet(name)'))
		})

		it('builds CallGraphIndex and finds symbol references', () => {
			const indexer = new FractalIndexer()
			indexer.buildCallGraph([
				{ path: 'src/a.js', content: 'export function helper() { return 1 }' },
				{
					path: 'src/b.js',
					content: "import { helper } from './a.js'\nexport const run = () => helper()",
				},
			])
			const refs = indexer.findReferences('helper')
			assert.ok(refs.some((r) => r.file === 'src/a.js' && r.kind === 'export'))
			assert.ok(refs.some((r) => r.file === 'src/b.js' && r.kind === 'import'))
			assert.ok(refs.some((r) => r.file === 'src/b.js' && r.kind === 'call'))
		})
	})

	describe('CnaiSearchAgent real search', () => {
		it('removes stub and returns Projection[] via injected fractalIndexer and embedder', async () => {
			const mockEmbedder = {
				embed: async () => [1, 0, 0],
			}
			const mockFractalIndexer = {
				search: async (query, embedder, opts) => {
					assert.equal(query, 'Model-as-Schema')
					assert.equal(embedder, mockEmbedder)
					assert.equal(opts.limit, 5)
					return [
						{
							file: 'docs/model.md',
							content: '# Model-as-Schema\nline 2\nline 3',
							tier: 'L1',
							distance: 0.12,
						},
					]
				},
			}
			const agent = new CnaiSearchAgent(
				{ query: 'Model-as-Schema', limit: 5 },
				{ fractalIndexer: mockFractalIndexer, embedder: mockEmbedder, t: (s) => s }
			)
			const yielded = []
			for await (const step of agent.run()) {
				yielded.push(step)
			}
			const combined = JSON.stringify(yielded)
			assert.ok(!combined.includes('pending...'), 'Must not contain stub pending message')
			assert.ok(!combined.includes('(Stub)'), 'Must not contain (Stub) message')
			const res = yielded[yielded.length - 1]
			assert.equal(res.payload?.success ?? res.data?.success ?? res.success, true)
			const projections =
				res.payload?.projections ?? res.data?.projections ?? res.projections ?? []
			assert.equal(projections.length, 1)
			assert.ok(projections[0] instanceof Projection)
			assert.equal(projections[0].source, 'docs/model.md')
			assert.equal(projections[0].totalLines, 3)
		})

		it('supports injected vectorDb and embedder directly', async () => {
			const mockEmbedder = { embed: async () => [0.5, 0.5] }
			const mockVectorDb = {
				search: (vec, limit) => {
					assert.deepEqual(vec, [0.5, 0.5])
					assert.equal(limit, 3)
					return [{ file: 'src/core.js', content: 'export const x = 1', distance: 0.05 }]
				},
			}
			const agent = new CnaiSearchAgent(
				{ query: 'core', limit: 3 },
				{ vectorDb: mockVectorDb, embedder: mockEmbedder, t: (s) => s }
			)
			const yielded = []
			for await (const step of agent.run()) {
				yielded.push(step)
			}
			const res = yielded[yielded.length - 1]
			const projections =
				res.payload?.projections ?? res.data?.projections ?? res.projections ?? []
			assert.equal(projections.length, 1)
			assert.ok(projections[0] instanceof Projection)
			assert.equal(projections[0].source, 'src/core.js')
		})
	})

	describe('Prompt Caching (cacheControl & cachedInputTokens)', () => {
		const dummyProvider = (id) => ({ id })
		const baseMessages = [{ role: 'user', content: 'Hello' }]

		it('adds cacheControl providerOptions for anthropic', () => {
			const model = new ModelInfo({ id: 'claude-sonnet-4', provider: 'anthropic' })
			const params = buildSdkParams(dummyProvider, model, baseMessages, {
				system: 'You are helpful',
				cacheControl: true,
			})
			assert.deepEqual(params.providerOptions?.anthropic?.cacheControl, { type: 'ephemeral' })
		})

		it('adds cacheControl / promptCacheKey providerOptions for openai', () => {
			const model = new ModelInfo({ id: 'gpt-4o', provider: 'openai' })
			const params = buildSdkParams(dummyProvider, model, baseMessages, {
				system: 'You are helpful',
				cacheControl: true,
				cacheKey: 'sys-v1',
			})
			assert.equal(params.providerOptions?.openai?.promptCacheKey, 'sys-v1')
		})

		it('adds cachedContent / cacheControl providerOptions for google', () => {
			const model = new ModelInfo({ id: 'gemini-2.5-pro', provider: 'google' })
			const params = buildSdkParams(dummyProvider, model, baseMessages, {
				system: 'You are helpful',
				cacheControl: true,
				cachedContent: 'cachedContents/abc123',
			})
			assert.equal(params.providerOptions?.google?.cachedContent, 'cachedContents/abc123')
		})

		it('adds cacheControl for openrouter messages with system prompt', () => {
			const model = new ModelInfo({ id: 'anthropic/claude-3.5-sonnet', provider: 'openrouter' })
			const params = buildSdkParams(dummyProvider, model, baseMessages, {
				system: 'Static system context',
				cacheControl: true,
			})
			assert.deepEqual(params.providerOptions?.openrouter?.cacheControl, { type: 'ephemeral' })
			assert.ok(Array.isArray(params.messages))
			assert.equal(params.messages[0]?.role, 'system')
			assert.deepEqual(params.messages[0]?.providerOptions?.openrouter?.cacheControl, {
				type: 'ephemeral',
			})
		})

		it('normalizes provider cached token fields into Usage.cachedInputTokens in AI', () => {
			const usage1 = AI.normalizeUsage({
				inputTokens: 1000,
				outputTokens: 50,
				cachedInputTokens: 600,
			})
			assert.equal(usage1.cachedInputTokens, 600)

			const usage2 = AI.normalizeUsage({
				inputTokens: 1000,
				outputTokens: 50,
				promptTokensDetails: { cachedTokens: 450 },
			})
			assert.equal(usage2.cachedInputTokens, 450)

			const usage3 = AI.normalizeUsage(
				{ inputTokens: 1000, outputTokens: 50 },
				{ anthropic: { cacheReadInputTokens: 700 } }
			)
			assert.equal(usage3.cachedInputTokens, 700)

			const usage4 = AI.normalizeUsage(
				{ inputTokens: 1000, outputTokens: 50 },
				{ google: { cachedContentTokenCount: 300 } }
			)
			assert.equal(usage4.cachedInputTokens, 300)
		})
	})
})
