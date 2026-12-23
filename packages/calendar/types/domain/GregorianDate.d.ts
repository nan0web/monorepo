/**
 * Pure Gregorian date model with O(1) conversion to Calendar13 and MayaDate.
 */
export class GregorianDate extends Model {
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
    /**
     * Checks whether a Gregorian year is a leap year.
     * @param {number} year
     * @returns {boolean}
     */
    static isLeapYear(year: number): boolean;
    /**
     * Parses an ISO YYYY-MM-DD string into GregorianDate.
     * @param {string} iso
     * @returns {GregorianDate}
     */
    static parse(iso: string): GregorianDate;
    /**
     * Creates a GregorianDate from Julian Day Number.
     * @param {number} jdn
     * @returns {GregorianDate}
     */
    static fromJdn(jdn: number): GregorianDate;
    /**
     * @param {Partial<GregorianDate>} [data={}]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
     */
    constructor(data?: Partial<GregorianDate>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {number} Gregorian year */
    year: number;
    /** @type {number} Gregorian month (1-12) */
    month: number;
    /** @type {number} Gregorian day (1-31) */
    day: number;
    /**
     * Converts this Gregorian date to Julian Day Number.
     * @returns {number}
     */
    toJdn(): number;
    /**
     * Converts this Gregorian date to Calendar13.
     * @returns {Calendar13}
     */
    toCalendar13(): Calendar13;
    /**
     * Converts this Gregorian date to MayaDate.
     * @returns {MayaDate}
     */
    toMaya(): MayaDate;
}
import { Model } from '@nan0web/types';
import { Calendar13 } from './Calendar13.js';
import { MayaDate } from './MayaDate.js';
