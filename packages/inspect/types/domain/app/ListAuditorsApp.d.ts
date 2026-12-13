/**
 * ListAuditorsApp — Lists registered auditors and their descriptions/scopes.
 */
export class ListAuditorsApp extends ModelAsApp {
    static alias: string;
    static detail: {
        type: string;
        help: string;
        default: boolean;
    };
    static target: {
        type: string;
        help: string;
        default: string;
    };
    static UI: {
        title: string;
        description: string;
        header_alias: string;
        header_name: string;
        header_description: string;
    };
    /**
     * @param {Partial<ListAuditorsApp>} [data={}]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options={}]
     */
    constructor(data?: Partial<ListAuditorsApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Target directory */ dir: string;
    /** @type {boolean} Show detailed auditor info */ detail: boolean;
    /** @type {string} Specific auditor alias or name */ target: string;
    /**
     * Collects all available auditors resolved for the target platform.
     * @returns {Promise<Array<{ alias: string, name: string, title: string, description: string, options: string[] }>>}
     */
    _collectAuditors(): Promise<Array<{
        alias: string;
        name: string;
        title: string;
        description: string;
        options: string[];
    }>>;
    /**
     * Run the listing subcommand.
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
     */
    run(): AsyncGenerator<import("@nan0web/ui").Intent, import("@nan0web/ui").ResultIntent, any>;
}
import { ModelAsApp } from '@nan0web/ui';
