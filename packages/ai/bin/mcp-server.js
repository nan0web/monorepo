#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { Model } from '@nan0web/types'

import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { DBFS } from '@nan0web/db-fs'
import { Embedder } from '../src/domain/Embedder.js'
import { VectorDB } from '../src/domain/VectorDB.js'
import { VaultContext } from '../src/domain/VaultContext.js'

class SearchKnowledgeTool extends Model {
	static alias = 'search_knowledge_base'
	static UI = {
		description: 'Searches the nan0web workspace Markdown knowledge base and returns relevant snippets.',
	}
	static query = { help: 'The search query (e.g. "how to setup workflow").', type: 'string', required: true }
	static projects = { help: 'Optional array of project names to search within.', type: 'array' }
	static tier = { help: 'Optional fractal tier: L0, L1, L2, or all.', type: 'string' }
	static k = { help: 'Number of results to return (default 5)', type: 'number' }
	static max_distance = { help: 'Maximum distance threshold (default 0.18).', type: 'number' }
}

class GetResourceTool extends Model {
	static alias = 'get_resource'
	static UI = {
		description: 'Retrieves a source file or documentation by logical path (e.g. @nan0web/ui/src/index.js) or relative path.',
	}
	static path = { help: 'The logical or relative path to the resource.', type: 'string', required: true }
}

class GetSnippetTool extends Model {
	static alias = 'get_snippet'
	static UI = {
		description: 'Retrieves a canonical NaN0Web code snippet (<= 40 lines): model, app, app-options, story, spec, ui-component, adapter, config.',
	}
	static kind = { help: 'Snippet kind', type: 'string', required: true }
}

const MCP_TOOLS = [SearchKnowledgeTool, GetResourceTool, GetSnippetTool]

function modelToToolSchema(ToolClass, extraDesc = '') {
	const properties = {}
	const required = []
	for (const [key, meta] of Object.entries(ToolClass)) {
		if (['alias', 'UI'].includes(key) || typeof meta !== 'object' || !meta) continue
		properties[key] = {
			type: meta.type || 'string',
			description: meta.help || key,
			...(meta.type === 'array' ? { items: { type: 'string' } } : {}),
		}
		if (meta.required) required.push(key)
	}
	return {
		name: ToolClass.alias,
		description: `${ToolClass.UI?.description || ''}${extraDesc}`,
		inputSchema: { type: 'object', properties, required },
	}
}

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pkgRoot = path.join(__dirname, '../')
const defaultWorkspaceRoot = path.join(pkgRoot, '../../')
const isDynamicCli = process.argv.includes('--dynamic')

let activeWorkspaceRoot = defaultWorkspaceRoot
let activeVault = new VaultContext({ active: false })

const embedder = new Embedder({
	baseURL: process.env.EMBEDDER_URL || 'http://localhost:1234/v1',
	vault: Boolean(process.env.NAN0_VAULT_ROOT),
})

/** @type {Map<string, VectorDB>} */
const databases = new Map()
/** @type {Map<string, string>} */
const packagePaths = new Map()

/**
 * Resolves the active workspace root by walking up from startDir for `.nan0vault.nan0` or `pnpm-workspace.yaml`.
 * @param {string} [startDir]
 * @returns {Promise<string>}
 */
export async function resolveDynamicWorkspaceRoot(startDir = process.cwd()) {
	if (process.env.NAN0_VAULT_ROOT) return path.resolve(process.env.NAN0_VAULT_ROOT)
	let current = path.resolve(startDir)
	while (current && current !== path.dirname(current)) {
		const hasVault = await fs.stat(path.join(current, '.nan0vault.nan0')).then(() => true, () => false)
		if (hasVault) return current
		const hasWs = await fs.stat(path.join(current, 'pnpm-workspace.yaml')).then(() => true, () => false)
		if (hasWs) return current
		current = path.dirname(current)
	}
	return path.resolve(startDir)
}

/**
 * Loads indices into RAM from the active workspace/vault `.nan0kb` (or `.datasets`) without touching `~/.nan0web`.
 * @param {{ workspaceRoot?: string, dynamic?: boolean, dim?: number }} [opts]
 */
export async function initDynamicDatabases(opts = {}) {
	const root = opts.workspaceRoot
		? path.resolve(opts.workspaceRoot)
		: await resolveDynamicWorkspaceRoot(process.cwd())
	const db = new DBFS({ root })
	const vault = await VaultContext.detect(db, root)
	const dynamic = opts.dynamic ?? (isDynamicCli || vault.isActive())
	const dim = opts.dim || 1024

	/** @type {Map<string, VectorDB>} */
	const localDbs = new Map()
	/** @type {Map<string, string>} */
	const localPaths = new Map()

	if (dynamic || vault.isActive()) {
		const kbDir = vault.isActive() ? vault.getKbDir() : '.nan0kb'
		const tiers = ['L0', 'L1', 'L2']
		for (const tier of tiers) {
			const tierIndex = path.join(root, kbDir, tier, 'index.bin')
			const vdb = new VectorDB({ dim })
			if (await vdb.load(tierIndex)) {
				localDbs.set(tier, vdb)
				localPaths.set(tier, root)
			}
		}
		// Also load any *-index.bin inside kbDir or .datasets
		for (const dirName of [kbDir, '.datasets']) {
			const dirAbs = path.join(root, dirName)
			const entries = await fs.readdir(dirAbs).catch(() => [])
			for (const entry of entries) {
				if (!entry.endsWith('-index.bin') && entry !== 'workspace-index.bin') continue
				const key = entry.replace(/-index\.bin$/, '').replace(/\.bin$/, '')
				if (localDbs.has(key)) continue
				const vdb = new VectorDB({ dim })
				if (await vdb.load(path.join(dirAbs, entry))) {
					localDbs.set(key, vdb)
					localPaths.set(key, root)
				}
			}
		}
		return { databases: localDbs, packagePaths: localPaths, vault, workspaceRoot: root }
	}

	return { databases: localDbs, packagePaths: localPaths, vault, workspaceRoot: root }
}

async function initDatabases() {
	if (databases.size > 0) return // Already loaded

	const root = isDynamicCli ? await resolveDynamicWorkspaceRoot(process.cwd()) : defaultWorkspaceRoot
	activeWorkspaceRoot = root
	const db = new DBFS({ root })
	activeVault = await VaultContext.detect(db, root)
	if (activeVault.isActive()) embedder.vault = true

	if (isDynamicCli || activeVault.isActive()) {
		const res = await initDynamicDatabases({ workspaceRoot: root, dynamic: true })
		for (const [k, v] of res.databases.entries()) databases.set(k, v)
		for (const [k, v] of res.packagePaths.entries()) packagePaths.set(k, v)
		return
	}

	const toLoad = []
	const addProject = (name, dir) => {
		const indexPath = path.join(dir, '.datasets', 'workspace-index.bin')
		toLoad.push({ name, indexPath })
		packagePaths.set(name, dir)
	}

	// Load projects from nan0web_store.csv and nan0web_store.local.csv
	const storeDir = path.join(os.homedir(), '.nan0web/store')
	const stores = ['nan0web_store.csv', 'nan0web_store.local.csv']
	for (const store of stores) {
		try {
			const storePath = path.join(storeDir, store)
			const csvContent = await fs.readFile(storePath, 'utf8')
			const lines = csvContent
				.split('\n')
				.filter((l) => l.trim())
				.slice(1)
			for (const line of lines) {
				const parts = line.split(',')
				if (parts.length >= 3) {
					const name = parts[0].replace(/"/g, '').trim()
					const relPath = parts[2].replace(/"/g, '').trim()
					const absPath = path.resolve(root, relPath)
					if (name && absPath) addProject(name, absPath)
				}
			}
		} catch (e) {
			// Skip if file doesn't exist
		}
	}

	if (toLoad.length === 0) {
		addProject('Platform Root', root)
	}

	// Try loading each
	for (const p of toLoad) {
		const vdb = new VectorDB({ dim: 1024 })
		const ok = await vdb.load(p.indexPath)
		if (ok) {
			databases.set(p.name, vdb)
		}
	}
}

const server = new Server(
	{ name: 'nan0web-knowledge', version: '1.4.2' },
	{ capabilities: { tools: {} } },
)

server.setRequestHandler(ListToolsRequestSchema, async () => {
	await initDatabases()
	const indices = ` Available indices: ${Array.from(databases.keys()).join(', ')}.`
	return {
		tools: MCP_TOOLS.map((ToolClass) =>
			modelToToolSchema(ToolClass, ToolClass === SearchKnowledgeTool ? indices : '')
		),
	}
})

let knowledgeCallsTotal = 0
let knowledgeLastCallAt = null
let knowledgeLastTool = null

server.setRequestHandler(CallToolRequestSchema, async (request) => {
	const startedAt = Date.now()
	const client = server.getClientVersion()?.name || 'unknown'
	const cwd = process.cwd()
	const tool = request.params.name
	let ok = true

	try {
		await initDatabases()
		knowledgeCallsTotal++
		knowledgeLastCallAt = new Date().toISOString()
		knowledgeLastTool = tool
		writeKnowledgeMcpStatus('ok').catch(() => {})
		const args = request.params.arguments || {}

		const response = await handleKnowledgeTool(tool, args)
		if (response?.isError) ok = false
		return response
	} catch (err) {
		ok = false
		return { content: [{ type: 'text', text: `Error: ${err.message}` }], isError: true }
	} finally {
		appendMcpCall({
			server: 'nan0web-knowledge',
			tool,
			client,
			cwd,
			ok,
			durationMs: Date.now() - startedAt,
		}).catch(() => {})
	}
})

async function handleKnowledgeTool(name, args) {
	if (name === 'search_knowledge_base') {
		const query = args.query
		const targetProjects = args.projects
		const targetTier = args.tier && args.tier !== 'all' ? String(args.tier).toUpperCase() : null
		const k = args.k || 10
		const maxDistance = args.max_distance || 0.18

		try {
			const instructPrefix =
				'Instruct: Retrieve relevant documentation, workflows, and architectural details to assist the software engineer.\nQuery: '
			const vec = await embedder.embed(instructPrefix + query)

			let allResults = []

			for (const [name, vdb] of databases.entries()) {
				if (targetProjects && !targetProjects.includes(name)) continue
				if (targetTier && !name.toUpperCase().startsWith(targetTier)) continue
				const fetchCount = Math.max(k * 10, 100)
				try {
					const res = vdb.search(vec, fetchCount)
					for (const r of res) {
						if (r.distance <= maxDistance) {
							allResults.push({ project: name, ...r })
						}
					}
				} catch (e) {
					console.error(`MCP Server: Failed to search index for ${name}:`, e.message)
				}
			}

			allResults.sort((a, b) => a.distance - b.distance)

			const seenFiles = new Set()
			const topResults = []
			for (const r of allResults) {
				const uniqueKey = r.project + ':' + r.file
				if (!seenFiles.has(uniqueKey)) {
					seenFiles.add(uniqueKey)
					topResults.push(r)
					if (topResults.length === k) break
				}
			}

			if (topResults.length === 0) {
				return {
					content: [{ type: 'text', text: 'No relevant information found in the knowledge base.' }],
				}
			}

			let resultsText = ''
			for (const r of topResults) {
				let startLine = '?'
				let endLine = '?'
				try {
					const absPath = path.join(activeWorkspaceRoot, r.file || '')
					const fullText = await fs.readFile(absPath, 'utf8')
					const idx = fullText.indexOf(r.content)
					if (idx !== -1) {
						startLine = fullText.substring(0, idx).split('\n').length
						endLine = startLine + r.content.split('\n').length - 1
					}
				} catch (e) {}

				resultsText += `────────────────────────────────────────\n`
				resultsText += `📦 Package: ${r.project} | 📄 File: ${r.file || 'Unknown'} | 📝 Lines: ${startLine}-${endLine} | Dist: ${r.distance.toFixed(3)}\n`
				resultsText += `────────────────────────────────────────\n`
				resultsText += `${r.content}\n\n`
			}

			return { content: [{ type: 'text', text: resultsText }] }
		} catch (err) {
			return { content: [{ type: 'text', text: `Error during retrieval: ${err.message}` }] }
		}
	}

	if (request.params.name === 'get_resource') {
		const filePath = args.path
		try {
			let resolvedPath = filePath
			if (filePath.startsWith('@')) {
				const pkgName = filePath.split('/').slice(0, 2).join('/')
				const subPath = filePath.split('/').slice(2).join('/')
				const baseDir = packagePaths.get(pkgName)
				if (baseDir) {
					resolvedPath = path.join(baseDir, subPath)
				}
			} else if (!path.isAbsolute(filePath)) {
				resolvedPath = path.join(activeWorkspaceRoot, filePath)
			}

			const content = await fs.readFile(resolvedPath, 'utf8')
			return {
				content: [{ type: 'text', text: content }],
			}
		} catch (err) {
			return {
				content: [{ type: 'text', text: `Failed to read file ${filePath}: ${err.message}` }],
			}
		}
	}

	if (request.params.name === 'get_snippet') {
		const kind = String(args.kind || '').trim()
		try {
			const snippetsDir = path.join(activeWorkspaceRoot, 'snippets')
			const csvRaw = await fs.readFile(path.join(snippetsDir, '_/snippets.csv'), 'utf8')
			const row = csvRaw
				.split('\n')
				.slice(1)
				.map((l) => l.trim().split(','))
				.find((cols) => cols[0] === kind)
			if (!row || !row[1]) {
				return {
					content: [{ type: 'text', text: `Unknown snippet "${kind}". Available: model, app, story, spec, ui-component, adapter, config` }],
				}
			}
			const content = await fs.readFile(path.join(snippetsDir, row[1].trim()), 'utf8')
			return { content: [{ type: 'text', text: content }] }
		} catch (err) {
			return { content: [{ type: 'text', text: `Failed to load snippet ${kind}: ${err.message}` }] }
		}
	}

	return { content: [{ type: 'text', text: 'Unknown tool' }], isError: true }
}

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
export async function appendMcpCall(info, logPath = path.join(os.homedir(), '.nan0web', 'mcp-calls.jsonl')) {
	if ((activeVault?.isActive() || process.env.NAN0_VAULT_ROOT) && logPath.includes('.nan0web')) return
	const entry = buildMcpCallEntry(info)
	await fs.mkdir(path.dirname(logPath), { recursive: true })
	await fs.appendFile(logPath, `${JSON.stringify(entry)}\n`, 'utf8')
}

async function writeKnowledgeMcpStatus(status, error = null) {
	if (activeVault?.isActive() || process.env.NAN0_VAULT_ROOT) return
	try {
		const statusPath = path.join(os.homedir(), '.nan0web', 'mcp-status.json')
		await fs.mkdir(path.dirname(statusPath), { recursive: true })
		const raw = await fs.readFile(statusPath, 'utf8').catch(() => '{}')
		const existing = JSON.parse(raw || '{}')
		const servers = existing.servers && typeof existing.servers === 'object' ? existing.servers : {}
		servers['nan0web-knowledge'] = {
			status,
			tools: MCP_TOOLS.map((t) => t.alias),
			indices: Array.from(databases.keys()),
			callsTotal: knowledgeCallsTotal,
			lastCallAt: knowledgeLastCallAt,
			lastTool: knowledgeLastTool,
			error,
			updatedAt: new Date().toISOString(),
		}
		await fs.writeFile(statusPath, JSON.stringify({ ...existing, servers }, null, 2))
	} catch {}
}

async function main() {
	const transport = new StdioServerTransport()
	try {
		await server.connect(transport)
		await initDatabases()
		await writeKnowledgeMcpStatus('ok')
		setInterval(() => {
			writeKnowledgeMcpStatus('ok').catch(() => {})
		}, 60_000).unref()
	} catch (err) {
		await writeKnowledgeMcpStatus('error', err?.message || String(err))
		console.error(err)
	}
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	main().catch(() => {})
}
