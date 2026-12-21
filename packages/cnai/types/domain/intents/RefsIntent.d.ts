/**
 * RefsIntent — CLI command `cnai refs <target>` combining AST CallGraphIndex
 * for JS/TS symbols and Markdown link integrity checks via @nan0web/markdown.
 */
export class RefsIntent extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        noTarget: string;
        noRefs: string;
        brokenFound: string;
        allValid: string;
    };
    static target: {
        help: string;
        type: string;
        positional: boolean;
        default: string;
    };
    static include: {
        help: string;
        type: string;
        default: string;
    };
    static mode: {
        help: string;
        type: string;
        alias: string;
        options: string[];
        default: string;
    };
    static json: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * @param {Partial<RefsIntent>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<RefsIntent>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} Symbol name, file path, or directory */ target: string;
    /** @type {string} Glob include pattern */ include: string;
    /** @type {'auto'|'code'|'markdown'} Check mode */ mode: "auto" | "code" | "markdown";
    /** @type {boolean} Output JSON */ json: boolean;
    /**
     * Resolves execution mode (code vs markdown).
     * @returns {'code'|'markdown'}
     */
    _resolveMode(): "code" | "markdown";
    /**
     * Scans JS/TS files with CallGraphIndex and returns matching symbol references.
     * @param {any} db
     * @param {string[]} files
     */
    _runCodeRefs(db: any, files: string[]): Promise<{
        mode: string;
        target: string;
        references: import("@nan0web/inspect/domain/ast/CallGraphIndex").ReferenceMatch[];
        count: number;
    }>;
    /**
     * Scans Markdown files for broken relative links and optional inbound references.
     * @param {any} db
     * @param {string[]} files
     */
    _runMarkdownRefs(db: any, files: string[]): Promise<{
        totalFiles: number;
        totalLinks: number;
        links: {
            source: string;
            target: string;
            resolved: string;
            kind: string;
            line: number;
        }[];
        broken: {
            source: string;
            target: string;
            resolved: string;
            kind: string;
            line: number;
            reason: string;
        }[];
        inbound: {
            source: string;
            target: string;
            resolved: string;
            kind: string;
            line: number;
        }[];
        valid: boolean;
        mode: string;
        target: string;
    }>;
    /**
     * Formats report payload for human-readable terminal output.
     * @param {any} payload
     * @param {(key: string, vars?: any) => string} t
     * @returns {{ text: string, level: 'info'|'success'|'error' }}
     */
    _formatReport(payload: any, t: (key: string, vars?: any) => string): {
        text: string;
        level: "info" | "success" | "error";
    };
    /**
     * Renders help output for CLI or interactive viewer.
     * @returns {AsyncGenerator<any, void, any>}
     */
    _renderHelp(): AsyncGenerator<any, void, any>;
    /**
     * Executes `cnai refs`.
     * @returns {AsyncGenerator<any, any, any>}
     */
    run(): AsyncGenerator<any, any, any>;
}
import { ModelAsApp } from '@nan0web/ui-cli';
