export class BatchTaskModel extends Model {
    static id: {
        help: string;
        default: string;
        type: string;
    };
    static task: {
        help: string;
        default: string;
        type: string;
    };
    static context: {
        help: string;
        default: {};
        type: string;
    };
    /**
     * @param {Partial<BatchTaskModel>} [data] Initial state
     * @param {import('@nan0web/types').ModelOptions} [options] Model options
     */
    constructor(data?: Partial<BatchTaskModel>, options?: import("@nan0web/types").ModelOptions);
    /** @type {string} Task identifier */ id: string;
    /** @type {string} Task command or type */ task: string;
    /** @type {object} Context parameters for the task */ context: object;
}
import { Model } from '@nan0web/types';
