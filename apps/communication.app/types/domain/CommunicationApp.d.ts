/**
 * Subcommand: Register a contact in a 7iOS we/ circle.
 */
export class InitCommand extends ModelAsApp {
    static alias: string;
    static UI: {
        initialized: string;
        bootstrapped: string;
    };
    static author: {
        help: string;
        default: string;
    };
    static circle: {
        help: string;
        default: string;
    };
    static circles: {
        help: string;
        default: string;
    };
    static bootstrap: {
        help: string;
        default: boolean;
    };
    static tourDir: {
        help: string;
        default: string;
    };
    static dryRun: {
        help: string;
        default: boolean;
    };
    /**
     * @param {Partial<InitCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<InitCommand>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Contact soulId */ author: string;
    /** @type {string} Target we/ circle */ circle: string;
    /** @type {string} Custom comma-separated we/ circles */ circles: string;
    /** @type {boolean} Bootstrap Day 1 tree */ bootstrap: boolean;
    /** @type {string} Tour template directory */ tourDir: string;
    /** @type {boolean} Dry run mode */ dryRun: boolean;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * Subcommand: Send a message to a sharded chat repository.
 */
export class SendCommand extends ModelAsApp {
    static alias: string;
    static UI: {
        sent: string;
    };
    static repo: {
        help: string;
        default: string;
    };
    static chatId: {
        help: string;
        default: string;
    };
    static author: {
        help: string;
        default: string;
    };
    static text: {
        help: string;
        default: string;
    };
    static timestamp: {
        help: string;
        default: string;
    };
    static push: {
        help: string;
        default: boolean;
    };
    static skipIndex: {
        help: string;
        default: boolean;
    };
    /**
     * @param {Partial<SendCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    /**
     * @param {Partial<ViewCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    /**
     * @param {Partial<SyncCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<SyncCommand>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Explicit repository URI */ repo: string;
    /** @type {string} Chat ID for prefix sharding */ chatId: string;
    /** @type {string} Author soulId */ author: string;
    /** @type {string} Message text */ text: string;
    /** @type {string} ISO timestamp */ timestamp: string;
    /** @type {boolean} Commit and push via Git */ push: boolean;
    /** @type {boolean} Skip updating README.md index */ skipIndex: boolean;
    /** @type {any} Optional Git transport port */ $git: any;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * Subcommand: View messages for a given date.
 */
export class ViewCommand extends ModelAsApp {
    static alias: string;
    static repo: {
        help: string;
        default: string;
    };
    static chatId: {
        help: string;
        default: string;
    };
    static date: {
        help: string;
        default: string;
    };
    /**
     * @param {Partial<ViewCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<ViewCommand>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Explicit repository URI */ repo: string;
    /** @type {string} Chat ID for prefix sharding */ chatId: string;
    /** @type {string} Date YYYY-MM-DD */ date: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * Subcommand: Crystallize a chat message into a document or todo.md.
 */
export class CrystallizeCommand extends ModelAsApp {
    static alias: string;
    static UI: {
        crystallized: string;
    };
    static msgUri: {
        help: string;
        default: string;
    };
    static targetDocUri: {
        help: string;
        default: string;
    };
    static kind: {
        help: string;
        default: string;
    };
    /**
     * @param {Partial<CrystallizeCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<CrystallizeCommand>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Source message URI */ msgUri: string;
    /** @type {string} Target document URI */ targetDocUri: string;
    /** @type {string} Entry kind */ kind: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * Subcommand: Inspect peer branch sync state.
 */
export class SyncCommand extends ModelAsApp {
    static alias: string;
    static UI: {
        synced: string;
    };
    static repo: {
        help: string;
        default: string;
    };
    static chatId: {
        help: string;
        default: string;
    };
    /**
     * @param {Partial<SendCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    /**
     * @param {Partial<ViewCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    /**
     * @param {Partial<SyncCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<SyncCommand>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Explicit repository URI */ repo: string;
    /** @type {string} Chat ID for prefix sharding */ chatId: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * Subcommand: Poll remote Git repository for new messages and notify.
 */
export class WatchCommand extends ModelAsApp {
    static alias: string;
    static UI: {
        watching: string;
        fetching: string;
        waiting: string;
        upToDate: string;
        received: string;
        syncWarning: string;
    };
    static repo: {
        help: string;
        default: string;
    };
    static chatId: {
        help: string;
        default: string;
    };
    static interval: {
        help: string;
        default: number;
    };
    static once: {
        help: string;
        default: boolean;
    };
    static maxTicks: {
        help: string;
        default: number;
    };
    static limit: {
        help: string;
        default: number;
    };
    static author: {
        help: string;
        default: string;
    };
    static color: {
        help: string;
        default: boolean;
    };
    /**
     * @param {Partial<WatchCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions> & { git?: any, notify?: any }} [options]
     */
    /**
     * @param {Partial<SendCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    /**
     * @param {Partial<ViewCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    /**
     * @param {Partial<SyncCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<SyncCommand>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Explicit repository URI */ repo: string;
    /** @type {string} Chat ID for prefix sharding */ chatId: string;
    /** @type {number} Polling interval in seconds */ interval: number;
    /** @type {boolean} Run a single poll tick and exit */ once: boolean;
    /** @type {number} Maximum polling ticks */ maxTicks: number;
    /** @type {number} Initial history messages count */ limit: number;
    /** @type {string} Current user author name */ author: string;
    /** @type {boolean} Colorize author names in terminal */ color: boolean;
    /** @type {any} Optional Git transport port */ $git: any;
    /** @type {any} Optional Notifier port */ $notify: any;
    /**
     * Polls remote Git repository and yields received messages.
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
     */
    run(): AsyncGenerator<import("@nan0web/ui").Intent, any, any>;
    #private;
}
/**
 * Main polymorphic OLMUI application controller for @nan0web/communication.app.
 */
export class CommunicationApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
    };
    static command: {
        help: string;
        options: (typeof CirclesCommand | typeof InitCommand | typeof SendCommand | typeof ViewCommand | typeof CrystallizeCommand | typeof SyncCommand | typeof WatchCommand)[];
        positional: boolean;
        default: typeof ViewCommand;
    };
    /**
     * @param {Partial<CommunicationApp>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<CommunicationApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {ModelAsApp} Active subcommand instance */ command: ModelAsApp;
    /**
     * Delegates execution polymorphically to the active subcommand model.
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
     */
    run(): AsyncGenerator<import("@nan0web/ui").Intent, any, any>;
}
import { ModelAsApp } from '@nan0web/ui';
import { CirclesCommand } from './CirclesCommand.js';
