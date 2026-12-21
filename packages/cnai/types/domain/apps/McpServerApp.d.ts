/**
 * Converts a Model-based tool definition into an MCP tool schema.
 * @param {typeof Model & { alias: string, UI?: { description?: string } }} ToolClass Tool model class
 * @param {string} [extraDesc=''] Additional description suffix
 * @returns {{ name: string, description: string, inputSchema: object }} MCP tool schema
 */
export function modelToToolSchema(ToolClass: typeof Model & {
    alias: string;
    UI?: {
        description?: string;
    };
}, extraDesc?: string): {
    name: string;
    description: string;
    inputSchema: object;
};
/**
 * Builds a canonical MCP call log record.
 * @param {{ server: string, tool: string, client?: string, cwd?: string, ok: boolean, durationMs: number, ts?: string }} info Call metadata
 * @returns {{ ts: string, server: string, tool: string, client: string, cwd: string, ok: boolean, durationMs: number }} Normalized entry
 */
export function buildMcpCallEntry(info: {
    server: string;
    tool: string;
    client?: string;
    cwd?: string;
    ok: boolean;
    durationMs: number;
    ts?: string;
}): {
    ts: string;
    server: string;
    tool: string;
    client: string;
    cwd: string;
    ok: boolean;
    durationMs: number;
};
/**
 * Appends an MCP tool call record to a JSONL log file.
 * @param {{ server: string, tool: string, client?: string, cwd?: string, ok: boolean, durationMs: number, ts?: string }} info Call metadata
 * @param {string} [logPath] Target JSONL log path
 * @returns {Promise<void>}
 */
export function appendMcpCall(info: {
    server: string;
    tool: string;
    client?: string;
    cwd?: string;
    ok: boolean;
    durationMs: number;
    ts?: string;
}, logPath?: string): Promise<void>;
export const MCP_TOOLS: (typeof SearchKnowledgeTool | typeof GetResourceTool | typeof GetSnippetTool | typeof ComposeAgentsMdTool)[];
/**
 * McpServerApp — domain ModelAsApp hosting standalone MCP knowledge tools rooted at $db/cwd.
 */
export class McpServerApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        errorNoDb: string;
        unknownTool: string;
        composeFailed: string;
    };
    static dynamic: {
        help: string;
        type: string;
        default: boolean;
    };
    static dim: {
        help: string;
        type: string;
        default: number;
    };
    /**
     * Creates a new McpServerApp instance.
     * @param {Partial<McpServerApp>} [data] Initial server config
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
     */
    constructor(data?: Partial<McpServerApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {boolean} Dynamic workspace-only index mode */ dynamic: boolean;
    /** @type {number} Vector index dimension */ dim: number;
    /** @type {Map<string, VectorDB>} Loaded HNSW indices by name */
    databases: Map<string, VectorDB>;
    /** @type {Map<string, string>} Logical package path map */
    packagePaths: Map<string, string>;
    /** @type {Embedder} Active embedding client */
    embedder: Embedder;
    /** @type {VaultContext} Detected vault context */
    vault: VaultContext;
    /** @type {number} Total tool calls handled */ callsTotal: number;
    /** @type {string | null} Timestamp of last tool call */ lastCallAt: string | null;
    /** @type {string | null} Name of last tool called */ lastTool: string | null;
    /**
     * Returns the workspace root directory derived from $db.
     * @returns {string} Absolute root path
     */
    getRoot(): string;
    /**
     * Lists available MCP tool schemas including loaded index names.
     * @returns {Promise<Array<{ name: string, description: string, inputSchema: object }>>} Tool definitions
     */
    listTools(): Promise<Array<{
        name: string;
        description: string;
        inputSchema: object;
    }>>;
    /**
     * Loads local workspace/vault indices from $db root without requiring monorepo structure.
     * @returns {Promise<void>}
     */
    initDatabases(): Promise<void>;
    /**
     * Executes an MCP tool call by name.
     * @param {string} name Tool alias
     * @param {Record<string, any>} [args={}] Tool arguments
     * @returns {Promise<{ content: Array<{ type: string, text: string }>, isError?: boolean }>} MCP response
     */
    handleTool(name: string, args?: Record<string, any>): Promise<{
        content: Array<{
            type: string;
            text: string;
        }>;
        isError?: boolean;
    }>;
    /**
     * Handles `search_knowledge_base` tool invocations.
     * @param {Record<string, any>} args Search arguments
     * @returns {Promise<{ content: Array<{ type: string, text: string }> }>} Search response
     */
    _handleSearch(args: Record<string, any>): Promise<{
        content: Array<{
            type: string;
            text: string;
        }>;
    }>;
    /**
     * Handles `get_resource` tool invocations.
     * @param {Record<string, any>} args Resource arguments
     * @returns {Promise<{ content: Array<{ type: string, text: string }> }>} Resource text
     */
    _handleGetResource(args: Record<string, any>): Promise<{
        content: Array<{
            type: string;
            text: string;
        }>;
    }>;
    /**
     * Handles `get_snippet` tool invocations.
     * @param {Record<string, any>} args Snippet arguments
     * @returns {Promise<{ content: Array<{ type: string, text: string }> }>} Snippet content
     */
    _handleGetSnippet(args: Record<string, any>): Promise<{
        content: Array<{
            type: string;
            text: string;
        }>;
    }>;
    /**
     * Handles `compose_agents_md` tool invocations via AgentsDocument and $db.
     * @param {Record<string, any>} args Compose arguments
     * @returns {Promise<{ content: Array<{ type: string, text: string }>, isError?: boolean }>} Composed JSON
     */
    _handleComposeAgents(args: Record<string, any>): Promise<{
        content: Array<{
            type: string;
            text: string;
        }>;
        isError?: boolean;
    }>;
    /**
     * Writes MCP health status to ~/.nan0web/mcp-status.json when outside a vault.
     * @param {'ok' | 'error'} status Server status
     * @param {string | null} [error=null] Optional error message
     * @returns {Promise<void>}
     */
    writeStatus(status: "ok" | "error", error?: string | null): Promise<void>;
    /**
     * Connects the MCP stdio transport and starts handling tool requests.
     * @returns {AsyncGenerator<any, any, any>} Intent stream
     */
    run(): AsyncGenerator<any, any, any>;
}
import { Model } from '@nan0web/types';
declare class SearchKnowledgeTool extends Model {
    static alias: string;
    static UI: {
        description: string;
    };
    static query: {
        help: string;
        type: string;
        required: boolean;
    };
    static projects: {
        help: string;
        type: string;
    };
    static tier: {
        help: string;
        type: string;
    };
    static k: {
        help: string;
        type: string;
    };
    static max_distance: {
        help: string;
        type: string;
    };
    /**
     * @param {Partial<SearchKnowledgeTool>} [data] Initial tool args
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
     */
    constructor(data?: Partial<SearchKnowledgeTool>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Search query text */ query: string;
    /** @type {string[]} Optional project names */ projects: string[];
    /** @type {string} Optional fractal tier filter */ tier: string;
    /** @type {number} Number of results to return */ k: number;
    /** @type {number} Maximum distance threshold */ max_distance: number;
}
declare class GetResourceTool extends Model {
    static alias: string;
    static UI: {
        description: string;
    };
    static path: {
        help: string;
        type: string;
        required: boolean;
    };
    /**
     * @param {Partial<GetResourceTool>} [data] Initial tool args
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
     */
    constructor(data?: Partial<GetResourceTool>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Logical or relative resource path */ path: string;
}
declare class GetSnippetTool extends Model {
    static alias: string;
    static UI: {
        description: string;
    };
    static kind: {
        help: string;
        type: string;
        required: boolean;
    };
    /**
     * @param {Partial<GetSnippetTool>} [data] Initial tool args
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
     */
    constructor(data?: Partial<GetSnippetTool>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Canonical snippet kind */ kind: string;
}
declare class ComposeAgentsMdTool extends Model {
    static alias: string;
    static UI: {
        description: string;
    };
    static path: {
        help: string;
        type: string;
    };
    static cascade: {
        help: string;
        type: string;
    };
    /**
     * @param {Partial<ComposeAgentsMdTool>} [data] Initial tool args
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
     */
    constructor(data?: Partial<ComposeAgentsMdTool>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Path to AGENTS.md relative to root */ path: string;
    /** @type {boolean} Follow parent AGENTS.md cascade */ cascade: boolean;
}
import { ModelAsApp } from '@nan0web/ui-cli';
import { VectorDB } from '../index/VectorDB.js';
import { Embedder } from '../index/Embedder.js';
import { VaultContext } from '../utils/VaultContext.js';
export {};
