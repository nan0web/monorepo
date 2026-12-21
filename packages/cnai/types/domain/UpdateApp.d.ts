/**
 * UpdateApp — fetches latest workflows from remote repository and updates synced skills.
 */
export class UpdateApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        description: string;
    };
    static lang: {
        type: string;
        help: string;
        alias: string;
        default: string;
    };
    static global: {
        type: string;
        help: string;
        alias: string;
        default: boolean;
    };
    static storeLegacy: {
        type: string;
        help: string;
        default: boolean;
    };
    /**
     * @param {Partial<UpdateApp>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<UpdateApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Target locale */ lang: string;
    /** @type {boolean} Global mode */ global: boolean;
    /** @type {boolean} Keep legacy skills */ storeLegacy: boolean;
    /** @type {typeof fetch | undefined} Injected fetch implementation */ $fetch: typeof fetch | undefined;
    /** @type {Record<string, string | undefined> | undefined} Injected environment variables */ $env: Record<string, string | undefined> | undefined;
    /**
     * Runs remote workflow update via InstallApp.
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
     */
    run(): AsyncGenerator<import("@nan0web/ui").Intent, import("@nan0web/ui").ResultIntent, any>;
}
import { ModelAsApp } from '@nan0web/ui';
