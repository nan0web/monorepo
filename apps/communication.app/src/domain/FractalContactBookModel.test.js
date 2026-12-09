import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { FractalContactBookModel, CirclesCommand, InitCommand } from '../index.js'

/**
 * Drains an async generator and returns its final return value.
 * @param {AsyncGenerator} gen
 */
async function collect(gen) {
	let step = await gen.next()
	while (!step.done) {
		step = await gen.next()
	}
	return step.value
}

describe('FractalContactBookModel — Data-driven we/ circles', () => {
	it('resolves circles dynamically from $db (we/circles and index) and supports add/remove/set', async () => {
		const db = new DB()
		await db.connect()

		const book = new FractalContactBookModel({}, { db })

		const initial = await book.resolveCircles()
		assert.ok(initial.includes('7i'))

		const added = await book.addCircle('mentors')
		assert.equal(added.circle, 'mentors')
		assert.ok(added.circles.includes('mentors'))

		const contact = await book.addContact({
			soulId: 'soul:mentor1',
			circle: 'mentors',
			name: 'Mentor One',
		})
		assert.equal(contact.circle, 'mentors')

		const removed = await book.removeCircle('mentors')
		assert.equal(removed.circle, 'mentors')
		assert.equal(removed.circles.includes('mentors'), false)

		await db.saveDocument('index', { circles: ['core', 'friends'] })
		const freshDb = new DB()
		await freshDb.connect()
		await freshDb.saveDocument('index', { circles: ['core', 'friends'] })
		const fromIndex = new FractalContactBookModel({}, { db: freshDb })
		assert.deepEqual(await fromIndex.resolveCircles(), ['core', 'friends'])
	})

	it('rejects empty circles list and unknown circle removal', async () => {
		const db = new DB()
		await db.connect()

		const book = new FractalContactBookModel({}, { db })
		await assert.rejects(() => book.setCircles([]), /circle/i)
		await assert.rejects(() => book.removeCircle('nonexistent'), /not found/i)
	})

	it('CirclesCommand and InitCommand manage data-driven circles via CLI', async () => {
		const db = new DB()
		await db.connect()

		const setCmd = new CirclesCommand({ action: 'set', circles: '7i,work,friends' }, { db })
		const setRes = await collect(setCmd.run())
		assert.deepEqual(setRes.data.circles, ['7i', 'work', 'friends'])

		const addCmd = new CirclesCommand({ action: 'add', circle: 'mentors' }, { db })
		const addRes = await collect(addCmd.run())
		assert.deepEqual(addRes.data.circles, ['7i', 'work', 'friends', 'mentors'])

		const initCmd = new InitCommand({ author: 'soul:alex', circle: 'work', circles: '7i,work' }, { db })
		const initRes = await collect(initCmd.run())
		assert.equal(initRes.data.ok, true)
		assert.equal(initRes.data.contact.circle, 'work')

		const listCmd = new CirclesCommand({ action: 'list' }, { db })
		const listRes = await collect(listCmd.run())
		assert.deepEqual(listRes.data.circles, ['7i', 'work'])
	})
})
