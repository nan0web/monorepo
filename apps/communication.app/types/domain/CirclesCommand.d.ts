/**
 * Subcommand: Manage data-driven we/ circles in $db config.
 */
export class CirclesCommand extends ModelAsApp {
    static alias: string;
    static UI: {
        listed: string;
        added: string;
        removed: string;
        updated: string;
    };
    static action: {
        help: string;
        options: string[];
        positional: boolean;
        default: string;
    };
    static circle: {
        help: string;
        default: string;
    };
    static circles: {
        help: string;
        default: string;
    };
    /**
     * @param {Partial<CirclesCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<CirclesCommand>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Action to execute */ action: string;
    /** @type {string} Circle name */ circle: string;
    /** @type {string} Comma-separated circles */ circles: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
import { ModelAsApp } from '@nan0web/ui';
