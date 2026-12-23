import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { isGregorianLeapYear, gregorianToJdn, jdnToGregorian } from './jdn.js'

describe('jdn', () => {
	it('correctly detects Gregorian leap years', () => {
		assert.equal(isGregorianLeapYear(2000), true)
		assert.equal(isGregorianLeapYear(1900), false)
		assert.equal(isGregorianLeapYear(2024), true)
		assert.equal(isGregorianLeapYear(2023), false)
		assert.equal(isGregorianLeapYear(2100), false)
	})

	it('converts known Gregorian dates to JDN accurately', () => {
		assert.equal(gregorianToJdn(2000, 1, 1), 2451545)
		assert.equal(gregorianToJdn(1970, 1, 1), 2440588)
		assert.equal(gregorianToJdn(2012, 12, 21), 2456283)
		assert.equal(gregorianToJdn(-3113, 8, 11), 584283)
	})

	it('round-trips Gregorian <-> JDN across leap and regular dates', () => {
		const dates = [
			{ year: 1900, month: 2, day: 28 },
			{ year: 1900, month: 3, day: 1 },
			{ year: 2000, month: 2, day: 29 },
			{ year: 2024, month: 2, day: 29 },
			{ year: 2024, month: 3, day: 20 },
			{ year: 2024, month: 3, day: 21 },
			{ year: 2026, month: 12, day: 24 },
		]

		for (const d of dates) {
			const jdn = gregorianToJdn(d.year, d.month, d.day)
			assert.deepEqual(jdnToGregorian(jdn), d)
		}
	})
})
