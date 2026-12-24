/**
 * Removes ANSI CSI and OSC escape sequences from text.
 * @param {any} value
 * @returns {string}
 */
export function stripAnsi(value: any): string;
/**
 * Extracts the first `maxWords` words from the first user message (excluding system/instructions).
 * @param {Array<{ role: string, content: string }>} messages
 * @param {number} [maxWords=12]
 * @returns {string}
 */
export function extractFirstUserWords(messages?: Array<{
    role: string;
    content: string;
}>, maxWords?: number): string;
export function formatCompactTokens(tokens: any): string;
/**
 * Loads summary metadata for a session ID. Returns null for empty prefix directories (e.g. `2026`).
 * @param {any} chatDb
 * @param {string} sessionId
 * @returns {Promise<{ id: string, title: string, updatedAt: string, tokens: number, cost: number } | null>}
 */
export function loadSessionSummary(chatDb: any, sessionId: string): Promise<{
    id: string;
    title: string;
    updatedAt: string;
    tokens: number;
    cost: number;
} | null>;
/**
 * Formats a session summary row for interactive selection.
 * @param {{ id: string, title: string, updatedAt: string, tokens: number, cost: number }} summary
 * @param {number} [nowMs=Date.now()]
 * @returns {string}
 */
export function formatSessionOptionLabel(summary: {
    id: string;
    title: string;
    updatedAt: string;
    tokens: number;
    cost: number;
}, nowMs?: number): string;
/**
 * Formats a compact arrow/symbol marker for a message role.
 * @param {string} role
 * @returns {string}
 */
export function formatRoleMarker(role: string): string;
/**
 * Formats a timestamp as a colorized 4-character right-aligned relative age.
 * @param {string | number | Date | null | undefined} value
 * @param {number} [nowMs=Date.now()]
 * @returns {string}
 */
export function formatRelativeAge(value: string | number | Date | null | undefined, nowMs?: number): string;
/**
 * Formats a compact message preview line fitted to terminal width.
 * @param {{ role: string, content: string, ts?: string | number | Date }} msg
 * @param {number} displayIdx
 * @param {number} [maxWidth=80]
 * @param {number} [indexWidth=2]
 * @param {number} [nowMs=Date.now()]
 * @returns {string}
 */
export function formatMessagePreview(msg: {
    role: string;
    content: string;
    ts?: string | number | Date;
}, displayIdx: number, maxWidth?: number, indexWidth?: number, nowMs?: number): string;
/**
 * Parses subcommand name, positional argument, and `--msg` / `--out` / `--format` / `--all` flags from ChatSessionModel input/positionals.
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
    /**
     * @param {Partial<ChatSelectModel> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<ChatSelectModel> | Record<string, any>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Partial session ID to match */ partialId: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * ChatShowModel — `llimo3 chat show [sessionId] [--msg <spec>] [--format md|txt] [--out file]`
 */
export class ChatShowModel extends ModelAsApp {
    static alias: string;
    static UI: {
        noChatDb: string;
        noSession: string;
        noMessages: string;
        exported: string;
        selectPrompt: string;
        doneOption: string;
        afterShowPrompt: string;
        collapseOption: string;
        closeOption: string;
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
    static format: {
        help: string;
        default: string;
        type: string;
    };
    static out: {
        help: string;
        default: string;
        type: string;
    };
    /**
     * @param {Partial<ChatShowModel> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<ChatShowModel> | Record<string, any>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Session ID (defaults to current) */ sessionId: string;
    /** @type {string} Message slice specification */ msg: string;
    /** @type {string} Output format (md or txt) */ format: string;
    /** @type {string} Output file path (.md or .txt) */ out: string;
    runInteractive(sessionId: any, messages: any, indices: any, t: any): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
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
    /**
     * @param {Partial<ChatExportModel> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<ChatExportModel> | Record<string, any>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Session ID (defaults to current) */ sessionId: string;
    /** @type {string} Message slice specification */ msg: string;
    /** @type {string} Output Markdown file path */ out: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * ChatDeleteModel — `llimo3 chat delete [ID] [--all]`
 */
export class ChatDeleteModel extends ModelAsApp {
    static alias: string;
    static UI: {
        noChatDb: string;
        noSession: string;
        noMatch: string;
        ambiguous: string;
        alreadyEmpty: string;
        confirmOne: string;
        confirmAll: string;
        cancelled: string;
        wrongAnswer: string;
        deletedOne: string;
        deletedAll: string;
    };
    static sessionId: {
        help: string;
        default: string;
        type: string;
        positional: boolean;
    };
    static all: {
        help: string;
        type: string;
        default: boolean;
    };
    static confirm: {
        help: string;
        default: string;
        type: string;
    };
    /**
     * @param {Partial<ChatDeleteModel> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<ChatDeleteModel> | Record<string, any>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Session ID or partial match (defaults to current) */ sessionId: string;
    /** @type {boolean} Delete all chat sessions */ all: boolean;
    /** @type {string} Confirmation answer to the math challenge */ confirm: string;
    _challenge: any;
    runDeleteAll(chatDb: any, db: any, t: any): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
export const CHAT_HISTORY_COMMANDS: (typeof ChatSelectModel | typeof ChatShowModel | typeof ChatExportModel | typeof ChatDeleteModel)[];
import { ModelAsApp } from '@nan0web/ui';
