/**
 * GetSourceIntent — OLMUI Intent for retrieving specific files from the workspace or remote registry.
 */
export class GetSourceIntent extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        icon: string;
    };
    static path: {
        help: string;
        type: string;
        required: boolean;
        positional: boolean;
    };
    static version: {
        help: string;
        type: string;
        alias: string;
        default: string;
    };
    /**
     * @param {Partial<GetSourceIntent>} [data] Initial state
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
     */
    constructor(data?: Partial<GetSourceIntent>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Package or file path */ path: string;
    /** @type {string} Version to retrieve */ version: string;
    /**
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
import { ModelAsApp } from '@nan0web/ui-cli';
