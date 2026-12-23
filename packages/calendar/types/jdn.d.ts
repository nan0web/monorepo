/**
 * Checks whether a Gregorian year is a leap year.
 * @param {number} year
 * @returns {boolean}
 */
export function isGregorianLeapYear(year: number): boolean;
/**
 * Converts a proleptic Gregorian date to Julian Day Number (JDN).
 * Pure integer arithmetic without Date or Intl.
 * @param {number} year
 * @param {number} month 1..12
 * @param {number} day 1..31
 * @returns {number}
 */
export function gregorianToJdn(year: number, month: number, day: number): number;
/**
 * Converts a Julian Day Number (JDN) to a proleptic Gregorian date.
 * @param {number} jdn
 * @returns {{ year: number, month: number, day: number }}
 */
export function jdnToGregorian(jdn: number): {
    year: number;
    month: number;
    day: number;
};
