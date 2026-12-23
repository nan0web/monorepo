/**
 * 13-month solar calendar date (13 x 28 days + 1 or 2 Days Out of Time).
 * Year begins on Gregorian March 21 (vernal equinox anchor).
 */
export class Calendar13 extends Model {
    static UI: {
        dayOutOfTime: string;
        month: string;
        month1: string;
        month2: string;
        month3: string;
        month4: string;
        month5: string;
        month6: string;
        month7: string;
        month8: string;
        month9: string;
        month10: string;
        month11: string;
        month12: string;
        month13: string;
    };
    static year: {
        help: string;
        default: number;
    };
    static month: {
        help: string;
        default: number;
    };
    static day: {
        help: string;
        default: number;
    };
    static isDayOutOfTime: {
        help: string;
        default: boolean;
    };
    static leapDayIndex: {
        help: string;
        default: number;
    };
    /**
     * Checks whether Calendar13 year has 2 Days Out of Time (366 days).
     * @param {number} year
     * @returns {boolean}
     */
    static isLeapYear(year: number): boolean;
    /**
     * Converts a Julian Day Number to Calendar13.
     * @param {number} jdn
     * @returns {Calendar13}
     */
    static fromJdn(jdn: number): Calendar13;
    /**
     * Converts a Gregorian date to Calendar13.
     * @param {number} year
     * @param {number} month
     * @param {number} day
     * @returns {Calendar13}
     */
    static fromGregorian(year: number, month: number, day: number): Calendar13;
    /**
     * @param {Partial<Calendar13>} [data={}]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
     */
    constructor(data?: Partial<Calendar13>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {number} Calendar13 solar year */
    year: number;
    /** @type {number} Month number (1-13, or 0) */
    month: number;
    /** @type {number} Day of month (1-28, or 0) */
    day: number;
    /** @type {boolean} Day Out of Time flag */
    isDayOutOfTime: boolean;
    /** @type {number} Day Out of Time index (0, 1, or 2) */
    leapDayIndex: number;
    /**
     * Converts this Calendar13 date to Julian Day Number.
     * @returns {number}
     */
    toJdn(): number;
    /**
     * Converts this Calendar13 date to Gregorian { year, month, day }.
     * @returns {{ year: number, month: number, day: number }}
     */
    toGregorian(): {
        year: number;
        month: number;
        day: number;
    };
    /**
     * Converts this Calendar13 date to MayaDate.
     * @returns {MayaDate}
     */
    toMaya(): MayaDate;
    /**
     * Formats this date using an injected @nan0web/i18n translation function.
     * @param {import('@nan0web/types').TFunction} [t=(k) => k]
     * @returns {string}
     */
    format(t?: import("@nan0web/types").TFunction): string;
}
import { Model } from '@nan0web/types';
import { MayaDate } from './MayaDate.js';
