import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { Calendar13 } from './Calendar13.js'
import { GregorianDate } from './GregorianDate.js'
import { MayaDate } from './MayaDate.js'

describe('Calendar13', () => {
	it('starts year on March 21 and counts 13x28 days', () => {
		const newYear = Calendar13.fromGregorian(2024, 3, 21)
		assert.equal(newYear.year, 2024)
		assert.equal(newYear.month, 1)
		assert.equal(newYear.day, 1)
		assert.equal(newYear.isDayOutOfTime, false)
		assert.equal(newYear.leapDayIndex, 0)

		const month2Day1 = Calendar13.fromGregorian(2024, 4, 18)
		assert.equal(month2Day1.month, 2)
		assert.equal(month2Day1.day, 1)
	})

	it('handles 1 Day Out of Time in regular years', () => {
		assert.equal(Calendar13.isLeapYear(2024), false)
		const dot = Calendar13.fromGregorian(2025, 3, 20)
		assert.equal(dot.year, 2024)
		assert.equal(dot.month, 0)
		assert.equal(dot.day, 0)
		assert.equal(dot.isDayOutOfTime, true)
		assert.equal(dot.leapDayIndex, 1)
		assert.deepEqual(dot.toGregorian(), { year: 2025, month: 3, day: 20 })
	})

	it('handles 2 Days Out of Time in leap years (containing Feb 29)', () => {
		assert.equal(Calendar13.isLeapYear(2023), true)
		const dot1 = Calendar13.fromGregorian(2024, 3, 19)
		assert.equal(dot1.year, 2023)
		assert.equal(dot1.isDayOutOfTime, true)
		assert.equal(dot1.leapDayIndex, 1)
		assert.deepEqual(dot1.toGregorian(), { year: 2024, month: 3, day: 19 })

		const dot2 = Calendar13.fromGregorian(2024, 3, 20)
		assert.equal(dot2.year, 2023)
		assert.equal(dot2.isDayOutOfTime, true)
		assert.equal(dot2.leapDayIndex, 2)
		assert.deepEqual(dot2.toGregorian(), { year: 2024, month: 3, day: 20 })
	})

	it('converts to Maya and formats using static UI keys via injected t()', () => {
		const c = Calendar13.fromGregorian(2012, 12, 21)
		assert.equal(c.toMaya().longCount, '13.0.0.0.0')

		assert.equal(Calendar13.UI.month1, 'March')
		assert.equal(Calendar13.UI.month12, 'February')
		assert.equal(Calendar13.UI.month13, 'Protalen')

		const monthKey = Calendar13.UI[`month${c.month}`]
		assert.equal(monthKey, 'December')
		const formatted = c.format((k) => (k === monthKey ? 'Грудень' : k))
		assert.equal(formatted, `${c.year} Грудень, ${c.day}`)

		const m13 = Calendar13.fromGregorian(2025, 2, 20)
		assert.equal(m13.month, 13)
		assert.equal(
			m13.format((k) => (k === Calendar13.UI.month13 ? 'Проталень' : k)),
			'2024 Проталень, 1',
		)

		const dot = Calendar13.fromGregorian(2025, 3, 20)
		assert.equal(
			dot.format((k) => (k === Calendar13.UI.dayOutOfTime ? 'День Поза Часом' : k)),
			'2024 День Поза Часом 1',
		)
	})
})

describe('GregorianDate', () => {
	it('parses valid ISO strings and rejects invalid ones', () => {
		const d = GregorianDate.parse('2024-02-29')
		assert.equal(d.year, 2024)
		assert.equal(d.month, 2)
		assert.equal(d.day, 29)
		assert.equal(GregorianDate.isLeapYear(2024), true)
		assert.throws(() => GregorianDate.parse('2023-02-29'))
		assert.throws(() => GregorianDate.parse('not-a-date'))
	})

	it('converts cleanly to Calendar13 and MayaDate', () => {
		const g = GregorianDate.parse('2012-12-21')
		assert.equal(g.toMaya().longCount, '13.0.0.0.0')
		assert.deepEqual(g.toCalendar13().toGregorian(), { year: 2012, month: 12, day: 21 })
		assert.deepEqual(GregorianDate.fromJdn(g.toJdn()).toCalendar13().toGregorian(), {
			year: 2012,
			month: 12,
			day: 21,
		})
	})
})

describe('MayaDate', () => {
	it('matches GMT 584283 epoch (0.0.0.0.0 = 4 Ahau 8 Cumku)', () => {
		assert.equal(MayaDate.EPOCH_JDN, 584283)
		assert.equal(MayaDate.TZOLKIN_DAYS.length, 20)
		assert.equal(MayaDate.HAAB_MONTHS.length, 19)

		const epoch = MayaDate.fromJdn(584283)
		assert.equal(epoch.longCount, '0.0.0.0.0')
		assert.equal(epoch.tzolkinNumber, 4)
		assert.equal(epoch.tzolkinDay, 'Ahau')
		assert.equal(epoch.haabDay, 8)
		assert.equal(epoch.haabMonth, 'Cumku')
	})

	it('converts 2012-12-21 to 13.0.0.0.0 4 Ahau 3 Kankin', () => {
		const m = MayaDate.fromGregorian(2012, 12, 21)
		assert.equal(m.longCount, '13.0.0.0.0')
		assert.equal(m.tzolkinNumber, 4)
		assert.equal(m.tzolkinDay, 'Ahau')
		assert.equal(m.haabDay, 3)
		assert.equal(m.haabMonth, 'Kankin')
	})
})
