/**
 * StoreApp — router for store sub-commands
 */
export class StoreApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        help: string;
    };
    static action: {
        help: string;
        options: (typeof StoreList | typeof StoreAdd | typeof StoreRemove)[];
        positional: boolean;
        default: typeof StoreList;
    };
    static json: {
        help: string;
        type: string;
        default: boolean;
    };
    static jsonl: {
        help: string;
        type: string;
        default: boolean;
    };
    static csv: {
        help: string;
        type: string;
        default: boolean;
    };
    static nan0: {
        help: string;
        type: string;
        default: boolean;
    };
    static md: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * @param {Partial<StoreApp>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<StoreApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {InstanceType<typeof StoreList> | InstanceType<typeof StoreAdd> | InstanceType<typeof StoreRemove>} Store action */
    action: InstanceType<typeof StoreList> | InstanceType<typeof StoreAdd> | InstanceType<typeof StoreRemove>;
    /** @type {boolean} Output in JSON format */ json: boolean;
    /** @type {boolean} Output in JSONL format */ jsonl: boolean;
    /** @type {boolean} Output in CSV format */ csv: boolean;
    /** @type {boolean} Output in NaN0 format */ nan0: boolean;
    /** @type {boolean} Output in Markdown format */ md: boolean;
    /**
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
import { ModelAsApp } from '@nan0web/ui-cli';
/**
 * StoreList — lists projects in the store
 */
declare class StoreList extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        help: string;
    };
    static json: {
        help: string;
        type: string;
        default: boolean;
    };
    static jsonl: {
        help: string;
        type: string;
        default: boolean;
    };
    static csv: {
        help: string;
        type: string;
        default: boolean;
    };
    static nan0: {
        help: string;
        type: string;
        default: boolean;
    };
    static md: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * @param {Partial<StoreList>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<StoreList>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {boolean} Output in JSON format */ json: boolean;
    /** @type {boolean} Output in JSONL format */ jsonl: boolean;
    /** @type {boolean} Output in CSV format */ csv: boolean;
    /** @type {boolean} Output in NaN0 format */ nan0: boolean;
    /** @type {boolean} Output in Markdown format */ md: boolean;
    /**
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
/**
 * StoreAdd — adds a project to the store
 */
declare class StoreAdd extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        help: string;
    };
    static path: {
        help: string;
        type: string;
        positional: boolean;
        default: string;
    };
    /**
     * @param {Partial<StoreAdd>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<StoreAdd>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Path to the project directory */ path: string;
    /**
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
/**
 * StoreRemove — removes a project from the store
 */
declare class StoreRemove extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        help: string;
    };
    static nameArg: {
        help: string;
        type: string;
        positional: boolean;
        required: boolean;
    };
    /**
     * @param {Partial<StoreRemove>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<StoreRemove>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Package name to remove */ nameArg: string;
    /**
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
export {};
