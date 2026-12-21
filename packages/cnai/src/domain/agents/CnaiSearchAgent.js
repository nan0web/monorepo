import { Model } from '@nan0web/types'
import { progress, result } from '@nan0web/ui'
import { Projection } from '../index/Projection.js'

/**
 * CnaiSearchAgent — searches Golden Standards and workflows using VectorDB/Embedder or FractalIndexer.
 */
export class CnaiSearchAgent extends Model {
	static alias = 'cnai:search'

	static query = {
		help: 'Query for searching Golden Standards or Workflows',
		type: 'string',
	}

	static limit = {
		help: 'Maximum number of search results',
		type: 'number',
		default: 10,
	}

	static tier = {
		help: 'Target fractal tier: L0, L1, L2, or all',
		type: 'string',
		default: 'all',
		options: ['L0', 'L1', 'L2', 'all'],
	}

	static UI = {
		searching: 'Searching NaN0Web Store for: "{query}"...',
		missingDeps: 'Search requires injected embedder with fractalIndexer or vectorDb.',
		completed: "Search for '{query}' returned {count} projections.",
	}

	/**
	 * @param {Partial<CnaiSearchAgent>} [data] Initial state
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Query for searching Golden Standards or Workflows */ this.query
		/** @type {number} Maximum number of search results */ this.limit = Number(this.limit) || 10
		/** @type {'L0' | 'L1' | 'L2' | 'all'} Target fractal tier */ this.tier
	}

	/**
	 * Resolves raw search hits into standardized Projection instances.
	 * @param {Array<Record<string, any>>} hits
	 * @returns {Projection[]}
	 */
	_toProjections(hits) {
		return hits.map((hit) =>
			Projection.fromContent(
				hit.file || hit.source || '',
				hit.content || '',
				Array.isArray(hit.slice) ? { slice: /** @type {[number, number]} */ (hit.slice) } : {}
			)
		)
	}

	/**
	 * Runs the search task against injected fractalIndexer or vectorDb + embedder.
	 * @returns {AsyncGenerator<any, any, any>}
	 */
	async *run() {
		const opts = /** @type {any} */ (this._)
		const t = opts.t || ((s) => s)
		yield progress(t(CnaiSearchAgent.UI.searching, { query: this.query }))

		const { fractalIndexer, vectorDb, embedder } = opts
		/** @type {Array<Record<string, any>>} */
		let hits = []
		if (fractalIndexer && embedder) {
			hits = await fractalIndexer.search(this.query, embedder, {
				limit: this.limit,
				tier: this.tier || 'all',
			})
		} else if (vectorDb && embedder) {
			const queryVec = await embedder.embed(this.query, { type: 'query' })
			hits = await Promise.resolve(vectorDb.search(queryVec, this.limit))
		} else {
			yield progress(t(CnaiSearchAgent.UI.missingDeps))
		}

		const projections = this._toProjections(hits || [])
		/** @type {Record<string, string>} */
		const files = {}
		for (const p of projections) {
			if (p.source) files[p.source] = p.content
		}

		return yield result({
			success: true,
			files,
			projections,
			message: t(CnaiSearchAgent.UI.completed, { query: this.query, count: projections.length }),
		})
	}
}
