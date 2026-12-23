/**
 * Checks whether a Gregorian year is a leap year.
 * @param {number} year
 * @returns {boolean}
 */
export function isGregorianLeapYear(year) {
	return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

/**
 * Converts a proleptic Gregorian date to Julian Day Number (JDN).
 * Pure integer arithmetic without Date or Intl.
 * @param {number} year
 * @param {number} month 1..12
 * @param {number} day 1..31
 * @returns {number}
 */
export function gregorianToJdn(year, month, day) {
	const a = Math.floor((14 - month) / 12)
	const y = year + 4800 - a
	const m = month + 12 * a - 3
	return (
		day +
		Math.floor((153 * m + 2) / 5) +
		365 * y +
		Math.floor(y / 4) -
		Math.floor(y / 100) +
		Math.floor(y / 400) -
		32045
	)
}

/**
 * Converts a Julian Day Number (JDN) to a proleptic Gregorian date.
 * @param {number} jdn
 * @returns {{ year: number, month: number, day: number }}
 */
export function jdnToGregorian(jdn) {
	const a = jdn + 32044
	const b = Math.floor((4 * a + 3) / 146097)
	const c = a - Math.floor((146097 * b) / 4)
	const d = Math.floor((4 * c + 3) / 1461)
	const e = c - Math.floor((1461 * d) / 4)
	const m = Math.floor((5 * e + 2) / 153)
	const day = e - Math.floor((153 * m + 2) / 5) + 1
	const month = m + 3 - 12 * Math.floor(m / 10)
	const year = 100 * b + d - 4800 + Math.floor(m / 10)
	return { year, month, day }
}
