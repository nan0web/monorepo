/**
 * Fractal contact book for 7iOS we/ circles and Triad project governance.
 */
export class FractalContactBookModel extends ModelAsApp {
    static CIRCLES_URI: string;
    static UI: {
        errorNoDb: string;
        errorInvalidCircle: string;
        errorEmptyCircles: string;
        errorCircleNotFound: string;
        errorInvalidSoulId: string;
        errorTriadRule: string;
    };
    static circles: {
        help: string;
        default: string[];
    };
    /**
     * @param {Partial<FractalContactBookModel>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
     */
    constructor(data?: Partial<FractalContactBookModel>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string[]} Allowed we/ circles */ circles: string[];
    /**
     * Resolves active we/ circles from $db config (we/circles or index) or model options.
     * @returns {Promise<string[]>}
     */
    resolveCircles(): Promise<string[]>;
    /**
     * Persists the configured list of we/ circles into $db.
     * @param {string[] | string} circles
     * @returns {Promise<string[]>}
     */
    setCircles(circles: string[] | string): Promise<string[]>;
    /**
     * Adds a new circle to the data-driven we/ configuration in $db.
     * @param {string} circle
     * @returns {Promise<{ circle: string, circles: string[] }>}
     */
    addCircle(circle: string): Promise<{
        circle: string;
        circles: string[];
    }>;
    /**
     * Removes an existing circle from the data-driven we/ configuration in $db.
     * @param {string} circle
     * @returns {Promise<{ circle: string, circles: string[] }>}
     */
    removeCircle(circle: string): Promise<{
        circle: string;
        circles: string[];
    }>;
    /**
     * Registers a contact in one of configured we/ circles.
     * @param {{ soulId: string, circle: string, name: string, devices?: string[], dryRun?: boolean }} input
     * @returns {Promise<{ soulId: string, circle: string, name: string, devices: string[] }>}
     */
    addContact(input: {
        soulId: string;
        circle: string;
        name: string;
        devices?: string[];
        dryRun?: boolean;
    }): Promise<{
        soulId: string;
        circle: string;
        name: string;
        devices: string[];
    }>;
    /**
     * Creates a shared partner project enforcing the Triad Rule (N >= 3).
     * @param {{ projectId: string, title: string, coreMembers: string[] }} input
     * @returns {Promise<{ projectId: string, title: string, coreMembers: string[] }>}
     */
    createPartnerProject(input: {
        projectId: string;
        title: string;
        coreMembers: string[];
    }): Promise<{
        projectId: string;
        title: string;
        coreMembers: string[];
    }>;
    /**
     * Bootstraps Day 1 Onboarding tree by copying template files from tourDir.
     * @param {{ tourDir?: string, dryRun?: boolean }} [options]
     * @returns {Promise<{ dryRun: boolean, created: string[], existing: string[] }>}
     */
    bootstrapDayOneTree(options?: {
        tourDir?: string;
        dryRun?: boolean;
    }): Promise<{
        dryRun: boolean;
        created: string[];
        existing: string[];
    }>;
}
import { ModelAsApp } from '@nan0web/ui';
