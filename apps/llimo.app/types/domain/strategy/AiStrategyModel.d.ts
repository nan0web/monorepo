/**
 * AiStrategyModel — Model-as-Schema representing cascade, budgeting, failover options, and timeouts for LLiMo execution.
 *
 * @property {string[]} cascadeQueue Priority target queue of models to attempt.
 * @property {number} budgetLimitUsd Hard cost limit for this execution.
 * @property {number} timeoutMs Target model response timeout limit.
 * @property {number} failoverLimit Maximum cascade failovers allowed.
 * @property {number} retryCount Immediate transient error retry attempts before fallback.
 * @property {string[]} fallbackCodes Error codes triggering next fallback in cascade.
 * @property {number} concurrencyLimit Max number of parallel subagents.
 * @property {string} cachingMode Cache resolution strategy.
 * @property {number} maxHallucinationRate Max allowed Jaccard dissimilarity H_r for @validate.
 * @property {number} hallucinationMaxRetries Correction retries on the same model before fallback.
 * @property {string} hallucinationAction Policy when H_r exceeds threshold.
 * @property {boolean} skipValidate Whether to skip @validate presence check.
 */
export class AiStrategyModel extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        loaded: string;
        loadedGlobal: string;
        saved: string;
        noChanges: string;
        currentQueue: string;
        added: string;
        removed: string;
        notFound: string;
        moved: string;
        invalidPosition: string;
        sourceLabel: string;
        guideTitle: string;
        guideCommands: string;
        guideFile: string;
    };
    static presets: {
        cheap: string[];
        private: string[];
    };
    static cascadeQueue: {
        help: string;
        default: string[];
        type: string;
    };
    static budgetLimitUsd: {
        help: string;
        default: number;
        type: string;
    };
    static timeoutMs: {
        help: string;
        default: number;
        type: string;
    };
    static failoverLimit: {
        help: string;
        default: number;
        type: string;
    };
    static retryCount: {
        help: string;
        default: number;
        type: string;
    };
    static fallbackCodes: {
        help: string;
        default: string[];
        type: string;
    };
    static concurrencyLimit: {
        help: string;
        default: number;
        type: string;
    };
    static cachingMode: {
        help: string;
        default: string;
        type: string;
    };
    static maxHallucinationRate: {
        help: string;
        default: number;
        type: string;
    };
    static hallucinationMaxRetries: {
        help: string;
        default: number;
        type: string;
    };
    static hallucinationAction: {
        help: string;
        default: string;
        type: string;
    };
    static skipValidate: {
        help: string;
        default: boolean;
        type: string;
    };
    /**
     * Resolves display source path for a loaded strategy using db.location().
     * @param {any} targetDb
     * @param {string} relPath
     * @returns {string}
     */
    static resolveSourcePath(targetDb: any, relPath: string): string;
    /**
     * Load strategy via cascade: createRootUp('.agent/strategy') -> ~/.agent/strategy -> defaults.
     * @param {any} db
     * @returns {Promise<{ strategy: AiStrategyModel, source: string, isLocal: boolean, targetDb: any }>}
     */
    static loadWithSource(db: any): Promise<{
        strategy: AiStrategyModel;
        source: string;
        isLocal: boolean;
        targetDb: any;
    }>;
    /**
     * Load strategy from database
     * @param {any} db
     * @returns {Promise<AiStrategyModel>}
     */
    static loadFromDb(db: any): Promise<AiStrategyModel>;
    /**
     * Lists available strategy files in `.agent` directory (default + named `strategy.<name>`).
     * @param {any} db
     * @returns {Promise<Array<{ name: string, relPath: string, isDefault: boolean }>>}
     */
    static listStrategies(db: any): Promise<Array<{
        name: string;
        relPath: string;
        isDefault: boolean;
    }>>;
    /**
     * @param {Partial<AiStrategyModel> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<AiStrategyModel> | Record<string, any>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {Record<string, string[]>} Preset strategy queues */ presets: Record<string, string[]>;
    /** @type {string[]} Priority target queue of models */ cascadeQueue: string[];
    /** @type {number} Hard cost limit for this execution in USD */ budgetLimitUsd: number;
    /** @type {number} Response timeout limit per model call in milliseconds */ timeoutMs: number;
    /** @type {number} Maximum cascade failovers allowed */ failoverLimit: number;
    /** @type {number} Immediate error retries before next fallback */ retryCount: number;
    /** @type {string[]} Error codes or triggers for fallback */ fallbackCodes: string[];
    /** @type {number} Max number of parallel subagents allowed */ concurrencyLimit: number;
    /** @type {string} Cache resolution mode */ cachingMode: string;
    /** @type {number} Max allowed Jaccard dissimilarity H_r threshold */ maxHallucinationRate: number;
    /** @type {number} Retries on the same model when H_r exceeds threshold */ hallucinationMaxRetries: number;
    /** @type {string} Policy on H_r violation */ hallucinationAction: string;
    /** @type {boolean} Skip @validate presence check when true */ skipValidate: boolean;
    /**
     * Save strategy configuration to database
     * @param {any} db
     * @param {string} [relPath]
     * @returns {Promise<void>}
     */
    saveToDb(db: any, relPath?: string): Promise<void>;
    /**
     * Get serializable payload for persistence.
     * @returns {Record<string, any>}
     */
    toPayload(): Record<string, any>;
}
/**
 * StrategyListModel — Read-only display of current strategy.
 */
export class StrategyListModel extends ModelAsApp {
    static alias: string;
    static verbose: {
        help: string;
        type: string;
        default: boolean;
    };
    static refreshModels: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * @param {Partial<StrategyListModel> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<StrategyListModel> | Record<string, any>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {boolean} Show strategy source and extension guide */ verbose: boolean;
    /** @type {boolean} Force refresh models cache */ refreshModels: boolean;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").RenderIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * StrategyAddModel — Add a model to the cascade queue.
 */
export class StrategyAddModel extends ModelAsApp {
    static alias: string;
    static model: {
        help: string;
        default: string;
        positional: boolean;
    };
    /**
     * @param {Partial<StrategyAddModel> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<StrategyAddModel> | Record<string, any>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Model ID to add */ model: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * StrategyRemoveModel — Remove a model from the cascade queue.
 */
export class StrategyRemoveModel extends ModelAsApp {
    static alias: string;
    static model: {
        help: string;
        default: string;
        positional: boolean;
    };
    /**
     * @param {Partial<StrategyRemoveModel> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<StrategyRemoveModel> | Record<string, any>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Model ID to remove */ model: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * StrategyEditModel — Interactive select-based editing of the strategy queue and settings.
 */
export class StrategyEditModel extends ModelAsApp {
    static alias: string;
    static UI: {
        configFile: string;
        menuHelp: string;
        itemHelp: string;
        pickModelHelp: string;
        manualModelHelp: string;
        selectStrategyHelp: string;
        saveAsHelp: string;
        savedAs: string;
        loadingModels: string;
        setDefaultOption: string;
        setDefaultDone: string;
        addOption: string;
        saveOption: string;
        saveAsOption: string;
        cancelOption: string;
        backOption: string;
    };
    static refreshModels: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * Formats aligned model queue rows and column header for select menu.
     * @param {string[]} queue
     * @param {any} ai
     * @param {Map<string, any>} stats
     * @returns {{ header: string, items: Array<{ title: string, value: string }> }}
     */
    static formatQueueMenuItems(queue: string[], ai: any, stats: Map<string, any>): {
        header: string;
        items: Array<{
            title: string;
            value: string;
        }>;
    };
    /**
     * @param {Partial<StrategyEditModel> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<StrategyEditModel> | Record<string, any>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {boolean} Force refresh models cache */ refreshModels: boolean;
    pickModel(ai: any, existing?: any[]): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").AskIntent, any, unknown>;
    editItem(idx: any, strategy: any, ai: any): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").AskIntent, string, unknown>;
    selectActiveStrategy(db: any, currentStrategy: any, currentSource: any, currentRelPath?: string, ai?: null): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").AskIntent, {
        strategy: any;
        source: any;
        relPath: string;
    }, unknown>;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent | import("@nan0web/ui/src/core/Intent.js").ProgressIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * StrategyApp — Nested app for strategy subcommands.
 */
export class StrategyApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
    };
    static verbose: {
        help: string;
        type: string;
        default: boolean;
    };
    static refreshModels: {
        help: string;
        type: string;
        default: boolean;
    };
    static command: {
        help: string;
        options: (typeof StrategyListModel | typeof StrategyAddModel | typeof StrategyEditModel)[];
        positional: boolean;
        default: typeof StrategyListModel;
    };
    /**
     * @param {Partial<StrategyApp> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<StrategyApp> | Record<string, any>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {any} Strategy subcommand to run */ command: any;
    /** @type {boolean} Show strategy source and extension guide */ verbose: boolean;
    /** @type {boolean} Force refresh models cache */ refreshModels: boolean;
    run(): AsyncGenerator<any, any, any>;
}
import { ModelAsApp } from '@nan0web/ui';
