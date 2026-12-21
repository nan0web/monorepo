/**
 * ListIndexIntent — Intent to list individual files within workspace indices.
 * Unlike ShowIndexIntent (which shows index metadata per project),
 * this lists the actual indexed file paths inside a specific index.
 */
export class ListIndexIntent extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
    };
    static project: {
        help: string;
        type: string;
        alias: string;
        default: any;
        positional: boolean;
    };
    static scope: {
        help: string;
        type: string;
        alias: string;
        options: string[];
        default: any;
    };
    static json: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * @param {Partial<ListIndexIntent>} [data] Initial state
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
     */
    constructor(data?: Partial<ListIndexIntent>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string|null} Filter by project name */ project: string | null;
    /** @type {string|null} Filter by index scope */ scope: string | null;
    /** @type {boolean} Output results in JSON format */ json: boolean;
    /**
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
import { ModelAsApp } from '@nan0web/ui-cli';
