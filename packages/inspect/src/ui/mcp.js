#!/usr/bin/env node
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import DBFS from '@nan0web/db-fs'
import { runGenerator } from '@nan0web/ui'
import { ArchitectureAuditor } from '../domain/app/ArchitectureAuditor.js'
import { DomainAuditor } from '../domain/app/DomainAuditor.js'
import { HygieneAuditor } from '../domain/app/HygieneAuditor.js'
import { PhaseAuditor } from '../domain/app/PhaseAuditor.js'
import { FastApiApp } from '../domain/app/FastApiApp.js'

/** @type {Map<string, typeof import('@nan0web/ui').ModelAsApp>} */
const TOOL_REGISTRY = new Map([
	['inspect_architecture', ArchitectureAuditor],
	['inspect_domain', DomainAuditor],
	['inspect_hygiene', HygieneAuditor],
	['inspect_phase', PhaseAuditor],
	['inspect_api_contract', FastApiApp],
])

const SKIP_META_KEYS = new Set(['alias', 'UI', 'command', 'help', 'fix', 'timeout'])

/**
 * Generates an MCP tool definition polymorphically from a ModelAsApp class schema.
 * @param {string} name
 * @param {any} AppClass
 */
function modelToMcpTool(name, AppClass) {
	/** @type {Record<string, any>} */
	const properties = {}
	/** @type {string[]} */
	const required = []
	for (const [key, meta] of Object.entries(AppClass)) {
		if (SKIP_META_KEYS.has(key) || key.startsWith('$') || typeof meta !== 'object' || !meta)
			continue
		properties[key] = {
			type: meta.type === 'number' ? 'number' : meta.type === 'boolean' ? 'boolean' : 'string',
			description: meta.help || key,
			...(meta.default !== undefined ? { default: meta.default } : {}),
		}
		if (meta.positional && !meta.default) required.push(key)
	}
	return {
		name,
		description: AppClass.UI?.description || AppClass.UI?.title || name,
		inputSchema: { type: 'object', properties, ...(required.length ? { required } : {}) },
	}
}

/**
 * Runs any ModelAsApp instance polymorphically via DBFS and returns MCP content.
 * @param {any} AppClass
 * @param {Record<string, any>} [args={}]
 */
async function runAuditor(AppClass, args = {}) {
	const input = typeof args === 'string' ? { dir: args } : args
	const db = new DBFS({ root: '', cwd: process.cwd() })
	const context = { t: (/** @type {string} */ str) => str, db }
	const app = new AppClass({ platform: 'js', ...input }, context)
	/** @type {string[]} */ const logs = []
	let errorCount = 0

	const handlers = {
		show: async (/** @type {any} */ intent) => {
			if (intent.level === 'error') errorCount++
			logs.push(`[${intent.level || 'info'}] ${intent.message}`)
		},
		progress: async () => {},
		ask: async () => {
			logs.push('[ask] Warning: Interactive prompt skipped for MCP.')
			return { value: null }
		},
	}

	const result = await runGenerator(app.run(), handlers)
	return {
		content: [
			{ type: 'text', text: JSON.stringify({ success: errorCount === 0, result, logs }, null, 2) },
		],
		isError: errorCount > 0,
	}
}

const server = new Server(
	{ name: 'nan0web-inspect', version: '1.0.0' },
	{ capabilities: { tools: {} } }
)

server.setRequestHandler(ListToolsRequestSchema, async () => ({
	tools: Array.from(TOOL_REGISTRY.entries()).map(([name, cls]) => modelToMcpTool(name, cls)),
}))

let mcpCallsTotal = 0
let mcpLastCallAt = null
let mcpLastTool = null

server.setRequestHandler(CallToolRequestSchema, async (request) => {
	const { name, arguments: args } = request.params
	const startedAt = Date.now()
	const client = server.getClientVersion()?.name || 'unknown'
	const cwd = process.cwd()
	const AppClass = TOOL_REGISTRY.get(name)
	if (!AppClass) {
		appendMcpCall({
			server: 'nan0web-inspect',
			tool: name,
			client,
			cwd,
			ok: false,
			durationMs: Date.now() - startedAt,
		}).catch(() => {})
		return { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true }
	}
	mcpCallsTotal++
	mcpLastCallAt = new Date().toISOString()
	mcpLastTool = name
	writeMcpStatus('nan0web-inspect', {
		status: 'ok',
		tools: Array.from(TOOL_REGISTRY.keys()),
		callsTotal: mcpCallsTotal,
		lastCallAt: mcpLastCallAt,
		lastTool: mcpLastTool,
	}).catch(() => {})
	let ok = false
	try {
		const response = await runAuditor(AppClass, args || {})
		ok = !response?.isError
		return response
	} catch (/** @type {any} */ e) {
		return {
			content: [{ type: 'text', text: `Error running inspector: ${e.message}\n${e.stack}` }],
			isError: true,
		}
	} finally {
		appendMcpCall({
			server: 'nan0web-inspect',
			tool: name,
			client,
			cwd,
			ok,
			durationMs: Date.now() - startedAt,
		}).catch(() => {})
	}
})

/**
 * Builds a canonical MCP call log record.
 * @param {{ server: string, tool: string, client?: string, cwd?: string, ok: boolean, durationMs: number, ts?: string }} info
 */
export function buildMcpCallEntry(info) {
	return {
		ts: info.ts || new Date().toISOString(),
		server: info.server,
		tool: info.tool,
		client: info.client || 'unknown',
		cwd: info.cwd || process.cwd(),
		ok: Boolean(info.ok),
		durationMs: Number(info.durationMs) || 0,
	}
}

/**
 * Appends an MCP tool call record to ~/.nan0web/mcp-calls.jsonl.
 * @param {{ server: string, tool: string, client?: string, cwd?: string, ok: boolean, durationMs: number, ts?: string }} info
 * @param {string} [logPath]
 */
export async function appendMcpCall(
	info,
	logPath = path.join(os.homedir(), '.nan0web', 'mcp-calls.jsonl')
) {
	if (process.env.NAN0_VAULT_ROOT && logPath.includes('.nan0web')) return
	const entry = buildMcpCallEntry(info)
	await fs.mkdir(path.dirname(logPath), { recursive: true })
	await fs.appendFile(logPath, `${JSON.stringify(entry)}\n`, 'utf8')
}

/**
 * Persists MCP server status & available tools to ~/.nan0web/mcp-status.json for SwiftBar / monitoring.
 * @param {string} serverName
 * @param {{ status: 'ok' | 'error', tools?: string[], error?: string | null, callsTotal?: number, lastCallAt?: string | null, lastTool?: string | null, db?: any }} info
 */
export async function writeMcpStatus(serverName, info) {
	if (process.env.NAN0_VAULT_ROOT && !info.db) return
	const home = os.homedir()
	const db = info.db || new DBFS({ root: '', cwd: home })
	const statusPath = info.db ? 'mcp-status.json' : '.nan0web/mcp-status.json'
	const existing = (await db.loadDocument(statusPath).catch(() => null)) || {}
	const servers =
		existing.servers && typeof existing.servers === 'object' ? { ...existing.servers } : {}
	const prev = servers[serverName] || {}
	servers[serverName] = {
		status: info.status,
		tools: info.tools || prev.tools || [],
		callsTotal: info.callsTotal ?? prev.callsTotal ?? 0,
		lastCallAt: info.lastCallAt ?? prev.lastCallAt ?? null,
		lastTool: info.lastTool ?? prev.lastTool ?? null,
		error: info.error || null,
		updatedAt: new Date().toISOString(),
	}
	await db.saveDocument(statusPath, { ...existing, servers })
}

async function main() {
	const tools = Array.from(TOOL_REGISTRY.keys())
	try {
		const transport = new StdioServerTransport()
		await server.connect(transport)
		await writeMcpStatus('nan0web-inspect', { status: 'ok', tools }).catch(() => {})
		setInterval(() => {
			writeMcpStatus('nan0web-inspect', {
				status: 'ok',
				tools,
				callsTotal: mcpCallsTotal,
				lastCallAt: mcpLastCallAt,
				lastTool: mcpLastTool,
			}).catch(() => {})
		}, 60_000).unref()
	} catch (/** @type {any} */ err) {
		await writeMcpStatus('nan0web-inspect', {
			status: 'error',
			tools,
			error: err?.message || String(err),
		}).catch(() => {})
	}
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	main().catch(() => {})
}
export { server, runAuditor }
