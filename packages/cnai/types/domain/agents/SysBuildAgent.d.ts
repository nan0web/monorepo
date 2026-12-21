/**
 * SysBuildAgent — executes system build commands and streams progress.
 */
export class SysBuildAgent extends Model {
    static alias: string;
    static dir: {
        type: string;
        help: string;
        default: string;
        positional: boolean;
    };
    static UI: {
        starting: string;
    };
    /**
     * @param {Partial<SysBuildAgent>} [data={}] Initial state
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}] Model options
     */
    constructor(data?: Partial<SysBuildAgent>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Directory to build */ dir: string;
    /**
     * Wrapper for child_process.spawn to allow easier mocking in tests.
     * @param {string} command
     * @param {string[]} args
     * @param {Record<string, any>} options
     * @returns {any}
     */
    spawn(command: string, args: string[], options: Record<string, any>): any;
    /**
     * Runs the build process and yields progress intents.
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
     */
    run(): AsyncGenerator<import("@nan0web/ui").Intent, import("@nan0web/ui").ResultIntent, any>;
}
import { Model } from '@nan0web/types';
