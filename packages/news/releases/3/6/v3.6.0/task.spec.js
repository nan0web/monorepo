import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'

describe('v3.6.0: Єдиний конфігурований парсер та Content-as-Code ядро', () => {
	it('ContentPageModel валідує та зберігає канонічний Frontmatter + content', async () => {
		const { ContentPageModel } = await import('../../../../src/domain/ContentPageModel.js')
		const page = new ContentPageModel({
			id: 'news-1',
			lang: 'uk',
			section: 'infosfera',
			type: 'news',
			slug: 'test-news',
			title: 'Тестова новина',
			date: '2026-12-09',
			content: '# Тестова новина\n\nТекст.',
		})
		assert.equal(page.lang, 'uk')
		assert.equal(page.slug, 'test-news')
	})

	it('PipelineConfigModel описує джерела, фільтри, трансформації та публікацію', async () => {
		const { PipelineConfigModel } = await import('../../../../src/domain/PipelineConfigModel.js')
		const cfg = new PipelineConfigModel({
			sources: [{ type: 'rss', url: 'https://example.com/rss.xml' }],
			transforms: ['translate:uk', 'rewrite'],
		})
		assert.equal(cfg.sources.length, 1)
		assert.deepEqual(cfg.transforms, ['translate:uk', 'rewrite'])
	})

	it('MarkdownPublisher записує статтю у data/<lang>/<section>/<YYYY>/<MM>/<DD>/<slug>/README.md через @nan0web/db і оновлює індекс', async () => {
		const { MarkdownPublisher } = await import('../../../../src/publish/MarkdownPublisher.js')
		const db = new DB()
		await db.connect()
		const publisher = new MarkdownPublisher({ db })
		const result = await publisher.publish({
			id: 'art-42',
			lang: 'uk',
			section: 'news',
			type: 'news',
			slug: 'first-article',
			title: 'Перша новина',
			date: '2026-12-09',
			content: 'Короткий текст новини.',
		})
		assert.equal(result.path, 'data/uk/news/2026/12/09/first-article/README.md')
	})

	it('NewsPipeline оркеструє адаптери джерел у режимі dryRun без запису в Git', async () => {
		const { NewsPipeline } = await import('../../../../src/pipeline/NewsPipeline.js')
		const db = new DB()
		await db.connect()
		const pipeline = new NewsPipeline({ db, dryRun: true })
		const report = await pipeline.run({
			sources: [{ type: 'rss', items: [{ title: 'Item 1', url: 'https://example.com/1' }] }],
		})
		assert.equal(report.dryRun, true)
		assert.equal(report.processed, 1)
	})
})
