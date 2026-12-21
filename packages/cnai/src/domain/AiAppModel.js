import { ModelAsApp } from '@nan0web/ui-cli'
import { Model } from '@nan0web/types'
import { ask, show, result } from '@nan0web/ui'

import { IndexWorkspaceApp } from './IndexWorkspaceApp.js'
import { SyncWorkspaceApp } from './SyncWorkspaceApp.js'
import { StoreApp } from './StoreApp.js'
import { SearchSourcesIntent } from './SearchSourcesIntent.js'
import { GetSourceIntent } from './GetSourceIntent.js'
import { ShowIndexIntent } from './ShowIndexIntent.js'
import { ListIndexIntent } from './ListIndexIntent.js'
import { PipelineApp } from './PipelineApp.js'
import { CheckIntent } from './CheckIntent.js'
import { TaskIntent } from './TaskIntent.js'
import { InstallApp } from './InstallApp.js'
import { UpdateApp } from './UpdateApp.js'
import { ModelsModel } from './ModelsModel.js'

/**
 * AiAppModel — domain model for AI toolkit management (RAG, Indexing, MCP).
 */
export class AiAppModel extends ModelAsApp {
	static alias = 'nan0ai'
	static UI = {
		title: 'NaN0•Web AI Toolkit',
		emptyQuery: 'Search query cannot be empty.',
	}

	static command = {
		help: 'Command to execute',
		options: [
			IndexWorkspaceApp,
			SyncWorkspaceApp,
			StoreApp,
			SearchSourcesIntent,
			GetSourceIntent,
			ShowIndexIntent,
			ListIndexIntent,
			PipelineApp,
			CheckIntent,
			TaskIntent,
			InstallApp,
			UpdateApp,
			ModelsModel,
		],
		positional: true,
	}

	/**
	 * @param {Partial<AiAppModel>} [data] Initial state
	 * @param {import('@nan0web/ui').ModelAsAppOptions} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {InstanceType<typeof IndexWorkspaceApp> | InstanceType<typeof SyncWorkspaceApp> | InstanceType<typeof StoreApp> | SearchSourcesIntent | GetSourceIntent | TaskIntent} Command to execute */
		this.command
	}

	/**
	 * Main execution entry point for AiAppModel.
	 * Acts as a router, delegating execution to the appropriate subcommand (Executor).
	 * @returns {AsyncGenerator<any, any, any>}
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
			yield show(
				`Unknown command: "${this.command}". Run "${appName} --help" for available commands.`,
				'error'
			)
			return
		}

		// Pure polymorphic call. All sub-commands MUST implement run()
		if (typeof this.command.run === 'function') {
			yield* this.command.run()
		} else {
			yield show(`Command ${this.command.constructor.name} does not implement run()`, 'error')
		}
	}

	/**
	 * Internal search for RAG and programmatic usage.
	 * @param {number[] | Float32Array} vector
	 * @param {object} [opts]
	 * @returns {Promise<Array<any>>}
	 */
	async internalSearch(vector, opts = {}) {
		const { MarkdownIndexer } = await import('./MarkdownIndexer.js')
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
		return allResults.slice(0, opts.limit || 10)
	}
}
