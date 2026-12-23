import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { CalendarApp, Calendar13, GregorianDate, MayaDate } from '../../../../src/index.js'

describe('Release v1.0.0 — @nan0web/calendar contract', () => {
	it('exports core models and converts 2012-12-21 to Maya Long Count 13.0.0.0.0', () => {
		const greg = GregorianDate.parse('2012-12-21')
		const maya = greg.toMaya()
		assert.ok(maya instanceof MayaDate)
		assert.equal(maya.longCount, '13.0.0.0.0')
	})

	it('formats 13-month calendar date with Protalen via injected translation function', () => {
		const cal = Calendar13.fromGregorian(2025, 3, 1)
		assert.equal(cal.month, 13)
		const formatted = cal.format((k) => (k === 'Protalen' ? 'Проталень' : k))
		assert.match(formatted, /Проталень/)
	})

	it('runs CalendarApp with In-Memory DB and yields info show intent + ok result', async () => {
		const db = new DB()
		await db.set('data/uk/_/t', {
			'Calendar Converter': 'Конвертер календарів',
			Protalen: 'Проталень',
		})

		const app = new CalendarApp({ date: '2024-03-21', locale: 'uk' }, { db })
		const gen = app.run()
		const intents = []
		let step = await gen.next()
		while (!step.done) {
			intents.push(step.value)
			step = await gen.next()
		}

		assert.equal(step.value.type, 'result')
		assert.equal(step.value.data.ok, true)
		assert.ok(intents.some((i) => i.type === 'show' && i.level === 'info'))
	})
})
