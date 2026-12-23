/**
 * DailyRetroApp — ModelAsApp for daily retrospective analytics across git repos & 7iOS domains.
 */
export class DailyRetroApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        discovering: string;
        scanningRepo: string;
        scanningFiles: string;
        scanningNpm: string;
        saved: string;
    };
    static hours: {
        type: string;
        default: number;
        help: string;
    };
    static days: {
        type: string;
        help: string;
    };
    static dayStartHour: {
        type: string;
        default: number;
        help: string;
    };
    static roots: {
        type: string;
        default: string[];
        help: string;
    };
    static excludes: {
        type: string;
        default: never[];
        help: string;
    };
    static sevenIos: {
        type: string;
        default: boolean;
        help: string;
    };
    static npm: {
        type: string;
        default: boolean;
        help: string;
    };
    static save: {
        type: string;
        help: string;
    };
    static json: {
        type: string;
        default: boolean;
        help: string;
    };
    static help: {
        type: string;
        default: boolean;
        alias: string;
        help: string;
    };
    /**
     * @param {Partial<DailyRetroApp>} [data]
     * @param {import('@nan0web/types').ModelOptions & { scanner?: RetroScannerPort }} [options]
     */
    constructor(data?: Partial<DailyRetroApp>, options?: import("@nan0web/types").ModelOptions & {
        scanner?: RetroScannerPort;
    });
    /** @type {number} */ hours: number;
    /** @type {number|undefined} */ days: number | undefined;
    /** @type {number} */ dayStartHour: number;
    /** @type {string[]} */ roots: string[];
    /** @type {string[]} */ excludes: string[];
    /** @type {boolean} */ sevenIos: boolean;
    /** @type {boolean} */ npm: boolean;
    /** @type {string|undefined} */ save: string | undefined;
    /** @type {boolean} */ json: boolean;
    /** @type {RetroScannerPort} */ $scanner: RetroScannerPort;
    /**
     * Resolves time window (`sinceDate` and list of `allDays`).
     * @returns {{ sinceDate: Date, allDays: string[] }}
     */
    _resolveWindow(): {
        sinceDate: Date;
        allDays: string[];
    };
    /**
     * Computes daily efficiency ($E_{day}\%$ + conversion) for timeline days.
     * @param {Array<object>} timeline
     * @param {Array<object>} dirtyRepos
     * @returns {Array<object>}
     */
    _computeEfficiency(timeline: Array<object>, dirtyRepos: Array<object>): Array<object>;
    /**
     * Executes the retrospective scan yielding progress and result intents.
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
     */
    run(): AsyncGenerator<import("@nan0web/ui").Intent, any, any>;
}
import { ModelAsApp } from '@nan0web/ui';
import { RetroScannerPort } from '../../ports/RetroScannerPort.js';
