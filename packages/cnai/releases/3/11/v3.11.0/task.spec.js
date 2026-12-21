import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { AiAppModel } from '../../../../src/domain/apps/AiAppModel.js'
import { IndexWorkspaceApp } from '../../../../src/domain/apps/IndexWorkspaceApp.js'
import { SearchSourcesIntent } from '../../../../src/domain/intents/SearchSourcesIntent.js'
import { FractalIndexer } from '../../../../src/domain/index/FractalIndexer.js'
import { Projection } from '../../../../src/domain/index/Projection.js'
import { RefsIntent } from '../../../../src/domain/intents/RefsIntent.js'
import { MarkdownLinkChecker } from '../../../../src/domain/index/MarkdownLinkChecker.js'
import { VectorDB } from '../../../../src/domain/index/VectorDB.js'

/**
 * Stubs VectorDB disk persistence (hnswlib-node) for In-Memory DB tests.
 * @template T
 * @param {() => Promise<T>} fn
 * @returns {Promise<T>}
 */
async function withStubbedVectorDb(fn) {
	const origSave = VectorDB.prototype.save
	const origLoad = VectorDB.prototype.load
	VectorDB.prototype.save = async () => {}
	VectorDB.prototype.load = async () => true
	try {
		return await fn()
	} finally {
		VectorDB.prototype.save = origSave
		VectorDB.prototype.load = origLoad
	}
}

/**
 * Deterministic in-memory embedder mock.
 */
class MockEmbedder {
	/**
	 * @param {string} text
	 * @returns {Promise<number[]>}
	 */
	async embed(text) {
		const len = Math.max(1, String(text || '').length)
		return [1, len / 1000, 0.5, 0.25]
	}

	/**
	 * @param {string[]} texts
	 * @returns {Promise<number[][]>}
	 */
	async embedBatch(texts) {
		return texts.map((t, i) => [1, (t.length + i) / 1000, 0.5, 0.25])
	}
}

/**
 * Creates a connected In-Memory DB with predefined files.
 * @param {Array<[string, any]>} predefined
 */
async function createMemoryDb(predefined) {
	const db = new DB({ predefined })
	await db.connect()
	return db
}

/**
 * Collects all yielded intents and final return value from an async generator.
 * @param {AsyncGenerator<any, any, any>} gen
 */
async function collect(gen) {
	const events = []
	let returned
	while (true) {
		const step = await gen.next()
		if (step.done) {
			returned = step.value
			break
		}
		events.push(step.value)
	}
	return { events, returned }
}

/**
 * Extracts payload/data from a result intent.
 * @param {any} intent
 */
function unwrapResult(intent) {
	return intent?.data ?? intent?.payload ?? intent
}

describe('v3.11.0 — Fractal Search & Reference Integrity CLI', () => {
	describe('cnai index (IndexWorkspaceApp + FractalIndexer)', () => {
		it('defaults to tier "all" and indexes L0, L1, L2 via FractalIndexer', async () => {
			await withStubbedVectorDb(async () => {
				const db = await createMemoryDb([
					['AGENTS.md', '---\nfractal: root\n---\n# Root Map'],
					['README.md', '# Sample Package\nOverview text.'],
					['package.json', { name: '@nan0web/sample' }],
					['src/Greeter.js', 'export class Greeter {\n  greet() { return "hi" }\n}'],
				])
				const app = new IndexWorkspaceApp(
					{ silent: true },
					{ db, embedder: new MockEmbedder(), t: (s) => s }
				)
				assert.equal(app.tier, 'all')

				const { returned } = await collect(app.run())
				const res = unwrapResult(returned)
				assert.equal(res.success, true)
				assert.ok(res.tiers.L0.indexed >= 1, 'L0 tier should be indexed')
				assert.ok(res.tiers.L1.indexed >= 1, 'L1 tier should be indexed')
				assert.ok(res.tiers.L2.indexed >= 1, 'L2 tier should be indexed')
				await db.disconnect()
			})
		})

		it('supports --tier L0 to index only L0 tier', async () => {
			await withStubbedVectorDb(async () => {
				const db = await createMemoryDb([
					['AGENTS.md', '---\nfractal: root\n---\n# Root'],
					['README.md', '# Readme'],
					['src/index.js', 'export const answer = 42'],
				])
				const app = new IndexWorkspaceApp(
					{ tier: 'L0', silent: true },
					{ db, embedder: new MockEmbedder(), t: (s) => s }
				)
				const { returned } = await collect(app.run())
				const res = unwrapResult(returned)
				assert.equal(res.success, true)
				assert.deepEqual(Object.keys(res.tiers), ['L0'])
				assert.equal(res.tiers.L0.indexed, 1)
				await db.disconnect()
			})
		})

		it('supports --include "**/AGENTS.md" to index only matching files', async () => {
			await withStubbedVectorDb(async () => {
				const db = await createMemoryDb([
					['AGENTS.md', '---\nfractal: root\n---\n# Root AGENTS'],
					['packages/a/AGENTS.md', '---\nfractal: pkg-a\n---\n# Pkg A AGENTS'],
					['packages/a/README.md', '# Should be skipped'],
					['packages/a/src/a.js', 'export const skipped = true'],
					['packages/a/package.json', { name: '@nan0web/a' }],
				])
				const indexer = new FractalIndexer({ tier: 'L0', include: '**/AGENTS.md' }, { db })
				const summary = await indexer.indexAll(new MockEmbedder(), { include: '**/AGENTS.md' })
				assert.equal(summary.tiers.L0.indexed, 2)

				const app = new IndexWorkspaceApp(
					{ tier: 'L0', include: '**/AGENTS.md', force: true, silent: true },
					{ db, embedder: new MockEmbedder(), t: (s) => s }
				)
				const { returned } = await collect(app.run())
				const res = unwrapResult(returned)
				assert.equal(res.success, true)
				assert.equal(res.tiers.L0.indexed, 2)
				await db.disconnect()
			})
		})
	})

	describe('cnai search (SearchSourcesIntent + CnaiSearchAgent + FractalIndexer)', () => {
		it('passes --tier to FractalIndexer.search and emits Projection[] for --json', async () => {
			/** @type {any} */
			let receivedOpts = null
			const mockIndexer = {
				search: async (query, embedder, opts) => {
					assert.equal(query, 'Model-as-Schema')
					assert.ok(embedder)
					receivedOpts = opts
					return [
						{
							file: 'docs/schema.md',
							content: '# Model-as-Schema\nline 2\nline 3',
							tier: 'L1',
							distance: 0.08,
						},
					]
				},
			}
			const intent = new SearchSourcesIntent(
				{ query: 'Model-as-Schema', tier: 'L1', limit: 5, json: true },
				{ fractalIndexer: mockIndexer, embedder: new MockEmbedder(), t: (s) => s }
			)
			assert.equal(intent.tier, 'L1')

			const { events, returned } = await collect(intent.run())
			assert.deepEqual(receivedOpts, { limit: 5, tier: 'L1' })

			const out = unwrapResult(returned ?? events[events.length - 1])
			assert.ok(Array.isArray(out), '--json result must be Projection[]')
			assert.equal(out.length, 1)
			assert.ok(out[0] instanceof Projection)
			assert.equal(out[0].source, 'docs/schema.md')
			assert.equal(out[0].totalLines, 3)
			assert.ok(out[0].bytes > 0)
			assert.ok(out[0].totalTokens > 0)
			assert.equal(out[0].hash.length, 64)
			assert.deepEqual(out[0].slice, [1, 3])
			assert.ok(out[0].content.includes('Model-as-Schema'))
		})

		it('defaults tier to "all" and outputs formatted markdown without node:fs', async () => {
			const mockIndexer = {
				search: async (_q, _e, opts) => {
					assert.equal(opts.tier, 'all')
					return [
						{
							file: 'packages/cnai/README.md',
							content: '# CNAI\nUnified AI Kernel',
							tier: 'L0',
							distance: 0.05,
						},
					]
				},
			}
			const intent = new SearchSourcesIntent(
				{ query: 'Unified AI' },
				{ fractalIndexer: mockIndexer, embedder: new MockEmbedder(), t: (s) => s }
			)
			assert.equal(intent.tier, 'all')

			const { events } = await collect(intent.run())
			const shown = events.find((e) => e.type === 'show')
			assert.ok(shown, 'Should emit formatted show intent')
			assert.ok(String(shown.message).includes('packages/cnai/README.md'))
			assert.ok(String(shown.message).includes('Unified AI Kernel'))
		})
	})

	describe('cnai refs (RefsIntent + CallGraphIndex + MarkdownLinkChecker)', () => {
		it('is registered in AiAppModel.command.options with alias "refs"', () => {
			assert.equal(RefsIntent.alias, 'refs')
			assert.ok(AiAppModel.command.options.includes(RefsIntent))
		})

		it('finds JS/TS export, import and call references via CallGraphIndex', async () => {
			const db = await createMemoryDb([
				['src/math.js', 'export function computeSum(a, b) {\n  return a + b\n}\n'],
				[
					'src/app.js',
					"import { computeSum } from './math.js'\nexport const total = computeSum(2, 3)\n",
				],
				['README.md', '# Math Docs'],
			])
			const intent = new RefsIntent({ target: 'computeSum', json: true }, { db, t: (s) => s })
			const { events, returned } = await collect(intent.run())
			const res = unwrapResult(returned ?? events[events.length - 1])
			assert.equal(res.mode, 'code')
			assert.ok(res.references.some((r) => r.file === 'src/math.js' && r.kind === 'export'))
			assert.ok(res.references.some((r) => r.file === 'src/app.js' && r.kind === 'import'))
			assert.ok(res.references.some((r) => r.file === 'src/app.js' && r.kind === 'call'))

			const textIntent = new RefsIntent({ target: 'computeSum' }, { db, t: (s) => s })
			const { events: textEvents } = await collect(textIntent.run())
			const shown = textEvents.find((e) => e.type === 'show')
			assert.ok(shown && String(shown.message).includes('src/app.js'))
			await db.disconnect()
		})

		it('detects broken relative markdown links, images, and frontmatter parent while ignoring external URLs', async () => {
			const db = await createMemoryDb([
				[
					'docs/guide.md',
					[
						'---',
						'parent: ../MISSING.md',
						'---',
						'# Guide',
						'',
						'Valid: [Target](./target.md) and [External](https://example.com) and [Mail](mailto:a@b.c) and [Anchor](#section)',
						'Broken link: [Ghost](./missing.md)',
						'Broken image: ![Diagram](./missing.png)',
						'Valid image: ![Logo](./logo.png)',
					].join('\n'),
				],
				['docs/target.md', '# Target\nSee [Guide](./guide.md).'],
				['docs/logo.png', 'png-bytes'],
			])
			const checker = new MarkdownLinkChecker()
			const report = await checker.checkIntegrity(db, ['docs/guide.md', 'docs/target.md'], {
				targetFile: 'docs/target.md',
			})
			assert.equal(report.valid, false)
			const brokenTargets = report.broken.map((b) => b.target).sort()
			assert.deepEqual(brokenTargets, ['../MISSING.md', './missing.md', './missing.png'])
			assert.ok(
				report.broken.some((b) => b.kind === 'frontmatter:parent' && b.target === '../MISSING.md')
			)
			assert.ok(report.broken.some((b) => b.kind === 'image' && b.target === './missing.png'))
			assert.ok(
				report.inbound.some(
					(i) => i.source === 'docs/guide.md' && i.resolved === 'docs/target.md'
				),
				'Should report inbound references to target.md for safe moves'
			)
			await db.disconnect()
		})

		it('detects inbound markdown references for safe file moves via RefsIntent', async () => {
			const db = await createMemoryDb([
				[
					'docs/guide.md',
					'---\nparent: ../MISSING.md\n---\nSee [Target](./target.md) and [Ghost](./missing.md).',
				],
				['docs/target.md', '# Target\nSee [Guide](./guide.md).'],
			])
			const intent = new RefsIntent({ target: 'docs/target.md', json: true }, { db, t: (s) => s })
			const { events, returned } = await collect(intent.run())
			const res = unwrapResult(returned ?? events[events.length - 1])
			assert.equal(res.mode, 'markdown')
			assert.equal(res.valid, false)
			assert.ok(
				res.inbound.some((i) => i.source === 'docs/guide.md' && i.resolved === 'docs/target.md'),
				'RefsIntent should report inbound references to target.md'
			)
			assert.ok(res.broken.some((b) => b.target === '../MISSING.md'))
			assert.ok(res.broken.some((b) => b.target === './missing.md'))
			await db.disconnect()
		})

		it('filters markdown integrity checks via --include "**/AGENTS.md"', async () => {
			const db = await createMemoryDb([
				['AGENTS.md', '---\ntitle: root\n---\nSee [Broken Root](./nope.md).'],
				['packages/sub/AGENTS.md', '---\nparent: ../../AGENTS.md\n---\n# Sub'],
				['docs/other.md', 'Ignored broken link: [Skip](./missing-other.md)'],
			])
			const intent = new RefsIntent({ include: '**/AGENTS.md', json: true }, { db, t: (s) => s })
			const { events, returned } = await collect(intent.run())
			const res = unwrapResult(returned ?? events[events.length - 1])
			assert.equal(res.mode, 'markdown')
			assert.equal(res.totalFiles, 2)
			assert.equal(res.broken.length, 1)
			assert.equal(res.broken[0].source, 'AGENTS.md')
			assert.equal(res.broken[0].target, './nope.md')
			await db.disconnect()
		})
	})
})
