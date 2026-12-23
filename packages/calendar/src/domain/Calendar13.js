import { Model } from '@nan0web/types'
import { gregorianToJdn, isGregorianLeapYear, jdnToGregorian } from '../jdn.js'
import { MayaDate } from './MayaDate.js'

/**
 * 13-month solar calendar date (13 x 28 days + 1 or 2 Days Out of Time).
 * Year begins on Gregorian March 21 (vernal equinox anchor).
 */
export class Calendar13 extends Model {
	static UI = {
		dayOutOfTime: 'Day Out of Time',
		month: 'Month',
		month1: 'March',
		month2: 'April',
		month3: 'May',
		month4: 'June',
		month5: 'July',
		month6: 'August',
		month7: 'September',
		month8: 'October',
		month9: 'November',
		month10: 'December',
		month11: 'January',
		month12: 'February',
		month13: 'Protalen',
	}

	static year = {
		help: 'Calendar13 solar year',
		default: 2024,
	}
	static month = {
		help: 'Month number (1-13, or 0)',
		default: 1,
	}
	static day = {
		help: 'Day of month (1-28, or 0)',
		default: 1,
	}
	static isDayOutOfTime = {
		help: 'Day Out of Time flag',
		default: false,
	}
	static leapDayIndex = {
		help: 'Day Out of Time index (0, 1, or 2)',
		default: 0,
	}

	/**
	 * Checks whether Calendar13 year has 2 Days Out of Time (366 days).
	 * @param {number} year
	 * @returns {boolean}
	 */
	static isLeapYear(year) {
		return isGregorianLeapYear(year + 1)
	}

	/**
	 * Converts a Julian Day Number to Calendar13.
	 * @param {number} jdn
	 * @returns {Calendar13}
	 */
	static fromJdn(jdn) {
		const g = jdnToGregorian(jdn)
		const yearStart = gregorianToJdn(g.year, 3, 21)
		const year = jdn >= yearStart ? g.year : g.year - 1
		const offset = jdn - gregorianToJdn(year, 3, 21)
		if (offset >= 364) {
			return new Calendar13({
				year,
				month: 0,
				day: 0,
				isDayOutOfTime: true,
				leapDayIndex: offset - 363,
			})
		}
		return new Calendar13({
			year,
			month: Math.floor(offset / 28) + 1,
			day: (offset % 28) + 1,
			isDayOutOfTime: false,
			leapDayIndex: 0,
		})
	}

	/**
	 * Converts a Gregorian date to Calendar13.
	 * @param {number} year
	 * @param {number} month
	 * @param {number} day
	 * @returns {Calendar13}
	 */
	static fromGregorian(year, month, day) {
		return Calendar13.fromJdn(gregorianToJdn(year, month, day))
	}

	/**
	 * @param {Partial<Calendar13>} [data={}]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {number} Calendar13 solar year */
		this.year
		/** @type {number} Month number (1-13, or 0) */
		this.month
		/** @type {number} Day of month (1-28, or 0) */
		this.day
		/** @type {boolean} Day Out of Time flag */
		this.isDayOutOfTime
		/** @type {number} Day Out of Time index (0, 1, or 2) */
		this.leapDayIndex
	}

	/**
	 * Converts this Calendar13 date to Julian Day Number.
	 * @returns {number}
	 */
	toJdn() {
		const start = gregorianToJdn(this.year, 3, 21)
		if (this.isDayOutOfTime) {
			return start + 364 + Math.max(0, this.leapDayIndex - 1)
		}
		return start + (this.month - 1) * 28 + (this.day - 1)
	}

	/**
	 * Converts this Calendar13 date to Gregorian { year, month, day }.
	 * @returns {{ year: number, month: number, day: number }}
	 */
	toGregorian() {
		return jdnToGregorian(this.toJdn())
	}

	/**
	 * Converts this Calendar13 date to MayaDate.
	 * @returns {MayaDate}
	 */
	toMaya() {
		return MayaDate.fromJdn(this.toJdn())
	}

	/**
	 * Formats this date using an injected @nan0web/i18n translation function.
	 * @param {import('@nan0web/types').TFunction} [t=(k) => k]
	 * @returns {string}
	 */
	format(t = (k) => k) {
		if (this.isDayOutOfTime) {
			return `${this.year} ${t(Calendar13.UI.dayOutOfTime)} ${this.leapDayIndex}`
		}
		const monthKey = Calendar13.UI[`month${this.month}`] || Calendar13.UI.month
		return `${this.year} ${t(monthKey)}, ${this.day}`
	}
}
