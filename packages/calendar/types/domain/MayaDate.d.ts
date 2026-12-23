/**
 * Maya Calendar date (Tzolkin 260-day + Haab 365-day + Long Count) using GMT 584283.
 */
export class MayaDate extends Model {
    static EPOCH_JDN: number;
    static TZOLKIN_DAYS: string[];
    static HAAB_MONTHS: string[];
    static tzolkinNumber: {
        help: string;
        default: number;
    };
    static tzolkinDay: {
        help: string;
        default: string;
    };
    static haabDay: {
        help: string;
        default: number;
    };
    static haabMonth: {
        help: string;
        default: string;
    };
    static longCount: {
        help: string;
        default: string;
    };
    /**
     * Converts a Julian Day Number to MayaDate.
     * @param {number} jdn
     * @returns {MayaDate}
     */
    static fromJdn(jdn: number): MayaDate;
    /**
     * Converts a Gregorian date to MayaDate.
     * @param {number} year
     * @param {number} month
     * @param {number} day
     * @returns {MayaDate}
     */
    static fromGregorian(year: number, month: number, day: number): MayaDate;
    /**
     * @param {Partial<MayaDate>} [data={}]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
     */
    constructor(data?: Partial<MayaDate>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {number} Tzolkin trecena number (1-13) */
    tzolkinNumber: number;
    /** @type {string} Tzolkin day sign */
    tzolkinDay: string;
    /** @type {number} Haab day number (0-19) */
    haabDay: number;
    /** @type {string} Haab month name */
    haabMonth: string;
    /** @type {string} Maya Long Count */
    longCount: string;
}
import { Model } from '@nan0web/types';
