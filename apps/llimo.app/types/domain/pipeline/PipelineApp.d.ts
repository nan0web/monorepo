/**
 * PipelineListModel — lists all registered pipelines.
 */
export class PipelineListModel extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        empty: string;
    };
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").RenderIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * PipelineRunModel — runs a specific pipeline.
 */
export class PipelineRunModel extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        errorNoName: string;
        errorNotFound: string;
    };
    static name: {
        help: string;
        default: string;
        positional: boolean;
    };
    static task: {
        help: string;
        default: string;
        positional: boolean;
    };
    static autoVerify: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * @param {Partial<PipelineRunModel>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<PipelineRunModel>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Pipeline name (e.g. app, logic) */ name: string;
    /** @type {string} Task description or input text for the pipeline */ task: string;
    /** @type {boolean} Enable automatic testing/verification loop */ autoVerify: boolean;
    /** @type {string[]} Extra positional arguments */ _positionals: string[];
    run(): AsyncGenerator<any, import("@nan0web/ui/src/core/Intent.js").ResultIntent, any>;
}
/**
 * PipelineApp — container command for running AI pipelines.
 */
export class PipelineApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        description: string;
    };
    static command: {
        help: string;
        options: (typeof PipelineListModel | typeof PipelineRunModel)[];
        default: typeof PipelineListModel;
        positional: boolean;
    };
    /**
     * @param {Partial<PipelineApp>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<PipelineApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {PipelineListModel | PipelineRunModel} Pipeline subcommand (list, run) */ command: PipelineListModel | PipelineRunModel;
}
import { ModelAsApp } from '@nan0web/ui';
