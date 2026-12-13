#!/usr/bin/env node
/**
 * Builds a canonical MCP call log record.
 * @param {{ server: string, tool: string, client?: string, cwd?: string, ok: boolean, durationMs: number, ts?: string }} info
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
 * Appends an MCP tool call record to ~/.nan0web/mcp-calls.jsonl.
 * @param {{ server: string, tool: string, client?: string, cwd?: string, ok: boolean, durationMs: number, ts?: string }} info
 * @param {string} [logPath]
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
/**
 * Persists MCP server status & available tools to ~/.nan0web/mcp-status.json for SwiftBar / monitoring.
 * @param {string} serverName
 * @param {{ status: 'ok' | 'error', tools?: string[], error?: string | null, callsTotal?: number, lastCallAt?: string | null, lastTool?: string | null, db?: any }} info
 */
export function writeMcpStatus(serverName: string, info: {
    status: "ok" | "error";
    tools?: string[];
    error?: string | null;
    callsTotal?: number;
    lastCallAt?: string | null;
    lastTool?: string | null;
    db?: any;
}): Promise<void>;
export const server: Server<{
    method: string;
    params?: {
        [x: string]: unknown;
        _meta?: {
            [x: string]: unknown;
            progressToken?: string | number;
            "io.modelcontextprotocol/related-task"?: {
                taskId: string;
            };
        };
    };
}, {
    method: string;
    params?: {
        [x: string]: unknown;
        _meta?: {
            [x: string]: unknown;
            progressToken?: string | number;
            "io.modelcontextprotocol/related-task"?: {
                taskId: string;
            };
        };
    };
}, {
    [x: string]: unknown;
    _meta?: {
        [x: string]: unknown;
        progressToken?: string | number;
        "io.modelcontextprotocol/related-task"?: {
            taskId: string;
        };
    };
}>;
/**
 * Runs any ModelAsApp instance polymorphically via DBFS and returns MCP content.
 * @param {any} AppClass
 * @param {Record<string, any>} [args={}]
 */
export function runAuditor(AppClass: any, args?: Record<string, any>): Promise<{
    content: {
        type: string;
        text: string;
    }[];
    isError: boolean;
}>;
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
