import { ModelAsApp, result } from '@nan0web/ui'
import DBFS from '@nan0web/db-fs'

import { AgentsDocument, ModelsModel } from '@nan0web/cnai'
import { ChatSessionModel } from './ChatSessionModel.js'
import { StrategyApp } from '../strategy/AiStrategyModel.js'
import { StatsReportModel } from '../stats/StatsReportModel.js'
import { WorkflowApp } from '../workflow/WorkflowApp.js'
import { PipelineApp } from '../pipeline/PipelineApp.js'
import InspectorApp from '@nan0web/inspect/ui/cli'

/**
 * LlimoApp — main domain model as app for llimo.v3
 */
export class LlimoApp extends ModelAsApp {
	static alias = 'llimo.v3'
	static UI = {
		title: 'llimo.v3: Advanced OLMUI LLM Agent',
	}

	static command = {
		help: 'Command to execute',
		options: [
			ChatSessionModel,
			ModelsModel,
			AgentsDocument,
			StrategyApp,
			StatsReportModel,
			WorkflowApp,
			PipelineApp,
			InspectorApp,
		],
		positional: true,
		default: ChatSessionModel,
	}

	/**
	 * @param {Partial<LlimoApp>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		const cleanData = /** @type {any} */ ({ ...data })

		if (typeof cleanData.command === 'string' && cleanData.command !== '') {
			const parts = cleanData.command.trim().split(/\s+/)
			const firstWord = parts[0]
			const knownAliases = (LlimoApp.command.options || []).map(o => o.alias).filter(Boolean)

			if (knownAliases.includes(firstWord)) {
				cleanData.command = firstWord
				const extraPos = parts.slice(1)
				cleanData._positionals = [...extraPos, ...(cleanData._positionals || [])]
			}
		}

		super(cleanData, options)
		/** @type {any} */ this.command

		if (typeof this.command === 'string' && this.command !== '') {
			const chatData = {
				...cleanData,
				input: this.command,
				_positionals: cleanData._positionals || []
			}
			this.command = new ChatSessionModel(chatData, { ...options, parentPath: this._.parentPath })
		} else if (!this.command) {
			this.command = new ChatSessionModel(cleanData, { ...options, parentPath: this._.parentPath })
		}

		if (this._.db && !this._.db.mounts.has("@chat")) {
			try {
				this._.db.mount("@chat", new DBFS({ cwd: "chat" }))
			} catch (e) {
				// Ignore if already mounted or sealed
			}
		}
	}

	async *run() {
		if (this.help || !this.command || typeof this.command.run !== 'function') {
			return yield* super.run()
		}
		if (this.command instanceof ModelsModel && !this.command._.modelProvider && this._.ai) {
			const ai = this._.ai
			const getMap = () => (typeof ai.getModelsMap === 'function' ? ai.getModelsMap() : ai.models)
			this.command._.modelProvider = {
				async getAll(opts = {}) {
					const current = getMap()
					if ((opts.noCache || !current?.size) && typeof ai.refreshModels === 'function') {
						await ai.refreshModels()
					}
					const refreshed = getMap()
					return refreshed instanceof Map ? refreshed : new Map()
				},
			}
		}
		return yield* this.command.run()
	}
}
