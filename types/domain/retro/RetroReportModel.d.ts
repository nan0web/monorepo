/**
 * Structured retrospective report model (supports Markdown & JSON serialization).
 */
export class RetroReportModel extends Model {
    static hours: {
        type: string;
        default: number;
        help: string;
    };
    static days: {
        type: string;
        help: string;
    };
    static dayStartHour: {
        type: string;
        default: number;
        help: string;
    };
    static timeline: {
        type: string;
        default: never[];
        help: string;
    };
    static commits: {
        type: string;
        default: never[];
        help: string;
    };
    static dirtyRepos: {
        type: string;
        default: never[];
        help: string;
    };
    static modifiedFiles: {
        type: string;
        default: never[];
        help: string;
    };
    static npmReleases: {
        type: string;
        default: never[];
        help: string;
    };
    static efficiency: {
        type: string;
        default: never[];
        help: string;
    };
    /**
     * @param {Partial<RetroReportModel>} [data]
     * @param {import('@nan0web/types').ModelOptions} [options]
     */
    constructor(data?: Partial<RetroReportModel>, options?: import("@nan0web/types").ModelOptions);
    /** @type {number} */ hours: number;
    /** @type {number|undefined} */ days: number | undefined;
    /** @type {number} */ dayStartHour: number;
    /** @type {Array<object>} */ timeline: Array<object>;
    /** @type {Array<object>} */ commits: Array<object>;
    /** @type {Array<object>} */ dirtyRepos: Array<object>;
    /** @type {Array<object>} */ modifiedFiles: Array<object>;
    /** @type {Array<object>} */ npmReleases: Array<object>;
    /** @type {Array<object>} */ efficiency: Array<object>;
}
import { Model } from '@nan0web/types';
