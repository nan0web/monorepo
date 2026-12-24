import { ModelAsApp, render, result } from '@nan0web/ui'
import DBFS from '@nan0web/db-fs'

import { AgentsDocument, ModelsModel } from '@nan0web/cnai'
import { ChatSessionModel } from './ChatSessionModel.js'
import { StrategyApp } from '../strategy/AiStrategyModel.js'
import { StatsReportModel } from '../stats/StatsReportModel.js'
import { WorkflowApp } from '../workflow/WorkflowApp.js'
import { PipelineApp } from '../pipeline/PipelineApp.js'
import { StatsLogger } from '../../utils/StatsLogger.js'
import InspectorApp from '@nan0web/inspect/ui/cli'

const LOCAL_PROVIDERS = new Set(['local', 'ollama', 'lmstudio', 'llamacpp', 'vllm'])

/**
 * Computes privacy score (0–10) for an AI provider.
 * @param {string} provider
 * @returns {number}
 */
export function resolvePrivacyScore(provider) {
	const name = String(provider || '').toLowerCase()
	if (LOCAL_PROVIDERS.has(name)) return 10
	if (name === 'hetzner') return 9
	if (['mistral', 'cerebras', 'groq'].includes(name)) return 6
	if (['anthropic', 'openai', 'google', 'deepseek'].includes(name)) return 4
	if (name === 'openrouter') return 3
	return 2
}

/**
 * Aggregates canonical stats.jsonl records by `${modelId}@${provider}`.
 * @param {Array<Record<string, any>>} records
 * @returns {Map<string, { calls: number, totalTokens: number, avgSpeed: number, avgHallucinationRate: number, cost: number }>}
 */
export function aggregateLocalStats(records = []) {
	const buckets = new Map()
	for (const rec of records) {
		if (!rec?.modelId || !rec?.provider) continue
		const key = `${rec.modelId}@${rec.provider}`
		const b = buckets.get(key) || { calls: 0, totalTokens: 0, speedSum: 0, speedCount: 0, hrSum: 0, hrCount: 0, cost: 0 }
		b.calls++
		b.totalTokens += (rec.inputTokens || 0) + (rec.outputTokens || 0)
		if (typeof rec.speed === 'number' && rec.speed > 0) { b.speedSum += rec.speed; b.speedCount++ }
		if (typeof rec.hallucinationRate === 'number') { b.hrSum += rec.hallucinationRate; b.hrCount++ }
		b.cost += rec.cost || 0
		buckets.set(key, b)
	}
	const out = new Map()
	for (const [key, b] of buckets.entries()) {
		out.set(key, {
			calls: b.calls,
			totalTokens: b.totalTokens,
			avgSpeed: b.speedCount > 0 ? b.speedSum / b.speedCount : 0,
			avgHallucinationRate: b.hrCount > 0 ? b.hrSum / b.hrCount : 0,
			cost: b.cost,
		})
	}
	return out
}

function formatLocalColumn(stat) {
	if (!stat || !stat.calls) return '-'
	return `${stat.calls}c/${Math.round(stat.avgHallucinationRate * 100)}%`
}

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
		const cleanData = normalizeLlimoData(data)
		super(cleanData, options)
		/** @type {any} Command to execute */ this.command

		this.command = (typeof this.command === 'string' && this.command !== '') || !this.command
			? new ChatSessionModel(
				typeof this.command === 'string' && this.command !== ''
					? { ...cleanData, input: this.command, _positionals: cleanData._positionals || [] }
					: cleanData,
				{ ...options, parentPath: this._.parentPath }
			)
			: this.command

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
