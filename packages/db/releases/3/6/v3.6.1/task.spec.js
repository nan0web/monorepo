import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '../../../../src/DB/DB.js'

describe('DB v3.6.1 — fetch cache & inheritance contract', () => {
	const predefined = [
		['_.yaml', { site: 'Bank', theme: 'light' }],
		['_/nav.yaml', { items: ['Home', 'Cards'] }],
		['uk/_.yaml', { lang: 'uk' }],
		['uk/_/contacts.yaml', { phone: '0800' }],
		['uk/shared/terms.yaml', { fee: '0%' }],
		['uk/news/a.yaml', { title: 'A', terms: { $ref: '/uk/shared/terms.yaml' } }],
		['uk/news/b.yaml', { title: 'B', terms: { $ref: '/uk/shared/terms.yaml' } }],
		['uk/news/c.yaml', { title: 'C', terms: { $ref: '/uk/shared/terms.yaml' } }],
	]

	it('reads base/global/ref files once per directory and invalidates on write', async () => {
		const db = new DB({ predefined: new Map(predefined) })
		await db.connect()

		let loadCalls = 0
		let readDirCalls = 0
		const origLoad = db.loadDocument.bind(db)
		const origReadDir = db.readDir.bind(db)

		db.loadDocument = async (...args) => {
			loadCalls++
			return origLoad(...args)
		}
		db.readDir = (...args) => {
			readDirCalls++
			return origReadDir(...args)
		}

		// 1. First read of a.yaml (warms up directory and $ref cache)
		const a = await db.fetch('uk/news/a.yaml')
		const afterFirstReadDirs = readDirCalls
		const afterFirstLoads = loadCalls

		// 2. Read b.yaml and c.yaml in the same directory — 0 new readDir calls, only 2 loadDocument calls
		const [b, c] = await Promise.all([
			db.fetch('uk/news/b.yaml'),
			db.fetch('uk/news/c.yaml'),
		])

		for (const [doc, title] of [
			[a, 'A'],
			[b, 'B'],
			[c, 'C'],
		]) {
			assert.equal(doc.title, title)
			assert.equal(doc.site, 'Bank')
			assert.equal(doc.lang, 'uk')
			assert.deepEqual(doc.nav, { items: ['Home', 'Cards'] })
			assert.deepEqual(doc.contacts, { phone: '0800' })
			assert.equal(doc.terms.fee, '0%')
		}

		assert.equal(
			readDirCalls,
			afterFirstReadDirs,
			'readDir must not be called again for b.yaml and c.yaml in the same directory'
		)
		assert.equal(
			loadCalls,
			afterFirstLoads + 2,
			'only the documents themselves must be loaded for b.yaml and c.yaml (without re-reading _.yaml, _/*, $ref)'
		)

		// 3. Repeat read of the same documents — 0 new reads
		const beforeRepeatLoads = loadCalls
		await db.fetch('uk/news/a.yaml')
		await db.fetch('uk/news/b.yaml')
		assert.equal(loadCalls, beforeRepeatLoads, 'repeat fetch must not call loadDocument')
		assert.equal(readDirCalls, afterFirstReadDirs, 'repeat fetch must not call readDir')

		// 4. Cache mutation protection
		a.title = 'MUTATED'
		const aFresh = await db.fetch('uk/news/a.yaml')
		assert.equal(aFresh.title, 'A')

		// 5. Cache invalidation on save
		await db.saveDocument('uk/news/a.yaml', { title: 'A-updated' })
		const a2 = await db.fetch('uk/news/a.yaml')
		assert.equal(a2.title, 'A-updated')
		assert.equal(a2.site, 'Bank')
	})

	it('does not throw DataCloneError when fetching documents with functions (e.g. Markdown AST)', async () => {
		const db = new DB({
			predefined: new Map([
				['uk/docs/index.md', { title: 'Docs', render: (el) => el.language }],
			]),
		})
		await db.connect()

		const doc = await db.fetch('uk/docs/index.md')
		assert.equal(doc.title, 'Docs')
		assert.equal(typeof doc.render, 'function')
	})
})
