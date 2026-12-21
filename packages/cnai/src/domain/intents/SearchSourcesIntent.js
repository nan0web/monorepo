import { ModelAsApp } from '@nan0web/ui-cli'
import { ask, show, result } from '@nan0web/ui'
import { DBFS } from '@nan0web/db-fs'
import { FractalIndexer } from '../index/FractalIndexer.js'
import { CnaiSearchAgent } from '../agents/CnaiSearchAgent.js'
import { Embedder } from '../index/Embedder.js'

/**
 * SearchSourcesIntent — OLMUI Intent for fractal semantic search across workspace indices.
 */
export class SearchSourcesIntent extends ModelAsApp {
	static alias = 'search'
	static UI = {
		title: 'Search Sources',
		emptyQuery: 'Search query is empty.',
		noResults: 'No relevant documentation found.',
	}

	static query = {
		help: 'Query text to search for',
		type: 'string',
		required: true,
		positional: true,
	}

	static project = {
		help: 'Filter by project name (substring)',
		type: 'string',
		alias: 'p',
		default: null,
	}

	static limit = {
		help: 'Number of results to return',
		type: 'number',
		alias: 'k',
		default: 10,
	}

	static maxDistance = {
		help: 'Maximum distance threshold (default: 0.18)',
		type: 'number',
		alias: 'd',
		default: 0.18,
	}

	static scope = {
		help: 'Search scope: "docs" (default) or "source".',
		type: 'string',
		alias: 's',
		options: ['docs', 'source'],
		default: 'docs',
	}

	static tier = {
		help: 'Fractal index tier: L0, L1, L2, or all.',
		type: 'string',
		alias: 't',
		options: ['L0', 'L1', 'L2', 'all'],
		default: 'all',
	}

	static strictSearch = {
		alias: 'strict',
		help: 'Strict mode: exactly matches the query string in the results',
		type: 'boolean',
		default: false,
	}

	static json = {
		help: 'Output results in JSON format',
		type: 'boolean',
		default: false,
	}

	static sources = {
		help: 'Shortcut for --scope source',
		type: 'boolean',
		default: false,
	}

	/**
	 * @param {Partial<SearchSourcesIntent>} [data] Initial state
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Query text to search for */ this.query
		/** @type {string|null} Filter by project name */ this.project
		/** @type {"docs"|"source"} Search scope */ this.scope
		/** @type {'L0'|'L1'|'L2'|'all'} Fractal index tier */ this.tier
		/** @type {number} Number of results to return */ this.limit
		/** @type {number} Maximum distance threshold */ this.maxDistance
		/** @type {boolean} Strict search mode */ this.strictSearch
		/** @type {boolean} Output results in JSON format */ this.json
		/** @type {boolean} Shortcut for --scope source */ this.sources
	}

	/**
	 * Formats Projection[] into human-readable markdown without filesystem reads.
	 * @param {import('../index/Projection.js').Projection[]} projections
	 * @returns {string}
	 */
	_formatProjections(projections) {
		const bar = '────────────────────────────────────────'
		let md = `${bar}\nResults:\n${bar}\n\n`
		for (const p of projections) {
			const range = Array.isArray(p.slice) ? `${p.slice[0]}-${p.slice[1]}` : '1-1'
			md += `### File: ${p.source} | Lines: ${range} | Tokens: ${p.totalTokens}\n\n`
			md += `\`\`\`markdown\n${p.content}\n\`\`\`\n\n${bar}\n`
		}
		return md
	}

	/**
	 * Renders help output for CLI or interactive viewer.
	 * @returns {AsyncGenerator<any, void, any>}
	 */
	async *_renderHelp() {
		const content = this.generateHelp()
		if (this.raw) {
			yield show(content, 'info', /** @type {any} */ ({ format: 'markdown', raw: true }))
			return
		}
		const title = /** @type {any} */ (this.constructor).UI?.title || 'Help'
		yield ask('help', { content, title: `${title} Help`, hint: 'content-viewer' })
	}

	/**
	 * Executes fractal search through CnaiSearchAgent and FractalIndexer.
	 * @returns {AsyncGenerator<any, any, any>}
	 */
	async *run() {
		const opts = /** @type {any} */ (this._)
		const t = opts.t || ((/** @type {string} */ s) => s)
		if (this.help) return yield* this._renderHelp()
		if (!this.query) {
			yield show(t(SearchSourcesIntent.UI.emptyQuery), 'error')
			return result({ success: false, projections: [] })
		}
		const db = opts.db || opts.workspaceDb || new DBFS({ root: opts.workspaceRoot || '.' })
		const embedder = opts.embedder || new Embedder({}, { db })
		const tier = /** @type {'L0'|'L1'|'L2'|'all'} */ (this.tier || 'all')
		const fractalIndexer = opts.fractalIndexer || new FractalIndexer({ tier }, { db })
		const agent = new CnaiSearchAgent(
			{ query: this.query, limit: Number(this.limit) || 10, tier },
			{ fractalIndexer, embedder, t }
		)
		let agentRes = null
		for await (const step of agent.run()) {
			if (step?.type === 'result') agentRes = step
			else if (!this.json) yield step
		}
		const projections = agentRes?.data?.projections ?? agentRes?.payload?.projections ?? []
		if (projections.length === 0) {
			yield show(t(SearchSourcesIntent.UI.noResults), 'error')
			return result({ success: false, projections: [] })
		}
		if (this.json) return yield result(projections, true)
		yield show(
			this._formatProjections(projections),
			'info',
			/** @type {any} */ ({ format: 'markdown', raw: true })
		)
		return result({ success: true, projections })
	}
}
