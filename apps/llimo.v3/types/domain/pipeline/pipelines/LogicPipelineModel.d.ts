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
    constructor(data?: {}, options?: {});
    /** @type {string} */ task: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | (import("@nan0web/ui/src/core/Intent.js").ResultIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui/src/core/Intent.js").AskIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui/src/core/Intent.js").ProgressIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui/src/core/Intent.js").LogIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui/src/core/Intent.js").RenderIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui").AgentIntent & import("@nan0web/ui").IntentFiles & import("@nan0web/ui").IntentBase), import("@nan0web/ui/src/core/Intent.js").ResultIntent, any>;
}
import { ModelAsApp } from '@nan0web/ui';
