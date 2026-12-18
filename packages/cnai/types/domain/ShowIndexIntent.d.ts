/**
 * ShowIndexIntent — Intent to display metadata about indexed workspace packages.
 */
export class ShowIndexIntent extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        icon: string;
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
     * @param {Partial<ShowIndexIntent>} [data] Initial state
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
     */
    constructor(data?: Partial<ShowIndexIntent>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string|null} Filter by project name */ project: string | null;
    /** @type {string|null} Filter by index scope */ scope: string | null;
    /** @type {boolean} Output results in JSON format */ json: boolean;
    /**
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
import { ModelAsApp } from '@nan0web/ui-cli';
