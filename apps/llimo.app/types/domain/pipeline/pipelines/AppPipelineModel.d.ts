export class AppPipelineModel extends ModelAsApp {
    static alias: string;
    static STEPS: string[];
    static UI_MATRIX: string[];
    static UI: {
        title: string;
    };
    static task: {
        help: string;
        default: string;
    };
    static autoVerify: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * @param {Partial<AppPipelineModel>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<AppPipelineModel>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Task description */ task: string;
    /** @type {boolean} Auto verify */ autoVerify: boolean;
    /** @type {string[]} Positional arguments */ _positionals: string[];
    /**
     * @param {string} phase
     * @param {any} db
     */
    loadPhaseConfig(phase: string, db: any): Promise<{
        workflows: string[];
        inspectors: string[];
        instructions: any;
    }>;
    run(): AsyncGenerator<any, import("@nan0web/ui/src/core/Intent.js").ResultIntent, any>;
    /**
     * @param {string} cwd
     * @param {any} fsMod
     * @param {any} fsPromises
     * @param {any} pathMod
     */
    detectCurrentPhase(cwd: string, fsMod: any, fsPromises: any, pathMod: any): Promise<"01-intent" | "02-knowledge" | "03-model" | "04-contract" | "05-build" | "06-inspect" | "07-sync">;
}
import { ModelAsApp } from '@nan0web/ui';
