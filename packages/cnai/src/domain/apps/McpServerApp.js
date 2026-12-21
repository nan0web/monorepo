import { Model } from '@nan0web/types'
import { ModelAsApp } from '@nan0web/ui-cli'
import { show } from '@nan0web/ui'
import { fsp as fs, os, path } from '../../ports/system.js'

import { Embedder } from '../index/Embedder.js'
import { VectorDB } from '../index/VectorDB.js'
import { VaultContext } from '../utils/VaultContext.js'
import { AgentsDocument } from '../agents/AgentsDocument.js'

class SearchKnowledgeTool extends Model {
	static alias = 'search_knowledge_base'
	static UI = {
		description: 'Searches the workspace Markdown knowledge base and returns relevant snippets.',
	}
	static query = { help: 'The search query.', type: 'string', required: true }
	static projects = { help: 'Optional array of project names.', type: 'array' }
	static tier = { help: 'Optional fractal tier: L0, L1, L2, or all.', type: 'string' }
	static k = { help: 'Number of results to return (default 5).', type: 'number' }
	static max_distance = { help: 'Maximum distance threshold (default 0.18).', type: 'number' }

	/**
	 * @param {Partial<SearchKnowledgeTool>} [data] Initial tool args
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Search query text */ this.query
		/** @type {string[]} Optional project names */ this.projects
		/** @type {string} Optional fractal tier filter */ this.tier
		/** @type {number} Number of results to return */ this.k
		/** @type {number} Maximum distance threshold */ this.max_distance
	}
}

class GetResourceTool extends Model {
	static alias = 'get_resource'
	static UI = {
		description: 'Retrieves a source file or documentation by logical or relative path.',
	}
	static path = {
		help: 'Logical or relative path to the resource.',
		type: 'string',
		required: true,
	}

	/**
	 * @param {Partial<GetResourceTool>} [data] Initial tool args
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Logical or relative resource path */ this.path
	}
}

class GetSnippetTool extends Model {
	static alias = 'get_snippet'
	static UI = {
		description: 'Retrieves a canonical NaN0Web code snippet (<= 40 lines).',
	}
	static kind = { help: 'Snippet kind.', type: 'string', required: true }

	/**
	 * @param {Partial<GetSnippetTool>} [data] Initial tool args
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Canonical snippet kind */ this.kind
	}
}

class ComposeAgentsMdTool extends Model {
	static alias = 'compose_agents_md'
	static UI = {
		description: 'Composes cascading AGENTS.md rules for a target path.',
	}
	static path = { help: 'Path to AGENTS.md relative to workspace root.', type: 'string' }
	static cascade = { help: 'Follow parent AGENTS.md cascade (default true).', type: 'boolean' }

	/**
	 * @param {Partial<ComposeAgentsMdTool>} [data] Initial tool args
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Path to AGENTS.md relative to root */ this.path
		/** @type {boolean} Follow parent AGENTS.md cascade */ this.cascade
	}
}

export const MCP_TOOLS = [SearchKnowledgeTool, GetResourceTool, GetSnippetTool, ComposeAgentsMdTool]

/**
 * Converts a Model-based tool definition into an MCP tool schema.
 * @param {typeof Model & { alias: string, UI?: { description?: string } }} ToolClass Tool model class
 * @param {string} [extraDesc=''] Additional description suffix
 * @returns {{ name: string, description: string, inputSchema: object }} MCP tool schema
 */
export function modelToToolSchema(ToolClass, extraDesc = '') {
	/** @type {Record<string, any>} */
	const properties = {}
	/** @type {string[]} */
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

/**
 * Builds a canonical MCP call log record.
 * @param {{ server: string, tool: string, client?: string, cwd?: string, ok: boolean, durationMs: number, ts?: string }} info Call metadata
 * @returns {{ ts: string, server: string, tool: string, client: string, cwd: string, ok: boolean, durationMs: number }} Normalized entry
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
 * Appends an MCP tool call record to a JSONL log file.
 * @param {{ server: string, tool: string, client?: string, cwd?: string, ok: boolean, durationMs: number, ts?: string }} info Call metadata
 * @param {string} [logPath] Target JSONL log path
 * @returns {Promise<void>}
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
 * McpServerApp — domain ModelAsApp hosting standalone MCP knowledge tools rooted at $db/cwd.
 */
export class McpServerApp extends ModelAsApp {
	static alias = 'mcp-server'
	static UI = {
		title: 'NaN0•Web Knowledge MCP Server',
		errorNoDb: 'Database ($db) is required for McpServerApp',
		unknownTool: 'Unknown tool',
		composeFailed: 'Failed to compose AGENTS.md for {path}',
	}

	static dynamic = {
		help: 'Use workspace-local .nan0kb/.datasets indices only',
		type: 'boolean',
		default: false,
	}

	static dim = {
		help: 'Embedding vector dimension',
		type: 'number',
		default: 1024,
	}

	/**
	 * Creates a new McpServerApp instance.
	 * @param {Partial<McpServerApp>} [data] Initial server config
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {boolean} Dynamic workspace-only index mode */ this.dynamic
		/** @type {number} Vector index dimension */ this.dim
		/** @type {Map<string, VectorDB>} Loaded HNSW indices by name */
		this.databases = new Map()
		/** @type {Map<string, string>} Logical package path map */
		this.packagePaths = new Map()
		/** @type {Embedder} Active embedding client */
		this.embedder = new Embedder({
			baseURL: process.env.EMBEDDER_URL || 'http://localhost:1234/v1',
			vault: Boolean(process.env.NAN0_VAULT_ROOT),
		})
		/** @type {VaultContext} Detected vault context */
		this.vault = new VaultContext({ active: false })
		/** @type {number} Total tool calls handled */ this.callsTotal = 0
		/** @type {string | null} Timestamp of last tool call */ this.lastCallAt = null
		/** @type {string | null} Name of last tool called */ this.lastTool = null
	}

	/**
	 * Returns the workspace root directory derived from $db.
	 * @returns {string} Absolute root path
	 */
	getRoot() {
		return this.$db?.root ? path.resolve(this.$db.root) : process.cwd()
	}

	/**
	 * Lists available MCP tool schemas including loaded index names.
	 * @returns {Promise<Array<{ name: string, description: string, inputSchema: object }>>} Tool definitions
	 */
	async listTools() {
		await this.initDatabases()
		const indices = ` Available indices: ${Array.from(this.databases.keys()).join(', ')}.`
		return MCP_TOOLS.map((ToolClass) =>
			modelToToolSchema(ToolClass, ToolClass === SearchKnowledgeTool ? indices : '')
		)
	}

	/**
	 * Loads local workspace/vault indices from $db root without requiring monorepo structure.
	 * @returns {Promise<void>}
	 */
	async initDatabases() {
		if (this.databases.size > 0 || !this.$db?.root) return
		const root = this.getRoot()
		this.vault = await VaultContext.detect(this.$db, root)
		if (this.vault.isActive()) this.embedder.vault = true

		const kbDir = this.vault.isActive() ? this.vault.getKbDir() : '.nan0kb'
		for (const tier of ['L0', 'L1', 'L2']) {
			const vdb = new VectorDB({ dim: this.dim })
			if (await vdb.load(path.join(root, kbDir, tier, 'index.bin'))) {
				this.databases.set(tier, vdb)
				this.packagePaths.set(tier, root)
			}
		}
		for (const dirName of [kbDir, '.datasets']) {
			const dirAbs = path.join(root, dirName)
			const entries = await fs.readdir(dirAbs).catch(() => [])
			for (const entry of entries) {
				if (!entry.endsWith('-index.bin') && entry !== 'workspace-index.bin') continue
				const key = entry.replace(/-index\.bin$/, '').replace(/\.bin$/, '')
				if (this.databases.has(key)) continue
				const vdb = new VectorDB({ dim: this.dim })
				if (await vdb.load(path.join(dirAbs, entry))) {
					this.databases.set(key, vdb)
					this.packagePaths.set(key, root)
				}
			}
		}
	}

	/**
	 * Executes an MCP tool call by name.
	 * @param {string} name Tool alias
	 * @param {Record<string, any>} [args={}] Tool arguments
	 * @returns {Promise<{ content: Array<{ type: string, text: string }>, isError?: boolean }>} MCP response
	 */
	async handleTool(name, args = {}) {
		if (name === 'search_knowledge_base') return this._handleSearch(args)
		if (name === 'get_resource') return this._handleGetResource(args)
		if (name === 'get_snippet') return this._handleGetSnippet(args)
		if (name === 'compose_agents_md') return this._handleComposeAgents(args)
		return { content: [{ type: 'text', text: McpServerApp.UI.unknownTool }], isError: true }
	}

	/**
	 * Handles `search_knowledge_base` tool invocations.
	 * @param {Record<string, any>} args Search arguments
	 * @returns {Promise<{ content: Array<{ type: string, text: string }> }>} Search response
	 */
	async _handleSearch(args) {
		await this.initDatabases()
		const k = args.k || 10
		const maxDistance = args.max_distance || 0.18
		const targetTier = args.tier && args.tier !== 'all' ? String(args.tier).toUpperCase() : null
		try {
			const prefix =
				'Instruct: Retrieve relevant documentation, workflows, and architectural details.\nQuery: '
			const vec = await this.embedder.embed(prefix + args.query)
			/** @type {any[]} */
			const allResults = []
			for (const [name, vdb] of this.databases.entries()) {
				if (args.projects && !args.projects.includes(name)) continue
				if (targetTier && !name.toUpperCase().startsWith(targetTier)) continue
				const res = vdb.search(vec, Math.max(k * 10, 100))
				for (const r of res) {
					if (r.distance <= maxDistance) allResults.push({ project: name, ...r })
				}
			}
			allResults.sort((a, b) => a.distance - b.distance)
			const top = allResults.slice(0, k)
			if (!top.length) {
				return {
					content: [{ type: 'text', text: 'No relevant information found in the knowledge base.' }],
				}
			}
			const text = top
				.map(
					(r) =>
						`Package: ${r.project} | File: ${r.file || 'Unknown'} | Dist: ${r.distance.toFixed(3)}\n${r.content}`
				)
				.join('\n\n')
			return { content: [{ type: 'text', text }] }
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err)
			return { content: [{ type: 'text', text: `Error during retrieval: ${msg}` }] }
		}
	}

	/**
	 * Handles `get_resource` tool invocations.
	 * @param {Record<string, any>} args Resource arguments
	 * @returns {Promise<{ content: Array<{ type: string, text: string }> }>} Resource text
	 */
	async _handleGetResource(args) {
		const filePath = String(args.path || '')
		try {
			const root = this.getRoot()
			let resolved = filePath
			if (filePath.startsWith('@')) {
				const pkgName = filePath.split('/').slice(0, 2).join('/')
				const subPath = filePath.split('/').slice(2).join('/')
				const baseDir = this.packagePaths.get(pkgName)
				if (baseDir) resolved = path.join(baseDir, subPath)
			} else if (!path.isAbsolute(filePath)) {
				resolved = path.join(root, filePath)
			}
			const content = await fs.readFile(resolved, 'utf8')
			return { content: [{ type: 'text', text: content }] }
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err)
			return { content: [{ type: 'text', text: `Failed to read file ${filePath}: ${msg}` }] }
		}
	}

	/**
	 * Handles `get_snippet` tool invocations.
	 * @param {Record<string, any>} args Snippet arguments
	 * @returns {Promise<{ content: Array<{ type: string, text: string }> }>} Snippet content
	 */
	async _handleGetSnippet(args) {
		const kind = String(args.kind || '').trim()
		try {
			const snippetsDir = path.join(this.getRoot(), 'snippets')
			const csvRaw = await fs.readFile(path.join(snippetsDir, '_/snippets.csv'), 'utf8')
			const row = csvRaw
				.split('\n')
				.slice(1)
				.map((l) => l.trim().split(','))
				.find((cols) => cols[0] === kind)
			if (!row || !row[1]) {
				return { content: [{ type: 'text', text: `Unknown snippet "${kind}".` }] }
			}
			const content = await fs.readFile(path.join(snippetsDir, row[1].trim()), 'utf8')
			return { content: [{ type: 'text', text: content }] }
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err)
			return { content: [{ type: 'text', text: `Failed to load snippet ${kind}: ${msg}` }] }
		}
	}

	/**
	 * Handles `compose_agents_md` tool invocations via AgentsDocument and $db.
	 * @param {Record<string, any>} args Compose arguments
	 * @returns {Promise<{ content: Array<{ type: string, text: string }>, isError?: boolean }>} Composed JSON
	 */
	async _handleComposeAgents(args) {
		if (!this.$db) {
			return { content: [{ type: 'text', text: McpServerApp.UI.errorNoDb }], isError: true }
		}
		const docPath = String(args.path || 'AGENTS.md').trim()
		const cascade = args.cascade !== false
		const app = new AgentsDocument({ path: docPath, cascade }, { db: this.$db })
		let output = null
		for await (const ev of app.run()) {
			if (ev.type === 'result') output = ev.data
		}
		if (!output) {
			const msg = McpServerApp.UI.composeFailed.replace('{path}', docPath)
			return { content: [{ type: 'text', text: msg }], isError: true }
		}
		return { content: [{ type: 'text', text: JSON.stringify(output, null, 2) }] }
	}

	/**
	 * Writes MCP health status to ~/.nan0web/mcp-status.json when outside a vault.
	 * @param {'ok' | 'error'} status Server status
	 * @param {string | null} [error=null] Optional error message
	 * @returns {Promise<void>}
	 */
	async writeStatus(status, error = null) {
		if (this.vault.isActive() || process.env.NAN0_VAULT_ROOT) return
		try {
			const statusPath = path.join(os.homedir(), '.nan0web', 'mcp-status.json')
			await fs.mkdir(path.dirname(statusPath), { recursive: true })
			const raw = await fs.readFile(statusPath, 'utf8').catch(() => '{}')
			const existing = JSON.parse(raw || '{}')
			const servers =
				existing.servers && typeof existing.servers === 'object' ? existing.servers : {}
			servers['nan0web-knowledge'] = {
				status,
				tools: MCP_TOOLS.map((t) => t.alias),
				indices: Array.from(this.databases.keys()),
				callsTotal: this.callsTotal,
				lastCallAt: this.lastCallAt,
				lastTool: this.lastTool,
				error,
				updatedAt: new Date().toISOString(),
			}
			await fs.writeFile(statusPath, JSON.stringify({ ...existing, servers }, null, 2))
		} catch {}
	}

	/**
	 * Connects the MCP stdio transport and starts handling tool requests.
	 * @returns {AsyncGenerator<any, any, any>} Intent stream
	 */
	async *run() {
		const { Server } = await import('@modelcontextprotocol/sdk/server/index.js')
		const { StdioServerTransport } = await import('@modelcontextprotocol/sdk/server/stdio.js')
		const { CallToolRequestSchema, ListToolsRequestSchema } =
			await import('@modelcontextprotocol/sdk/types.js')
		const server = new Server(
			{ name: 'nan0web-knowledge', version: '3.12.0' },
			{ capabilities: { tools: {} } }
		)
		server.setRequestHandler(ListToolsRequestSchema, async () => ({
			tools: await this.listTools(),
		}))
		server.setRequestHandler(CallToolRequestSchema, async (req) => {
			const startedAt = Date.now()
			const tool = req.params.name
			this.callsTotal++
			this.lastCallAt = new Date().toISOString()
			this.lastTool = tool
			const res = await this.handleTool(tool, req.params.arguments || {})
			this.writeStatus(res?.isError ? 'error' : 'ok').catch(() => {})
			appendMcpCall({
				server: 'nan0web-knowledge',
				tool,
				client: server.getClientVersion()?.name || 'unknown',
				cwd: process.cwd(),
				ok: !res?.isError,
				durationMs: Date.now() - startedAt,
			}).catch(() => {})
			return res
		})
		await server.connect(new StdioServerTransport())
		await this.initDatabases()
		await this.writeStatus('ok')
		yield show(McpServerApp.UI.title, 'info')
	}
}
