import { Model } from '@nan0web/types'
import { gregorianToJdn, isGregorianLeapYear, jdnToGregorian } from '../jdn.js'
import { Calendar13 } from './Calendar13.js'
import { MayaDate } from './MayaDate.js'

const ISO_DATE_RE = /^(-?\d{4,})-(\d{2})-(\d{2})$/

/**
 * Pure Gregorian date model with O(1) conversion to Calendar13 and MayaDate.
 */
export class GregorianDate extends Model {
	static year = {
		help: 'Gregorian year',
		default: 2024,
	}
	static month = {
		help: 'Gregorian month (1-12)',
		default: 1,
	}
	static day = {
		help: 'Gregorian day (1-31)',
		default: 1,
	}

	/**
	 * Checks whether a Gregorian year is a leap year.
	 * @param {number} year
	 * @returns {boolean}
	 */
	static isLeapYear(year) {
		return isGregorianLeapYear(year)
	}

	/**
	 * Parses an ISO YYYY-MM-DD string into GregorianDate.
	 * @param {string} iso
	 * @returns {GregorianDate}
	 */
	static parse(iso) {
		const match = typeof iso === 'string' ? iso.trim().match(ISO_DATE_RE) : null
		if (!match) {
			throw new RangeError(`Invalid ISO date format: ${iso}`)
		}
		const year = Number(match[1])
		const month = Number(match[2])
		const day = Number(match[3])
		const check = jdnToGregorian(gregorianToJdn(year, month, day))
		if (check.year !== year || check.month !== month || check.day !== day) {
			throw new RangeError(`Invalid Gregorian calendar date: ${iso}`)
		}
		return new GregorianDate({ year, month, day })
	}

	/**
	 * Creates a GregorianDate from Julian Day Number.
	 * @param {number} jdn
	 * @returns {GregorianDate}
	 */
	static fromJdn(jdn) {
		return new GregorianDate(jdnToGregorian(jdn))
	}

	/**
	 * @param {Partial<GregorianDate>} [data={}]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {number} Gregorian year */
		this.year
		/** @type {number} Gregorian month (1-12) */
		this.month
		/** @type {number} Gregorian day (1-31) */
		this.day
	}

	/**
	 * Converts this Gregorian date to Julian Day Number.
	 * @returns {number}
	 */
	toJdn() {
		return gregorianToJdn(this.year, this.month, this.day)
	}

	/**
	 * Converts this Gregorian date to Calendar13.
	 * @returns {Calendar13}
	 */
	toCalendar13() {
		return Calendar13.fromJdn(this.toJdn())
	}

	/**
	 * Converts this Gregorian date to MayaDate.
	 * @returns {MayaDate}
	 */
	toMaya() {
		return MayaDate.fromJdn(this.toJdn())
	}
}
