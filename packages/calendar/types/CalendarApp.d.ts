/**
 * OLMUI ModelAsApp for converting dates between Gregorian, 13-Month Calendar, and Maya.
 */
export class CalendarApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        errorInvalidDate: string;
    };
    static date: {
        help: string;
        default: string;
        positional: boolean;
        validate: (v: any) => string | true;
    };
    static locale: {
        help: string;
        /** @type {('uk' | 'en')[]} */
        options: ("uk" | "en")[];
        /** @type {'uk' | 'en'} */
        default: "uk" | "en";
    };
    /**
     * @param {Partial<CalendarApp>} [data={}]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options={}]
     */
    constructor(data?: Partial<CalendarApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Gregorian date in YYYY-MM-DD */
    date: string;
    /** @type {'uk' | 'en'} Output locale */
    locale: "uk" | "en";
    /**
     * Resolves translation function via I18nDb when $db is injected.
     * @param {Record<string, any>} [options={}]
     * @returns {Promise<import('@nan0web/types').TFunction>}
     */
    _resolveT(options?: Record<string, any>): Promise<import("@nan0web/types").TFunction>;
    /**
     * Runs date conversion and yields OLMUI intents.
     * @param {Record<string, any>} [options={}]
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
     */
    run(options?: Record<string, any>): AsyncGenerator<import("@nan0web/ui").Intent, import("@nan0web/ui").ResultIntent, any>;
}
import { ModelAsApp } from '@nan0web/ui';
