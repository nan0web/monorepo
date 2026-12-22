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
     * Resolves display source path for a loaded strategy using db.location() and realpath.
     * @param {any} targetDb
     * @param {string} relPath
     * @returns {string}
     */
    static resolveSourcePath(targetDb: any, relPath: string): string;
    /**
     * Load strategy via cascade: createRootUp('.agent/strategy') -> ~/.agent/strategy -> defaults.
     * @param {any} db
     * @returns {Promise<{ strategy: AiStrategyModel, source: string, isLocal: boolean }>}
     */
    static loadWithSource(db: any): Promise<{
        strategy: AiStrategyModel;
        source: string;
        isLocal: boolean;
    }>;
    /**
     * Load strategy from database
     * @param {any} db
     * @returns {Promise<AiStrategyModel>}
     */
    static loadFromDb(db: any): Promise<AiStrategyModel>;
    constructor(data?: {}, options?: {});
    cascadeQueue: any[];
    budgetLimitUsd: number;
    timeoutMs: number;
    failoverLimit: number;
    retryCount: number;
    fallbackCodes: any;
    concurrencyLimit: number;
    cachingMode: any;
    maxHallucinationRate: number;
    hallucinationMaxRetries: number;
    hallucinationAction: any;
    skipValidate: boolean;
    /**
     * Save strategy configuration to database
     * @param {any} db
     * @returns {Promise<void>}
     */
    saveToDb(db: any): Promise<void>;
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
    constructor(data?: {}, options?: {});
    /** @type {boolean} Show strategy source and extension guide */ verbose: boolean;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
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
    constructor(data?: {}, options?: {});
    /** @type {string} */ model: string;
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
    constructor(data?: {}, options?: {});
    /** @type {string} */ model: string;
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
        addOption: string;
        saveOption: string;
        cancelOption: string;
        backOption: string;
    };
    constructor(data?: {}, options?: {});
    pickModel(ai: any, existing?: any[]): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").AskIntent, any, unknown>;
    editItem(idx: any, strategy: any, ai: any): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").AskIntent, void, unknown>;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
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
    static command: {
        help: string;
        options: (typeof StrategyListModel | typeof StrategyAddModel | typeof StrategyEditModel)[];
        positional: boolean;
        default: typeof StrategyListModel;
    };
    constructor(data?: {}, options?: {});
    /** @type {any} */ command: any;
    /** @type {boolean} Show strategy source and extension guide */ verbose: boolean;
    run(): AsyncGenerator<any, any, any>;
}
import { ModelAsApp } from '@nan0web/ui';
