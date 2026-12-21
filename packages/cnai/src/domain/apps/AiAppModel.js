import { ModelAsApp } from '@nan0web/ui-cli'
import { ask, show } from '@nan0web/ui'

import { IndexWorkspaceApp } from './IndexWorkspaceApp.js'
import { SyncWorkspaceApp } from './SyncWorkspaceApp.js'
import { StoreApp } from './StoreApp.js'
import { SearchSourcesIntent } from '../intents/SearchSourcesIntent.js'
import { RefsIntent } from '../intents/RefsIntent.js'
import { GetSourceIntent } from '../intents/GetSourceIntent.js'
import { ShowIndexIntent } from '../intents/ShowIndexIntent.js'
import { ListIndexIntent } from '../intents/ListIndexIntent.js'
import { PipelineApp } from './PipelineApp.js'
import { CheckIntent } from '../intents/CheckIntent.js'
import { TaskIntent } from '../intents/TaskIntent.js'
import { InstallApp } from './InstallApp.js'
import { UpdateApp } from './UpdateApp.js'
import { ModelsModel } from '../core/ModelsModel.js'
import { AgentsDocument } from '../agents/AgentsDocument.js'

/**
 * Replaces `{key}` placeholders in a UI template string.
 * @param {string} template Template string
 * @param {Record<string, string>} params Substitution values
 * @returns {string} Formatted message
 */
function formatTemplate(template, params) {
	return String(template || '').replace(/\{(\w+)\}/g, (_, k) =>
		params[k] !== undefined ? String(params[k]) : `{${k}}`
	)
}

/**
 * AiAppModel — domain model for AI toolkit management (RAG, Indexing, MCP).
 */
export class AiAppModel extends ModelAsApp {
	static alias = 'nan0ai'
	static UI = {
		title: 'NaN0•Web AI Toolkit',
		emptyQuery: 'Search query cannot be empty.',
		unknownCommand: 'Unknown command: "{command}". Run "{appName} --help" for available commands.',
		missingRun: 'Command {name} does not implement run()',
	}

	static command = {
		help: 'Command to execute',
		options: [
			IndexWorkspaceApp,
			SyncWorkspaceApp,
			StoreApp,
			SearchSourcesIntent,
			RefsIntent,
			GetSourceIntent,
			ShowIndexIntent,
			ListIndexIntent,
			PipelineApp,
			CheckIntent,
			TaskIntent,
			InstallApp,
			UpdateApp,
			ModelsModel,
			AgentsDocument,
		],
		positional: true,
	}

	/**
	 * Creates a new AiAppModel instance.
	 * @param {Partial<AiAppModel>} [data] Initial state
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {any} Selected subcommand instance or string */ this.command
	}

	/**
	 * Main execution entry point for AiAppModel.
	 * Acts as a router, delegating execution to the appropriate subcommand.
	 * @returns {AsyncGenerator<any, any, any>} Intent stream
	 */
	async *run() {
		if (this.help || !this.command) {
			const content = this.generateHelp()
			if (this.raw) {
				yield show(content, 'info', /** @type {any} */ ({ format: 'markdown', raw: true }))
				return
			}
			const title = /** @type {any} */ (this.constructor).UI?.title || 'Help'
			yield ask('help', { content, title: `${title} Help`, hint: 'content-viewer' })
			return
		}

		if (typeof this.command === 'string') {
			const appName =
				/** @type {any} */ (this._).appName ||
				/** @type {any} */ (this.constructor).alias ||
				'nan0ai'
			const msg = formatTemplate(AiAppModel.UI.unknownCommand, { command: this.command, appName })
			yield show(msg, 'error')
			return
		}

		if (typeof this.command.run === 'function') {
			yield* this.command.run()
		} else {
			const msg = formatTemplate(AiAppModel.UI.missingRun, { name: this.command.constructor.name })
			yield show(msg, 'error')
		}
	}

	/**
	 * Internal search for RAG and programmatic usage.
	 * @param {number[] | Float32Array} vector Embedding vector
	 * @param {object} [opts] Search options
	 * @returns {Promise<Array<any>>} Ranked search results
	 */
	async internalSearch(vector, opts = {}) {
		const { MarkdownIndexer } = await import('../index/MarkdownIndexer.js')
		const scopes = ['docs', 'source']
		let allResults = []

		for (const scope of scopes) {
			const indexer = new MarkdownIndexer({ scope: /** @type {any} */ (scope) }, { ...this._ })
			const searchGen = indexer.search(/** @type {any} */ (vector), opts)
			for await (const it of searchGen) {
				if (it.type === 'result') {
					allResults.push(it.data)
				}
			}
		}

		allResults.sort((a, b) => a.score - b.score)
		return allResults.slice(0, /** @type {any} */ (opts).limit || 10)
	}
}
