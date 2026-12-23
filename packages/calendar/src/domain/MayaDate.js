import { Model } from '@nan0web/types'
import { gregorianToJdn } from '../jdn.js'

const TZOLKIN_DAYS = [
	'Imix',
	'Ik',
	'Akbal',
	'Kan',
	'Chicchan',
	'Cimi',
	'Manik',
	'Lamat',
	'Muluc',
	'Oc',
	'Chuen',
	'Eb',
	'Ben',
	'Ix',
	'Men',
	'Cib',
	'Caban',
	'Etznab',
	'Cauac',
	'Ahau',
]

const HAAB_MONTHS = [
	'Pop',
	'Uo',
	'Zip',
	'Zotz',
	'Zec',
	'Xul',
	'Yaxkin',
	'Mol',
	'Chen',
	'Yax',
	'Zac',
	'Ceh',
	'Mac',
	'Kankin',
	'Muan',
	'Pax',
	'Kayab',
	'Cumku',
	'Wayeb',
]

/**
 * Computes positive Euclidean remainder.
 * @param {number} value
 * @param {number} mod
 * @returns {number}
 */
function positiveMod(value, mod) {
	return ((value % mod) + mod) % mod
}

/**
 * Formats Maya Long Count from days elapsed since GMT epoch.
 * @param {number} days
 * @returns {string}
 */
function formatLongCount(days) {
	const baktun = Math.floor(days / 144000)
	let rem = days - baktun * 144000
	const katun = Math.floor(rem / 7200)
	rem -= katun * 7200
	const tun = Math.floor(rem / 360)
	rem -= tun * 360
	const uinal = Math.floor(rem / 20)
	const kin = rem - uinal * 20
	return `${baktun}.${katun}.${tun}.${uinal}.${kin}`
}

/**
 * Maya Calendar date (Tzolkin 260-day + Haab 365-day + Long Count) using GMT 584283.
 */
export class MayaDate extends Model {
	static EPOCH_JDN = 584283
	static TZOLKIN_DAYS = TZOLKIN_DAYS
	static HAAB_MONTHS = HAAB_MONTHS

	static tzolkinNumber = {
		help: 'Tzolkin trecena number (1-13)',
		default: 4,
	}
	static tzolkinDay = {
		help: 'Tzolkin day sign',
		default: 'Ahau',
	}
	static haabDay = {
		help: 'Haab day number (0-19)',
		default: 8,
	}
	static haabMonth = {
		help: 'Haab month name',
		default: 'Cumku',
	}
	static longCount = {
		help: 'Maya Long Count',
		default: '0.0.0.0.0',
	}

	/**
	 * Converts a Julian Day Number to MayaDate.
	 * @param {number} jdn
	 * @returns {MayaDate}
	 */
	static fromJdn(jdn) {
		const days = jdn - MayaDate.EPOCH_JDN
		const tzolkinNumber = positiveMod(days + 3, 13) + 1
		const tzolkinDay = MayaDate.TZOLKIN_DAYS[positiveMod(days + 19, 20)]
		const haabPos = positiveMod(days + 348, 365)
		const haabMonth = MayaDate.HAAB_MONTHS[Math.floor(haabPos / 20)]
		const haabDay = haabPos % 20
		const longCount = formatLongCount(days)
		return new MayaDate({ tzolkinNumber, tzolkinDay, haabDay, haabMonth, longCount })
	}

	/**
	 * Converts a Gregorian date to MayaDate.
	 * @param {number} year
	 * @param {number} month
	 * @param {number} day
	 * @returns {MayaDate}
	 */
	static fromGregorian(year, month, day) {
		return MayaDate.fromJdn(gregorianToJdn(year, month, day))
	}

	/**
	 * @param {Partial<MayaDate>} [data={}]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {number} Tzolkin trecena number (1-13) */
		this.tzolkinNumber
		/** @type {string} Tzolkin day sign */
		this.tzolkinDay
		/** @type {number} Haab day number (0-19) */
		this.haabDay
		/** @type {string} Haab month name */
		this.haabMonth
		/** @type {string} Maya Long Count */
		this.longCount
	}
}
