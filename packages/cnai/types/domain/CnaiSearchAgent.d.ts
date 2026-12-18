/**
 * CnaiSearchAgent — searches Golden Standards and workflows in NaN0Web Store.
 */
export class CnaiSearchAgent extends Model {
    static alias: string;
    static query: {
        help: string;
        type: string;
    };
    static UI: {
        searching: string;
        pending: string;
        completed: string;
    };
    /**
     * @param {Partial<CnaiSearchAgent>} [data] Initial state
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Options
     */
    constructor(data?: Partial<CnaiSearchAgent>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Query for searching Golden Standards or Workflows */ query: string;
    /**
     * Runs the search task.
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
import { Model } from '@nan0web/types';
