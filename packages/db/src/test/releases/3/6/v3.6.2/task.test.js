import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '../../../../../index.js'

describe('Release v3.6.2 Regression — Fetch cache invalidation on DBDoc mutations', () => {
	it('invalidates _fetchCache after db.set() so db.fetch() returns fresh data', async () => {
		const db = new DB({
			predefined: new Map([['.agent/strategy.json', { models: ['model1', 'model2'] }]]),
		})
		await db.connect()

		const first = await db.fetch('.agent/strategy.json')
		assert.deepEqual(first, { models: ['model1', 'model2'] })

		await db.set('.agent/strategy.json', { models: ['model1', 'model2', 'model3'] })

		const second = await db.fetch('.agent/strategy.json')
		assert.deepEqual(second, { models: ['model1', 'model2', 'model3'] })
		assert.deepEqual(db.data.get('.agent/strategy.json'), {
			models: ['model1', 'model2', 'model3'],
		})
	})

	it('invalidates _fetchCache after db.setAll()', async () => {
		const db = new DB({
			predefined: new Map([['config.json', { a: 1 }]]),
		})
		await db.connect()

		assert.deepEqual(await db.fetch('config.json'), { a: 1 })
		await db.setAll([['config.json', { a: 2 }]])
		assert.deepEqual(await db.fetch('config.json'), { a: 2 })
	})

	it('invalidates _fetchCache after db.saveFile()', async () => {
		const db = new DB({
			predefined: new Map([['notes.txt', 'v1']]),
		})
		await db.connect()

		assert.equal(await db.fetch('notes.txt'), 'v1')
		await db.saveFile('notes.txt', 'v2')
		assert.equal(await db.fetch('notes.txt'), 'v2')
	})

	it('invalidates _fetchCache after db.writeDocument()', async () => {
		const db = new DB({
			predefined: new Map([['log.txt', 'line1\n']]),
		})
		await db.connect()

		assert.equal(await db.fetch('log.txt'), 'line1\n')
		await db.writeDocument('log.txt', 'line2\n')
		assert.equal(await db.fetch('log.txt'), 'line1\nline2\n')
	})
})
