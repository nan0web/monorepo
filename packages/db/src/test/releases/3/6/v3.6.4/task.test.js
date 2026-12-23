import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '../../../../../index.js'

describe('Release v3.6.4 Regression: fetchMerged Clone Guard & createRootUp Delta', () => {
	it('DBBase.createRootUp() returns relative delta a/b for foundDir=/root and target=/root/a/b', async () => {
		const db = new DB({
			predefined: new Map([['/root/.agent/strategy.nan0', { budgetLimitUsd: 3 }]]),
		})
		await db.connect()

		const found = await db.createRootUp('.agent/strategy', '/root/a/b')
		assert.equal(found.cwd, '/root')
		assert.equal(found.root, 'a/b')
	})

	it('DBFetch.fetchMerged() does not throw DataCloneError for documents with functions', async () => {
		const db = new DB({
			predefined: new Map([['doc.json', { title: 'ok', fn: () => 'hello' }]]),
		})
		await db.connect()

		const doc = await db.fetch('doc.json')
		assert.equal(doc.title, 'ok')
		assert.equal(typeof doc.fn, 'function')
	})
})
