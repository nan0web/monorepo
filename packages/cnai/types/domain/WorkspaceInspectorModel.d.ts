export class WorkspaceInspectorModel extends Model {
    static name: {
        help: string;
        default: string;
        type: string;
    };
    static type: {
        help: string;
        default: string;
        type: string;
    };
    static command: {
        help: string;
        default: string;
        type: string;
    };
    /**
     * @param {Partial<WorkspaceInspectorModel>} [data] Initial state
     * @param {import('@nan0web/types').ModelOptions} [options] Model options
     */
    constructor(data?: Partial<WorkspaceInspectorModel>, options?: import("@nan0web/types").ModelOptions);
    /** @type {string} Inspector name */ name: string;
    /** @type {string} Inspector type */ type: string;
    /** @type {string} Command to run this inspector */ command: string;
}
import { Model } from '@nan0web/types';
