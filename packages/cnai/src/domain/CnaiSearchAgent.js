import { Model } from '@nan0web/types'
import { progress, result } from '@nan0web/ui'

/**
 * CnaiSearchAgent — searches Golden Standards and workflows in NaN0Web Store.
 */
export class CnaiSearchAgent extends Model {
	static alias = 'cnai:search'

	static query = {
		help: 'Query for searching Golden Standards or Workflows',
		type: 'string',
	}

	static UI = {
		searching: 'Searching NaN0Web Store for: "{query}"...',
		pending: 'Vector DB / RAG implementation pending...',
		completed: "Search for '{query}' completed (Stub).",
	}

	/**
	 * @param {Partial<CnaiSearchAgent>} [data] Initial state
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Query for searching Golden Standards or Workflows */ this.query
	}

	/**
	 * Runs the search task.
	 * @returns {AsyncGenerator<any, any, any>}
	 */
	async *run() {
		const t = this._.t
		yield progress(t(CnaiSearchAgent.UI.searching, { query: this.query }))
		yield progress(t(CnaiSearchAgent.UI.pending))

		return yield result({
			success: true,
			files: {},
			message: t(CnaiSearchAgent.UI.completed, { query: this.query }),
		})
	}
}
