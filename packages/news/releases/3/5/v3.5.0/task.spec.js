import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { EmbeddingProviderModel } from '@nan0web/ai'
import {
	MatrixNodeModel,
	MatrixLoader,
	SemanticRouter,
	SemanticRoutingLogModel,
	NewsArticle,
	NewsCollectorApp,
} from '../../../../src/domain/index.js'

/**
 * Deterministic mock embedding provider for unit & scenario tests.
 * Maps text keywords into orthogonal unit-ish vectors in R^6:
 * [war, gambling, tech, finance, politics, duplicateSignal]
 */
class MockEmbeddingProvider extends EmbeddingProviderModel {
	static id = { help: 'Provider ID', default: 'mock-e5-v1' }

	constructor(data = {}) {
		super({ id: 'mock-e5-v1', model: 'mock-e5', dimensions: 6, ...data })
	}

	async embed(input) {
		if (Array.isArray(input)) {
			return this.embedBatch(input)
		}
		const t = String(input).toLowerCase()
		const vec = [
			t.includes('war') || t.includes('frontline') || t.includes('drone') ? 1 : 0,
			t.includes('casino') || t.includes('betting') || t.includes('gambling') ? 1 : 0,
			t.includes('local ai') || t.includes('llm') || t.includes('gguf') ? 1 : 0,
			t.includes('bank') || t.includes('inflation') || t.includes('finance') ? 1 : 0,
			t.includes('parliament') || t.includes('election') || t.includes('politics') ? 1 : 0,
			t.includes('breaking-unique-72h') ? 0.99 : 0,
		]
		const norm = Math.hypot(...vec)
		return norm > 0 ? vec.map((v) => v / norm) : [0, 0, 0, 0, 0, 0]
	}

	async embedBatch(texts) {
		return Promise.all(texts.map((t) => this.embed(t)))
	}
}

describe('Release v3.5.0: Semantic Matrix Router & Audit Log', () => {
	it('loads matrix/*.md tree from In-Memory @nan0web/db and caches prototype embeddings by hash + provider.id', async () => {
		const db = new DB()
		await db.saveFile(
			'matrix/ban/gambling.md',
			[
				'---',
				'polarity: exclude',
				'threshold: 0.75',
				'weight: 1',
				'enabled: true',
				'---',
				'',
				'Online casino bonuses and sports betting promo codes.',
				'',
				'Win big jackpot on slot machines today.',
			].join('\n')
		)
		await db.saveFile(
			'matrix/in/it/local-ai.md',
			[
				'---',
				'polarity: include',
				'threshold: 0.35',
				'weight: 1.2',
				'enabled: true',
				'---',
				'',
				'Running local AI and quantized LLM models in GGUF format.',
			].join('\n')
		)

		let embedCalls = 0
		const provider = new MockEmbeddingProvider()
		const origBatch = provider.embedBatch.bind(provider)
		provider.embedBatch = async (texts) => {
			embedCalls += texts.length
			return origBatch(texts)
		}

		const loader = new MatrixLoader({ db, provider, matrixRoot: 'matrix' })
		const nodesFirst = await loader.load()

		assert.strictEqual(nodesFirst.length, 2)
		const banNode = nodesFirst.find((n) => n.path === 'ban/gambling')
		assert.ok(banNode instanceof MatrixNodeModel)
		assert.strictEqual(banNode.polarity, 'exclude')
		assert.strictEqual(banNode.threshold, 0.75)
		assert.strictEqual(banNode.prototypes.length, 2)
		assert.strictEqual(embedCalls, 3)

		// Second load must hit @nan0web/db vector cache without calling embedBatch
		const nodesSecond = await loader.load()
		assert.strictEqual(nodesSecond.length, 2)
		assert.strictEqual(embedCalls, 3)
	})

	it('intercepts ban/* even when the banned content appears only in the last body block', async () => {
		const db = new DB()
		await db.saveFile(
			'matrix/ban/gambling.md',
			[
				'---',
				'polarity: exclude',
				'threshold: 0.75',
				'enabled: true',
				'---',
				'',
				'Online casino bonuses and sports betting promo codes.',
			].join('\n')
		)
		await db.saveFile(
			'matrix/in/it/local-ai.md',
			[
				'---',
				'polarity: include',
				'threshold: 0.30',
				'enabled: true',
				'---',
				'',
				'Running local AI and quantized LLM models in GGUF format.',
			].join('\n')
		)

		const provider = new MockEmbeddingProvider()
		const loader = new MatrixLoader({ db, provider, matrixRoot: 'matrix' })
		const router = new SemanticRouter({ db, provider, loader })

		const article = new NewsArticle({
			title: 'Local AI LLM benchmark in GGUF',
			url: 'https://example.com/local-ai-promo',
			blocks: [
				'Local AI LLM benchmark in GGUF',
				'New quantized LLM runs fast on consumer laptops.',
				'Technical details about memory bandwidth and inference.',
				'Sponsored: claim your online casino betting bonus now!',
			],
		})

		const decision = await router.route(article)
		assert.strictEqual(decision.decision, 'rejected_ban')
		assert.strictEqual(decision.matchedNode, 'ban/gambling')
		assert.strictEqual(decision.matchedBlockIndex, 3)
		assert.ok(decision.normalizedScore >= 0.75)
	})

	it('applies multiplicative scoring across title, lead, and best body chunk for in/* nodes', async () => {
		const db = new DB()
		await db.saveFile(
			'matrix/in/war.md',
			[
				'---',
				'polarity: include',
				'threshold: 0.40',
				'weight: 1',
				'enabled: true',
				'---',
				'',
				'Frontline war update and drone operations.',
			].join('\n')
		)

		const provider = new MockEmbeddingProvider()
		const loader = new MatrixLoader({ db, provider, matrixRoot: 'matrix' })
		const router = new SemanticRouter({ db, provider, loader })

		const strongArticle = new NewsArticle({
			title: 'Frontline war drone report',
			url: 'https://example.com/war-1',
			blocks: [
				'Frontline war drone report',
				'Drone operations continue along the frontline.',
				'Detailed war logistics overview.',
			],
		})

		const accepted = await router.route(strongArticle)
		assert.strictEqual(accepted.decision, 'accepted')
		assert.strictEqual(accepted.matchedNode, 'in/war')
		assert.ok(accepted.normalizedScore >= 0.4)

		// Clickbait title without matching lead/body should be penalized multiplicatively
		const weakArticle = new NewsArticle({
			title: 'War',
			url: 'https://example.com/war-clickbait',
			blocks: [
				'War',
				'Completely unrelated finance inflation report.',
				'Bank rates remain unchanged.',
			],
		})

		const rejected = await router.route(weakArticle)
		assert.strictEqual(rejected.decision, 'rejected_low_score')
		assert.ok(rejected.normalizedScore < 0.4)
	})

	it('deduplicates similar (title + lead) articles within 72h window and allows after 72h', async () => {
		const db = new DB()
		await db.saveFile(
			'matrix/in/it/local-ai.md',
			[
				'---',
				'polarity: include',
				'threshold: 0.30',
				'enabled: true',
				'---',
				'',
				'Local AI LLM models.',
			].join('\n')
		)

		const provider = new MockEmbeddingProvider()
		const loader = new MatrixLoader({ db, provider, matrixRoot: 'matrix' })
		const router = new SemanticRouter({ db, provider, loader, dedupWindowHours: 72, dedupThreshold: 0.9 })

		const now = Date.now()
		const first = new NewsArticle({
			title: 'Local AI LLM release breaking-unique-72h',
			url: 'https://example.com/ai-1',
			published: new Date(now - 2 * 3600 * 1000).toISOString(),
			blocks: [
				'Local AI LLM release breaking-unique-72h',
				'New GGUF weights published today.',
			],
		})
		const res1 = await router.route(first)
		assert.strictEqual(res1.decision, 'accepted')

		const duplicateWithin72h = new NewsArticle({
			title: 'Local AI LLM release breaking-unique-72h',
			url: 'https://example.com/ai-2',
			published: new Date(now - 1 * 3600 * 1000).toISOString(),
			blocks: [
				'Local AI LLM release breaking-unique-72h',
				'New GGUF weights published today.',
			],
		})
		const res2 = await router.route(duplicateWithin72h)
		assert.strictEqual(res2.decision, 'deduplicated')
		assert.ok(res2.duplicateOfItemId)

		const after72h = new NewsArticle({
			title: 'Local AI LLM release breaking-unique-72h',
			url: 'https://example.com/ai-3',
			published: new Date(now + 75 * 3600 * 1000).toISOString(),
			blocks: [
				'Local AI LLM release breaking-unique-72h',
				'New GGUF weights published today.',
			],
		})
		const res3 = await router.route(after72h)
		assert.strictEqual(res3.decision, 'accepted')
	})

	it('persists SemanticRoutingLogModel audit records in @nan0web/db', async () => {
		const db = new DB()
		await db.saveFile(
			'matrix/in/finance.md',
			[
				'---',
				'polarity: include',
				'threshold: 0.30',
				'enabled: true',
				'---',
				'',
				'Central bank inflation and finance policy.',
			].join('\n')
		)

		const provider = new MockEmbeddingProvider()
		const loader = new MatrixLoader({ db, provider, matrixRoot: 'matrix' })
		const router = new SemanticRouter({ db, provider, loader })

		const article = new NewsArticle({
			title: 'Bank inflation update',
			url: 'https://example.com/finance-1',
			blocks: ['Bank inflation update', 'Finance policy announced.'],
		})

		const logEntry = await router.route(article)
		assert.ok(logEntry instanceof SemanticRoutingLogModel)
		assert.strictEqual(logEntry.providerId, 'mock-e5-v1')
		assert.strictEqual(logEntry.decision, 'accepted')
		assert.ok(Array.isArray(logEntry.topCandidates))
		assert.ok(logEntry.createdAt)

		const savedLog = await db.loadDocument(`routing-logs/${logEntry.itemId}`, null)
		assert.ok(savedLog)
		assert.strictEqual(savedLog.decision, 'accepted')
		assert.strictEqual(savedLog.matchedNode, 'in/finance')
	})

	it('integrates SemanticRouter into NewsCollectorApp.run() when semantic routing is enabled', async () => {
		const db = new DB()
		await db.saveFile(
			'matrix/ban/gambling.md',
			'---\npolarity: exclude\nthreshold: 0.75\n---\n\nOnline casino betting.'
		)
		await db.saveFile(
			'matrix/in/it/local-ai.md',
			'---\npolarity: include\nthreshold: 0.30\n---\n\nLocal AI LLM GGUF models.'
		)

		const provider = new MockEmbeddingProvider()
		const app = new NewsCollectorApp(
			{ semantic: true, sources: ['HackerNews'], cached: false },
			{ db, provider, t: (k) => k }
		)
		app._fetchFromSource = async () => [
			new NewsArticle({
				title: 'Local AI LLM GGUF release',
				url: 'https://example.com/good',
				score: 100,
				blocks: ['Local AI LLM GGUF release', 'Fast local AI inference.'],
			}),
			new NewsArticle({
				title: 'Local AI casino betting bonus',
				url: 'https://example.com/bad',
				score: 999,
				blocks: ['Local AI casino betting bonus', 'Online casino promo.'],
			}),
		]

		const gen = app.run()
		let res = await gen.next()
		while (!res.done) {
			res = await gen.next()
		}

		assert.strictEqual(res.value.data.ok, true)
		assert.strictEqual(res.value.data.data.length, 1)
		assert.strictEqual(res.value.data.data[0].url, 'https://example.com/good')
	})

	it('supports .nan0 matrix documents and skips disabled: true nodes', async () => {
		const db = new DB()
		await db.saveDocument('matrix/in/science', {
			threshold: 0.3,
			prototypes: ['Local AI LLM research paper.'],
		})
		await db.saveDocument('matrix/ban/disabled-ban', {
			disabled: true,
			threshold: 0.1,
			prototypes: ['Local AI LLM research paper.'],
		})

		const provider = new MockEmbeddingProvider()
		const loader = new MatrixLoader({ db, provider, matrixRoot: 'matrix' })
		const router = new SemanticRouter({ db, provider, loader })

		const article = new NewsArticle({
			title: 'Local AI LLM research paper',
			url: 'https://example.com/science',
			blocks: ['Local AI LLM research paper', 'GGUF benchmarks.'],
		})
		const log = await router.route(article)
		assert.strictEqual(log.decision, 'accepted')
		assert.strictEqual(log.matchedNode, 'in/science')
	})
})
