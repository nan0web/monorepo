/**
 * CleanBrainCommand — ModelAsApp for analyzing and cleaning aged Antigravity IDE brain session logs.
 */
export class CleanBrainCommand extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        scanning: string;
        cleaned: string;
        remaining: string;
        dryRunNotice: string;
        errorNoDb: string;
    };
    static days: {
        type: string;
        default: number;
        help: string;
    };
    static dryRun: {
        type: string;
        default: boolean;
        help: string;
    };
    static targetDir: {
        type: string;
        help: string;
    };
    /**
     * Format byte count into human-readable string.
     * @param {number} bytes
     * @returns {string}
     */
    static formatBytes(bytes: number): string;
    /**
     * @param {Partial<CleanBrainCommand>} [data]
     * @param {import('@nan0web/types').ModelOptions} [options]
     */
    constructor(data?: Partial<CleanBrainCommand>, options?: import("@nan0web/types").ModelOptions);
    /** @type {number} */ days: number;
    /** @type {boolean} */ dryRun: boolean;
    /** @type {string|undefined} */ targetDir: string | undefined;
    /**
     * Run the brain cleanup logic.
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
     */
    run(): AsyncGenerator<import("@nan0web/ui").Intent, any, any>;
}
import { ModelAsApp } from '@nan0web/ui';
