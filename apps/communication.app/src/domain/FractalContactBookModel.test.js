import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { SpecRunner } from '@nan0web/ui/testing'
import { FractalContactBookModel, CirclesCommand, InitCommand } from '../index.js'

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

	it('CirclesCommand and InitCommand manage data-driven circles via SpecRunner', async () => {
		const db = new DB()
		await db.connect()
		const registry = { CirclesCommand, InitCommand }

		assert.equal(CirclesCommand.action.positional, true)

		await SpecRunner.execute(
			[
				{ CirclesCommand: { action: 'set', circles: '7i,work,friends' } },
				{ show: 'Updated circles: 7i, work, friends' },
				{ result: { ok: true, circles: ['7i', 'work', 'friends'] } },
			],
			registry,
			assert,
			{ db },
		)

		await SpecRunner.execute(
			[
				{ CirclesCommand: { action: 'add', circle: 'mentors' } },
				{ show: 'Added circle "mentors". Active: 7i, work, friends, mentors' },
				{ result: { ok: true, circle: 'mentors', circles: ['7i', 'work', 'friends', 'mentors'] } },
			],
			registry,
			assert,
			{ db },
		)

		await SpecRunner.execute(
			[
				{ InitCommand: { author: 'soul:alex', circle: 'work', circles: '7i,work' } },
				{ show: 'Initialized contact soul:alex in circle work' },
				{
					result: {
						ok: true,
						dryRun: false,
						contact: { soulId: 'soul:alex', circle: 'work', name: 'soul:alex', devices: [] },
					},
				},
			],
			registry,
			assert,
			{ db },
		)

		await SpecRunner.execute(
			[
				{ CirclesCommand: { action: 'list' } },
				{ show: 'Configured circles: 7i, work' },
				{ result: { ok: true, circles: ['7i', 'work'] } },
			],
			registry,
			assert,
			{ db },
		)
	})
})
