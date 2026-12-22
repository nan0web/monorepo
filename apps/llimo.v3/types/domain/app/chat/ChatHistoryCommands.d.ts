/**
 * Parses subcommand name, positional argument, and `--msg` / `--out` flags from ChatSessionModel input/positionals.
 * @param {any} data
 * @returns {{ Model: typeof ModelAsApp, subData: Record<string, any> } | null}
 */
export function resolveChatHistorySubcommand(data?: any): {
    Model: typeof ModelAsApp;
    subData: Record<string, any>;
} | null;
/**
 * ChatSelectModel — `llimo3 chat select [partialId]`
 */
export class ChatSelectModel extends ModelAsApp {
    static alias: string;
    static UI: {
        noChatDb: string;
        noSessions: string;
        noMatch: string;
        selectPrompt: string;
        selected: string;
    };
    static partialId: {
        help: string;
        default: string;
        type: string;
        positional: boolean;
    };
    constructor(data?: {}, options?: {});
    /** @type {string} */ partialId: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * ChatShowModel — `llimo3 chat show [sessionId] [--msg <spec>]`
 */
export class ChatShowModel extends ModelAsApp {
    static alias: string;
    static UI: {
        noChatDb: string;
        noSession: string;
        noMessages: string;
    };
    static sessionId: {
        help: string;
        default: string;
        type: string;
        positional: boolean;
    };
    static msg: {
        help: string;
        default: string;
        type: string;
    };
    constructor(data?: {}, options?: {});
    /** @type {string} */ sessionId: string;
    /** @type {string} */ msg: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * ChatExportModel — `llimo3 chat export [sessionId] [--msg <spec>] [--out file.md]`
 */
export class ChatExportModel extends ModelAsApp {
    static alias: string;
    static UI: {
        noChatDb: string;
        noSession: string;
        exported: string;
    };
    static sessionId: {
        help: string;
        default: string;
        type: string;
        positional: boolean;
    };
    static msg: {
        help: string;
        default: string;
        type: string;
    };
    static out: {
        help: string;
        default: string;
        type: string;
    };
    constructor(data?: {}, options?: {});
    /** @type {string} */ sessionId: string;
    /** @type {string} */ msg: string;
    /** @type {string} */ out: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
export const CHAT_HISTORY_COMMANDS: (typeof ChatSelectModel | typeof ChatShowModel | typeof ChatExportModel)[];
import { ModelAsApp } from '@nan0web/ui';
