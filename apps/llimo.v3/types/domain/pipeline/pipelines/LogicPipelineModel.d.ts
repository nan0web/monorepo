export class LogicPipelineModel extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
    };
    static task: {
        help: string;
        default: string;
        positional: boolean;
    };
    /**
     * @param {Partial<LogicPipelineModel>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<LogicPipelineModel>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Input text for logic laws analysis */ task: string;
    run(): AsyncGenerator<any, import("@nan0web/ui/src/core/Intent.js").ResultIntent, any>;
}
import { ModelAsApp } from '@nan0web/ui';
