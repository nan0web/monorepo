import { ModelAsApp, render, result } from '@nan0web/ui'
import DBFS from '@nan0web/db-fs'

import { AgentsDocument, ModelsModel } from '@nan0web/cnai'
import { ChatSessionModel } from './ChatSessionModel.js'
import { StrategyApp } from '../strategy/AiStrategyModel.js'
import { StatsReportModel } from '../stats/StatsReportModel.js'
import { WorkflowApp } from '../workflow/WorkflowApp.js'
import { PipelineApp } from '../pipeline/PipelineApp.js'
import { PackCommand, UnpackCommand } from '../pack/PackCommands.js'
import { StatsLogger } from '../../utils/StatsLogger.js'
import { ensureModelsLoaded } from '../../utils/ModelsCache.js'
import { resolvePrivacyScore, aggregateLocalStats, formatLocalColumn } from '../../utils/ModelMetrics.js'
import InspectorApp from '@nan0web/inspect/ui/cli'

export { resolvePrivacyScore, aggregateLocalStats, formatLocalColumn }

function normalizeLlimoData(data) {
	const cleanData = /** @type {any} */ ({ ...data })
	if (typeof cleanData.command === 'string' && cleanData.command !== '') {
		const parts = cleanData.command.trim().split(/\s+/)
		const firstWord = parts[0]
		const knownAliases = (LlimoApp.command.options || []).map(o => o.alias).filter(Boolean)
		if (knownAliases.includes(firstWord)) {
			cleanData.command = firstWord
			cleanData._positionals = [...parts.slice(1), ...(cleanData._positionals || [])]
		}
	}
	return cleanData
}

/**
 * LlimoApp — main domain model as app for llimo.v3
 */
export class LlimoApp extends ModelAsApp {
	static alias = 'llimo'
	static UI = {
		title: 'LLiMo: Advanced OLMUI LLM Agent',
	}

	static refreshModels = {
		help: 'Force refresh models cache from remote providers',
		type: 'boolean',
		default: false,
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
			PackCommand,
			UnpackCommand,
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
		const cleanData = normalizeLlimoData(data)
		super(cleanData, options)
		/** @type {any} Command to execute */ this.command
		/** @type {boolean} Force refresh models cache */ this.refreshModels

		this.command = (typeof this.command === 'string' && this.command !== '') || !this.command
			? new ChatSessionModel(
				typeof this.command === 'string' && this.command !== ''
					? { ...cleanData, input: this.command, _positionals: cleanData._positionals || [] }
					: cleanData,
				{ ...options, parentPath: this._.parentPath }
			)
			: this.command

		if (this.refreshModels && this.command && 'refreshModels' in this.command && !this.command.refreshModels) {
			this.command.refreshModels = true
		}

		if (this._.db && !this._.db.mounts.has("@chat")) {
			try {
				this._.db.mount("@chat", new DBFS({ cwd: "chat" }))
			} catch (e) {
				// Ignore if already mounted or sealed
			}
		}
	}

	async *runModels() {
		if (!this.command._.modelProvider && this._.ai) {
			const ai = this._.ai
			const db = this._.db
			const forceRefresh = Boolean(this.refreshModels || this.command?.refreshModels)
			const getMap = () => (typeof ai.getModelsMap === 'function' ? ai.getModelsMap() : ai.models)
			this.command._.modelProvider = {
				async getAll(opts = {}) {
					await ensureModelsLoaded(ai, db, { forceRefresh: Boolean(opts.noCache || forceRefresh) })
					const refreshed = getMap()
					return refreshed instanceof Map ? refreshed : new Map()
				},
			}
		}
		const stats = aggregateLocalStats(await StatsLogger.readAll(/** @type {any} */ (this._).statsBaseDir))
		for await (const intent of this.command.run()) {
			if (intent?.type === 'render' && intent.component === 'Table' && intent.props?.data) {
				const columns = Array.isArray(intent.props.columns) && intent.props.columns.length
					? [...intent.props.columns, 'LOCAL', 'PRIV']
					: []
				const aligns = Array.isArray(intent.props.aligns)
					? [...intent.props.aligns, 'right', 'right']
					: undefined
				const data = intent.props.data.map((row) => ({
					...row,
					LOCAL: formatLocalColumn(stats.get(`${row.MODEL}@${row.PROVIDER}`)),
					PRIV: String(resolvePrivacyScore(row.PROVIDER)),
				}))
				yield render('Table', { ...intent.props, columns, ...(aligns ? { aligns } : {}), data })
				continue
			}
			if (intent?.type === 'result' && Array.isArray(intent.data)) {
				const enriched = intent.data.map((row) => ({
					...row,
					local: stats.get(`${row.id}@${row.provider}`) || null,
					privacy: resolvePrivacyScore(row.provider),
				}))
				yield result(enriched, intent.raw)
				continue
			}
			yield intent
		}
	}

	async *run() {
		if (this.help || !this.command || typeof this.command.run !== 'function') {
			return yield* super.run()
		}
		if (this.command instanceof ModelsModel) {
			return yield* this.runModels()
		}
		return yield* this.command.run()
	}
}
