import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { CalendarApp } from './CalendarApp.js'

describe('CalendarApp (OLMUI story)', () => {
	it('converts Gregorian date and returns structured result with intents', async () => {
		const db = new DB()
		await db.set('data/uk/_/t', {
			'Day Out of Time': 'День Поза Часом',
			Month: 'Місяць',
			Protalen: 'Проталень',
		})

		const app = new CalendarApp({ date: '2012-12-21', locale: 'uk' }, { db })
		const t = await app._resolveT()
		assert.equal(typeof t, 'function')

		const gen = app.run()
		const intents = []
		let step = await gen.next()
		while (!step.done) {
			intents.push(step.value)
			step = await gen.next()
		}

		assert.equal(step.value.type, 'result')
		assert.equal(step.value.data.ok, true)
		assert.equal(step.value.data.data.maya.longCount, '13.0.0.0.0')
		assert.ok(intents.some((i) => i.type === 'show'))
	})

	it('emits error show intent and failed result on invalid date', async () => {
		const app = new CalendarApp({ date: '2023-02-29', locale: 'en' })
		const gen = app.run()
		const intents = []
		let step = await gen.next()
		while (!step.done) {
			intents.push(step.value)
			step = await gen.next()
		}

		assert.equal(step.value.type, 'result')
		assert.equal(step.value.data.ok, false)
		assert.ok(intents.some((i) => i.type === 'show' && i.level === 'error'))
	})
})
