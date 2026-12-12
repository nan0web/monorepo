import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { SyncApp } from './SyncApp.js'

describe('SyncApp.story', () => {
	it('loads and saves document via In-Memory DB', async () => {
		const db = new DB({ predefined: [['index', { count: 1 }]] })
		await db.connect()

		const app = new SyncApp({ target: 'index' }, { db })
		const gen = app.run()
		let step = await gen.next()
		while (!step.done) step = await gen.next()

		const res = step.value?.data || step.value
		assert.equal(res.ok, true)
		const saved = await db.loadDocument('index')
		assert.equal(saved.count, 1)
		assert.ok(saved.syncedAt)
	})
})
