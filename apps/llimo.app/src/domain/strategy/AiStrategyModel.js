import { ModelAsApp, show, render, result, ask, progress } from '@nan0web/ui'
import DBFS from '@nan0web/db-fs'
import { StatsLogger } from '../../utils/StatsLogger.js'
import { ensureModelsLoaded, isModelsCacheFresh } from '../../utils/ModelsCache.js'
import {
	aggregateLocalStats,
	resolveModelMetrics,
	summarizeStrategyMetrics,
	STRATEGY_TABLE_COLUMNS,
	STRATEGY_TABLE_ALIGNS,
} from '../../utils/ModelMetrics.js'

/**
 * AiStrategyModel — Model-as-Schema representing cascade, budgeting, failover options, and timeouts for LLiMo execution.
 *
 * @property {string[]} cascadeQueue Priority target queue of models to attempt.
 * @property {number} budgetLimitUsd Hard cost limit for this execution.
 * @property {number} timeoutMs Target model response timeout limit.
 * @property {number} failoverLimit Maximum cascade failovers allowed.
 * @property {number} retryCount Immediate transient error retry attempts before fallback.
 * @property {string[]} fallbackCodes Error codes triggering next fallback in cascade.
 * @property {number} concurrencyLimit Max number of parallel subagents.
 * @property {string} cachingMode Cache resolution strategy.
 * @property {number} maxHallucinationRate Max allowed Jaccard dissimilarity H_r for @validate.
 * @property {number} hallucinationMaxRetries Correction retries on the same model before fallback.
 * @property {string} hallucinationAction Policy when H_r exceeds threshold.
 * @property {boolean} skipValidate Whether to skip @validate presence check.
 */
export class AiStrategyModel extends ModelAsApp {
	static alias = 'strategy'

	static UI = {
		title: 'AI Strategy Configuration',
		loaded: 'Loaded strategy from .agent/strategy',
		loadedGlobal: 'No local strategy found, using global defaults as template',
		saved: 'Strategy saved',
		noChanges: 'No changes made',
		currentQueue: 'Current cascade queue:',
		added: 'Added model: {$model}',
		removed: 'Removed model: {$model}',
		notFound: 'Model not found in queue: {$model}',
		moved: 'Moved {$model} from position {$from} to {$to}',
		invalidPosition: 'Invalid position: {$pos} (queue has {$length} items)',
		sourceLabel: 'Source: {$source}',
		guideTitle: 'How to modify or extend strategy:',
		guideCommands: '  CLI: llimo3 strategy add <model@provider> | remove <model@provider> | edit',
		guideFile: '  File: .agent/strategy (fields: {$fields})',
	}

	static presets = {
		cheap: [
			'deepseek/deepseek-v4.1-flash-1214@openrouter',
			'Qwen/Qwen4-35B-A3B@hetzner',
			'openai/gpt-6-luna@openrouter',
			'zai-org/GLM-5.3@hetzner',
		],
		private: [
			'Qwen/Qwen4-35B-A3B@hetzner',
			'zai-org/GLM-5.3@hetzner',
		],
	}

	static cascadeQueue = {
		help: 'Priority target queue of models (array)',
		default: [
			'gpt-oss-120b@cerebras',
			'zai-glm-4.7@cerebras',
			'Qwen/Qwen4-35B-A3B@hetzner',
			'openai/gpt-5.4-nano@openrouter',
		],
		type: 'array',
	}

	static budgetLimitUsd = {
		help: 'Hard cost limit for this execution in USD',
		default: 2.00,
		type: 'number'
	}

	static timeoutMs = {
		help: 'Response timeout limit per model call in milliseconds',
		default: 60000,
		type: 'number'
	}

	static failoverLimit = {
		help: 'Maximum cascade failovers allowed',
		default: 3,
		type: 'number'
	}

	static retryCount = {
		help: 'Immediate error retries before next fallback',
		default: 1,
		type: 'number'
	}

	static fallbackCodes = {
		help: 'Error codes/triggers for fallback',
		default: ['429', '402', 'TIMEOUT', '503', 'error'],
		type: 'array'
	}

	static concurrencyLimit = {
		help: 'Max number of parallel subagents allowed',
		default: 1,
		type: 'number'
	}

	static cachingMode = {
		help: 'Cache resolution mode (none, memory, persist)',
		default: 'persist',
		type: 'string'
	}

	static maxHallucinationRate = {
		help: 'Max allowed Jaccard dissimilarity H_r threshold (0..1)',
		default: 0.05,
		type: 'number'
	}

	static hallucinationMaxRetries = {
		help: 'Retries on the same model when H_r exceeds threshold',
		default: 1,
		type: 'number'
	}

	static hallucinationAction = {
		help: 'Policy on H_r violation: defer | retry_then_fallback | skip_to_next | abort',
		default: 'defer',
		type: 'string'
	}

	static skipValidate = {
		help: 'Skip @validate presence check when true',
		default: false,
		type: 'boolean'
	}

	/**
	 * @param {Partial<AiStrategyModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {Record<string, string[]>} Preset strategy queues */ this.presets
		/** @type {string[]} Priority target queue of models */ this.cascadeQueue = [...(this.cascadeQueue || [])]
		/** @type {number} Hard cost limit for this execution in USD */ this.budgetLimitUsd
		/** @type {number} Response timeout limit per model call in milliseconds */ this.timeoutMs
		/** @type {number} Maximum cascade failovers allowed */ this.failoverLimit
		/** @type {number} Immediate error retries before next fallback */ this.retryCount
		/** @type {string[]} Error codes or triggers for fallback */ this.fallbackCodes = [...(this.fallbackCodes || [])]
		/** @type {number} Max number of parallel subagents allowed */ this.concurrencyLimit
		/** @type {string} Cache resolution mode */ this.cachingMode
		/** @type {number} Max allowed Jaccard dissimilarity H_r threshold */ this.maxHallucinationRate
		/** @type {number} Retries on the same model when H_r exceeds threshold */ this.hallucinationMaxRetries
		/** @type {string} Policy on H_r violation */ this.hallucinationAction
		/** @type {boolean} Skip @validate presence check when true */ this.skipValidate
	}

	/**
	 * Resolves display source path for a loaded strategy using db.location().
	 * @param {any} targetDb
	 * @param {string} relPath
	 * @returns {string}
	 */
	static resolveSourcePath(targetDb, relPath) {
		if (!targetDb || typeof targetDb.location !== 'function') return relPath
		return targetDb.location(relPath) || relPath
	}

	/**
	 * Load strategy via cascade: createRootUp('.agent/strategy') -> ~/.agent/strategy -> defaults.
	 * @param {any} db
	 * @returns {Promise<{ strategy: AiStrategyModel, source: string, isLocal: boolean, targetDb: any }>}
	 */
	static async loadWithSource(db) {
		const relPath = '.agent/strategy'
		const candidates = []
		if (db) {
			if (typeof db.createRootUp === 'function') {
				try {
					const startDir = typeof db.location === 'function' ? db.location('') : db.cwd
					const upDb = await db.createRootUp(relPath, startDir)
					if (upDb && upDb.cwd) {
						candidates.push({ db: new DBFS({ cwd: upDb.cwd, root: '' }), isLocal: true })
					}
					if (upDb) candidates.push({ db: upDb, isLocal: true })
				} catch {}
			}
			candidates.push({ db, isLocal: true })
		}
		const homeDir = process.env.HOME || process.env.USERPROFILE
		if (homeDir && process.env.NODE_ENV !== 'test') {
			candidates.push({ db: new DBFS({ cwd: homeDir, root: '' }), isLocal: false })
		}

		for (const candidate of candidates) {
			try {
				if (typeof candidate.db.connect === 'function' && !candidate.db.connected) {
					await candidate.db.connect()
				}
				const raw = await candidate.db.fetch(relPath)
				if (raw && typeof raw === 'object') {
					const loc = AiStrategyModel.resolveSourcePath(candidate.db, relPath)
					let source = loc
					if (loc && loc !== relPath) {
						try {
							const { realpath } = await import('node:fs/promises')
							source = await realpath(loc)
						} catch {}
					}
					let activeRaw = raw
					let activeSource = source
					let activeRel = relPath
					try {
						const cur = await candidate.db.fetch('.agent/strategy.current.nan0')
						if (cur?.active) {
							const named = await candidate.db.fetch(`.agent/strategy.${cur.active}.nan0`)
							if (named && typeof named === 'object') {
								activeRaw = named
								activeRel = `.agent/strategy.${cur.active}`
								activeSource = AiStrategyModel.resolveSourcePath(candidate.db, activeRel)
							}
						}
					} catch {}
					return { strategy: new AiStrategyModel(activeRaw), source: activeSource, isLocal: candidate.isLocal, targetDb: candidate.db, relPath: activeRel }
				}
			} catch {}
		}
		return { strategy: new AiStrategyModel(), source: 'defaults', isLocal: false, targetDb: db }
	}

	/**
	 * Load strategy from database
	 * @param {any} db
	 * @returns {Promise<AiStrategyModel>}
	 */
	static async loadFromDb(db) {
		const { strategy } = await AiStrategyModel.loadWithSource(db)
		return strategy
	}

	/**
	 * Lists available strategy files in `.agent` directory (default + named `strategy.<name>`).
	 * @param {any} db
	 * @returns {Promise<Array<{ name: string, relPath: string, isDefault: boolean }>>}
	 */
	static async listStrategies(db) {
		if (!db || typeof db.listDir !== 'function') return []
		let entries = []
		try {
			entries = await db.listDir('.agent')
		} catch {
			return []
		}
		const seen = new Map()
		for (const entry of entries) {
			const base = String(entry?.name || entry?.path || '').split('/').pop() || ''
			const stem = base.replace(/\.(nan0|ya?ml|json)$/i, '')
			if (stem === 'strategy') {
				seen.set('.agent/strategy', { name: 'default', relPath: '.agent/strategy', isDefault: true })
			} else if (stem.startsWith('strategy.') && stem.length > 'strategy.'.length) {
				const name = stem.slice('strategy.'.length)
				if (name === 'current' || name === 'backup') continue
				const relPath = `.agent/${stem}`
				seen.set(relPath, { name, relPath, isDefault: false })
			}
		}
		return Array.from(seen.values()).sort((a, b) => (a.isDefault ? -1 : b.isDefault ? 1 : a.name.localeCompare(b.name)))
	}

	/**
	 * Save strategy configuration to database
	 * @param {any} db
	 * @param {string} [relPath]
	 * @returns {Promise<void>}
	 */
	async saveToDb(db, relPath = '.agent/strategy') {
		const targetPath = relPath.startsWith('.agent/') ? relPath : `.agent/strategy.${relPath}`
		const docPath = targetPath.includes('.agent/strategy.') && !/\.(nan0|ya?ml|json)$/i.test(targetPath)
			? `${targetPath}.nan0`
			: targetPath
		const payload = this.toPayload()
		if (typeof db?.saveDocument === 'function') {
			await db.saveDocument(docPath, payload)
		} else {
			await db.set(docPath, payload)
		}
	}

	/**
	 * Get serializable payload for persistence.
	 * @returns {Record<string, any>}
	 */
	toPayload() {
		return {
			cascadeQueue: this.cascadeQueue,
			budgetLimitUsd: this.budgetLimitUsd,
			timeoutMs: this.timeoutMs,
			failoverLimit: this.failoverLimit,
			retryCount: this.retryCount,
			fallbackCodes: this.fallbackCodes,
			concurrencyLimit: this.concurrencyLimit,
			cachingMode: this.cachingMode,
			maxHallucinationRate: this.maxHallucinationRate,
			hallucinationMaxRetries: this.hallucinationMaxRetries,
			hallucinationAction: this.hallucinationAction,
			skipValidate: this.skipValidate,
		}
	}
}

/**
 * StrategyListModel — Read-only display of current strategy.
 */
export class StrategyListModel extends ModelAsApp {
	static alias = 'list'

	static verbose = {
		help: 'Show strategy source and extension guide',
		type: 'boolean',
		default: false,
	}

	static refreshModels = {
		help: 'Force refresh models cache from remote providers',
		type: 'boolean',
		default: false,
	}

	/**
	 * @param {Partial<StrategyListModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {boolean} Show strategy source and extension guide */ this.verbose
		/** @type {boolean} Force refresh models cache */ this.refreshModels
	}

	async *run() {
		const { t, db, ai, statsBaseDir } = /** @type {any} */ (this._)
		const { strategy, source, isLocal } = await AiStrategyModel.loadWithSource(db)
		const payload = strategy.toPayload()
		try {
			await ensureModelsLoaded(ai, db, { forceRefresh: Boolean(this.refreshModels) })
		} catch {}
		const stats = aggregateLocalStats(await StatsLogger.readAll(statsBaseDir))
		const resolved = strategy.cascadeQueue.map((m, i) => resolveModelMetrics(m, ai, stats, i))
		const rows = resolved.map((r) => r.row)
		const queueDetails = resolved.map((r) => r.detail)

		yield show(t(AiStrategyModel.UI.currentQueue), 'info')
		yield render('Table', {
			columns: STRATEGY_TABLE_COLUMNS,
			aligns: STRATEGY_TABLE_ALIGNS,
			data: rows,
			interactive: false,
		})
		yield show(`  budgetLimitUsd: $${strategy.budgetLimitUsd}`)
		yield show(`  timeoutMs: ${strategy.timeoutMs}ms`)
		yield show(`  failoverLimit: ${strategy.failoverLimit}`)
		yield show(`  retryCount: ${strategy.retryCount}`)
		yield show(`  fallbackCodes: ${strategy.fallbackCodes.join(', ')}`)
		yield show(`  concurrencyLimit: ${strategy.concurrencyLimit}`)
		yield show(`  cachingMode: ${strategy.cachingMode}`)
		yield show(`  maxHallucinationRate: ${strategy.maxHallucinationRate}`)
		yield show(`  hallucinationMaxRetries: ${strategy.hallucinationMaxRetries}`)
		yield show(`  hallucinationAction: ${strategy.hallucinationAction}`)
		yield show(`  skipValidate: ${strategy.skipValidate}`)

		if (this.verbose) {
			const originMsg = isLocal ? AiStrategyModel.UI.loaded : AiStrategyModel.UI.loadedGlobal
			yield show(t(originMsg), 'info')
			yield show(t(AiStrategyModel.UI.sourceLabel).replace('{$source}', source), 'info')
			yield show(t(AiStrategyModel.UI.guideTitle), 'info')
			yield show(t(AiStrategyModel.UI.guideCommands))
			yield show(t(AiStrategyModel.UI.guideFile).replace('{$fields}', Object.keys(payload).join(', ')))
		}

		return result({ status: 'ok', strategy: payload, queueDetails, source, isLocal })
	}
}

/**
 * StrategyAddModel — Add a model to the cascade queue.
 */
export class StrategyAddModel extends ModelAsApp {
	static alias = 'add'

	static model = {
		help: 'Model ID to add (e.g. gpt-oss-120b@cerebras)',
		default: '',
		positional: true,
	}

	/**
	 * @param {Partial<StrategyAddModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Model ID to add */ this.model
	}

	async *run() {
		const { t, db } = /** @type {any} */ (this._)
		const { strategy, targetDb } = await AiStrategyModel.loadWithSource(db)

		let modelId = this.model
		if (!modelId) {
			const res = yield ask('model', StrategyAddModel.model)
			if (res.cancelled) return result({ status: 'cancelled' })
			modelId = String(res.value)
		}

		strategy.cascadeQueue.push(modelId)
		await strategy.saveToDb(targetDb || db)

		yield show(t(AiStrategyModel.UI.added, { $model: modelId }), 'success')
		return result({ status: 'ok', queue: strategy.cascadeQueue })
	}
}

/**
 * StrategyRemoveModel — Remove a model from the cascade queue.
 */
export class StrategyRemoveModel extends ModelAsApp {
	static alias = 'remove'

	static model = {
		help: 'Model ID to remove',
		default: '',
		positional: true,
	}

	/**
	 * @param {Partial<StrategyRemoveModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Model ID to remove */ this.model
	}

	async *run() {
		const { t, db } = /** @type {any} */ (this._)
		const { strategy, targetDb } = await AiStrategyModel.loadWithSource(db)

		let modelId = this.model
		if (!modelId) {
			const res = yield ask('model', {
				help: 'Select model to remove',
				options: strategy.cascadeQueue.map((m, i) => ({ value: m, label: `${i + 1}. ${m}` }))
			})
			if (res.cancelled) return result({ status: 'cancelled' })
			modelId = String(res.value)
		}

		const idx = strategy.cascadeQueue.indexOf(modelId)
		if (idx === -1) {
			yield show(t(AiStrategyModel.UI.notFound, { $model: modelId }), 'error')
			return result({ status: 'error' })
		}

		strategy.cascadeQueue.splice(idx, 1)
		await strategy.saveToDb(targetDb || db)

		yield show(t(AiStrategyModel.UI.removed, { $model: modelId }), 'success')
		return result({ status: 'ok', queue: strategy.cascadeQueue })
	}
}

/**
 * StrategyEditModel — Interactive select-based editing of the strategy queue and settings.
 */
export class StrategyEditModel extends ModelAsApp {
	static alias = 'edit'
	static UI = {
		configFile: 'Config file: {path}',
		menuHelp: 'AI Strategy Configuration (select item to edit):',
		itemHelp: 'Action for {model}:',
		pickModelHelp: 'Select model@provider:',
		manualModelHelp: 'Enter model@provider:',
		selectStrategyHelp: 'Select strategy to edit:',
		saveAsHelp: 'Enter strategy name (saved as .agent/strategy.<name>.nan0):',
		savedAs: 'Saved strategy as {$path}',
		loadingModels: 'Loading available models...',
		setDefaultOption: '★ Set as default',
		setDefaultDone: 'Active strategy cursor set to {$name}',
		addOption: '+ Add model',
		saveOption: '✔ Save & Exit',
		saveAsOption: '↓ Save as...',
		cancelOption: '✖ Cancel',
		backOption: '← Back',
	}

	static refreshModels = {
		help: 'Force refresh models cache from remote providers',
		type: 'boolean',
		default: false,
	}

	/**
	 * @param {Partial<StrategyEditModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {boolean} Force refresh models cache */ this.refreshModels
	}

	async *pickModel(ai, existing = []) {
		const { t, db, statsBaseDir } = /** @type {any} */ (this._)
		try {
			await ensureModelsLoaded(ai, db, { forceRefresh: false })
		} catch {}
		const map = typeof ai?.getModelsMap === 'function' ? ai.getModelsMap() : ai?.models
		const all = map instanceof Map ? [...map.keys()].filter((k) => !existing.includes(k)) : []
		if (all.length > 0) {
			const stats = aggregateLocalStats(await StatsLogger.readAll(statsBaseDir))
			const columns = STRATEGY_TABLE_COLUMNS.filter((c) => c !== '#').map((key) => ({ key, label: key }))
			const options = [
				...all.map((m, i) => ({ ...resolveModelMetrics(m, ai, stats, i).row, value: m })),
				{ title: '✎ Custom model@provider...', value: '__manual__', isAction: true },
				{ title: t(StrategyEditModel.UI.backOption), value: '', isAction: true },
			]
			const picked = yield ask('model', {
				hint: 'table-select',
				help: t(StrategyEditModel.UI.pickModelHelp),
				title: t(StrategyEditModel.UI.pickModelHelp),
				columns,
				options,
				default: '',
			})
			if (picked?.cancelled || !picked?.value) return null
			if (picked.value !== '__manual__') return picked.value
		}
		const manual = yield ask('text', { help: t(StrategyEditModel.UI.manualModelHelp), default: '' })
		const val = String(manual?.value || '').trim()
		return !manual?.cancelled && val ? val : null
	}

	/**
	 * Formats aligned model queue rows and column header for select menu.
	 * @param {string[]} queue
	 * @param {any} ai
	 * @param {Map<string, any>} stats
	 * @returns {{ header: string, items: Array<{ title: string, value: string }> }}
	 */
	static formatQueueMenuItems(queue, ai, stats) {
		if (!queue.length) return { header: '', items: [] }
		const cols = ['#', 'MODEL', 'CONTEXT', 'IN/OUT', 'SPEED', 'LOCAL', 'PRIV']
		const records = queue.map((m, i) => {
			const { row } = resolveModelMetrics(m, ai, stats, i)
			return [
				String(i + 1),
				m,
				String(row.CONTEXT),
				`${row['IN $1/M']}/${row['OUT $1/M']}`,
				`${row['SPEED T/s']} T/s`,
				String(row.LOCAL),
				String(row.PRIV),
			]
		})
		const widths = cols.map((h, c) => Math.max(h.length, ...records.map((r) => r[c].length)))
		const fmt = (cells) => [
			cells[0].padStart(widths[0]),
			cells[1].padEnd(widths[1]),
			...cells.slice(2).map((v, k) => v.padStart(widths[k + 2])),
		].join(' │ ')
		return {
			header: `    ${fmt(cols)}`,
			items: records.map((r, i) => ({ title: fmt(r), value: `item:${i}` })),
		}
	}

	async *editItem(idx, strategy, ai) {
		const { t } = /** @type {any} */ (this._)
		const q = strategy.cascadeQueue
		const options = []
		if (idx > 0) options.push({ title: '↑ Move up', value: 'up' })
		if (idx < q.length - 1) options.push({ title: '↓ Move down', value: 'down' })
		if (q.length > 1) options.push({ title: '⇅ Move to position...', value: 'move' })
		options.push({ title: '⇄ Replace model', value: 'replace' }, { title: '✕ Remove', value: 'remove' }, { title: t(StrategyEditModel.UI.backOption), value: 'back' })
		const act = yield ask('select', { help: t(StrategyEditModel.UI.itemHelp, { model: q[idx] }), options, default: 'back' })
		if (act?.cancelled || !act?.value || act.value === 'back') return `item:${idx}`
		if (act.value === 'up' && idx > 0) {
			[q[idx - 1], q[idx]] = [q[idx], q[idx - 1]]
			return `item:${idx - 1}`
		}
		if (act.value === 'down' && idx < q.length - 1) {
			[q[idx + 1], q[idx]] = [q[idx], q[idx + 1]]
			return `item:${idx + 1}`
		}
		if (act.value === 'move') {
			const posRes = yield ask('text', { help: `Move to position (1-${q.length}):`, default: String(idx + 1) })
			const pos = Number.parseInt(String(posRes?.value || ''), 10)
			if (!posRes?.cancelled && Number.isInteger(pos) && pos >= 1 && pos <= q.length) {
				const [item] = q.splice(idx, 1)
				q.splice(pos - 1, 0, item)
				return `item:${pos - 1}`
			}
		} else if (act.value === 'remove') {
			q.splice(idx, 1)
			return q.length > 0 ? `item:${Math.min(idx, q.length - 1)}` : 'add'
		} else if (act.value === 'replace') {
			const nextModel = yield* this.pickModel(ai, q)
			if (nextModel) q[idx] = nextModel
		}
		return `item:${idx}`
	}

	async *selectActiveStrategy(db, currentStrategy, currentSource, currentRelPath = '.agent/strategy', ai = null) {
		const { t } = /** @type {any} */ (this._)
		const strategies = await AiStrategyModel.listStrategies(db)
		if (strategies.length <= 1) {
			return { strategy: currentStrategy, source: currentSource, relPath: currentRelPath }
		}
		const options = []
		for (const s of strategies) {
			let raw = await db.fetch(s.relPath).catch(() => null)
			if ((!raw || typeof raw !== 'object') && !/\.(nan0|ya?ml|json)$/i.test(s.relPath)) {
				raw = await db.fetch(`${s.relPath}.nan0`).catch(() => null)
			}
			const queue = Array.isArray(raw?.cascadeQueue) ? raw.cascadeQueue : []
			const summary = summarizeStrategyMetrics(queue, ai)
			const suffix = summary.label ? ` — [${summary.label}]` : ''
			options.push({
				title: `${s.relPath === currentRelPath ? '★ ' : '  '}${s.name} (${s.relPath})${suffix}`,
				value: s.relPath,
			})
		}
		const activeIdx = Math.max(0, strategies.findIndex((s) => s.relPath === currentRelPath))
		const picked = yield ask('strategy', {
			help: t(StrategyEditModel.UI.selectStrategyHelp),
			options,
			initial: activeIdx,
		})
		if (picked?.cancelled || !picked?.value) {
			return { strategy: currentStrategy, source: currentSource, relPath: currentRelPath }
		}
		const relPath = String(picked.value)
		let raw = await db.fetch(relPath)
		if ((!raw || typeof raw !== 'object') && !/\.(nan0|ya?ml|json)$/i.test(relPath)) {
			raw = await db.fetch(`${relPath}.nan0`)
		}
		const loaded = raw && typeof raw === 'object' ? new AiStrategyModel(raw) : currentStrategy
		return { strategy: loaded, source: AiStrategyModel.resolveSourcePath(db, relPath), relPath }
	}

	async *run() {
		const { t, db, ai, statsBaseDir } = /** @type {any} */ (this._)
		const baseLoad = await AiStrategyModel.loadWithSource(db)
		const activeDb = baseLoad.targetDb || db
		const needsNetwork = Boolean(this.refreshModels) || !(await isModelsCacheFresh(activeDb))
		if (needsNetwork && typeof ai?.refreshModels === 'function') {
			yield progress(t(StrategyEditModel.UI.loadingModels), 0, { clear: true })
		}
		try {
			await ensureModelsLoaded(ai, activeDb, { forceRefresh: Boolean(this.refreshModels) })
		} catch {}
		const { strategy, source, relPath } = yield* this.selectActiveStrategy(activeDb, baseLoad.strategy, baseLoad.source, baseLoad.relPath, ai)
		const targetPath = source !== 'defaults' ? source : AiStrategyModel.resolveSourcePath(activeDb, relPath)
		yield show(t(StrategyEditModel.UI.configFile, { path: targetPath }), 'info')
		const stats = aggregateLocalStats(await StatsLogger.readAll(statsBaseDir))
		const numericFields = ['budgetLimitUsd', 'timeoutMs', 'failoverLimit', 'retryCount', 'concurrencyLimit', 'maxHallucinationRate', 'hallucinationMaxRetries']
		let lastFocusValue = null
		let headerShown = false

		while (true) {
			const { header, items } = StrategyEditModel.formatQueueMenuItems(strategy.cascadeQueue, ai, stats)
			if (header && !headerShown) {
				yield show(header, 'info')
				headerShown = true
			}
			const options = [
				...items,
				{ title: t(StrategyEditModel.UI.addOption), value: 'add' },
				{ title: `${strategy.skipValidate ? '☑' : '☐'} skipValidate: ${strategy.skipValidate}`, value: 'toggleSkip' },
				{ title: `⚙ hallucinationAction: ${strategy.hallucinationAction}`, value: 'cycleAction' },
				{ title: `⚙ cachingMode: ${strategy.cachingMode}`, value: 'cycleCaching' },
				...numericFields.map((f) => ({ title: `⚙ ${f}: ${strategy[f]}`, value: `num:${f}` })),
				{ title: `⚙ fallbackCodes: ${strategy.fallbackCodes.join(', ')}`, value: 'editFallback' },
				...(relPath !== '.agent/strategy' ? [{ title: t(StrategyEditModel.UI.setDefaultOption), value: 'setDefault' }] : []),
				{ title: t(StrategyEditModel.UI.saveAsOption), value: 'saveAs' },
				{ title: t(StrategyEditModel.UI.saveOption), value: 'save' },
				{ title: t(StrategyEditModel.UI.cancelOption), value: 'cancel' },
			]
			const focusIdx = lastFocusValue ? Math.max(0, options.findIndex((o) => o.value === lastFocusValue)) : 0
			const choice = yield ask('select', { help: t(StrategyEditModel.UI.menuHelp), options, initial: focusIdx })
			if (choice?.cancelled || choice?.value === 'cancel') {
				yield show(t(AiStrategyModel.UI.noChanges), 'info')
				return result({ status: 'cancelled' })
			}
			lastFocusValue = choice.value
			if (choice.value === 'save') {
				await strategy.saveToDb(activeDb, relPath)
				yield show(t(AiStrategyModel.UI.saved), 'success')
				return result({ status: 'ok', strategy: strategy.toPayload() })
			}
			if (choice.value === 'setDefault') {
				const activeName = relPath.startsWith('.agent/strategy.') ? relPath.slice('.agent/strategy.'.length) : 'default'
				await activeDb.saveDocument('.agent/strategy.current.nan0', { active: activeName })
				yield show(t(StrategyEditModel.UI.setDefaultDone, { $name: activeName }), 'success')
				return result({ status: 'ok', active: activeName, strategy: strategy.toPayload() })
			}
			if (choice.value === 'saveAs') {
				const nameRes = yield ask('text', { help: t(StrategyEditModel.UI.saveAsHelp), default: '' })
				const cleanName = String(nameRes?.value || '').trim().replace(/[^a-zA-Z0-9_-]/g, '')
				if (!nameRes?.cancelled && cleanName) {
					const namedPath = `.agent/strategy.${cleanName}`
					await strategy.saveToDb(activeDb, namedPath)
					yield show(t(StrategyEditModel.UI.savedAs, { $path: `${namedPath}.nan0` }), 'success')
					return result({ status: 'ok', name: cleanName, strategy: strategy.toPayload() })
				}
			} else if (choice.value === 'toggleSkip') strategy.skipValidate = !strategy.skipValidate
			else if (choice.value === 'cycleAction') {
				const act = yield ask('select', {
					help: 'Select hallucinationAction:',
					options: ['defer', 'retry_then_fallback', 'skip_to_next', 'abort'].map((v) => ({ title: v, value: v })),
					initial: ['defer', 'retry_then_fallback', 'skip_to_next', 'abort'].indexOf(strategy.hallucinationAction),
				})
				if (!act?.cancelled && act?.value) strategy.hallucinationAction = act.value
			} else if (choice.value === 'cycleCaching') {
				const act = yield ask('select', {
					help: 'Select cachingMode:',
					options: ['none', 'memory', 'persist'].map((v) => ({ title: v, value: v })),
					initial: ['none', 'memory', 'persist'].indexOf(strategy.cachingMode),
				})
				if (!act?.cancelled && act?.value) strategy.cachingMode = act.value
			} else if (String(choice.value).startsWith('num:')) {
				const field = String(choice.value).slice(4)
				const res = yield ask('text', { help: `Enter ${field}:`, default: String(strategy[field]) })
				const num = Number(res?.value)
				if (!res?.cancelled && !Number.isNaN(num)) strategy[field] = num
			} else if (choice.value === 'editFallback') {
				const res = yield ask('text', { help: 'Enter fallbackCodes (comma-separated):', default: strategy.fallbackCodes.join(', ') })
				if (!res?.cancelled && res?.value !== undefined) {
					strategy.fallbackCodes = String(res.value).split(',').map((s) => s.trim()).filter(Boolean)
				}
			} else if (choice.value === 'add') {
				const model = yield* this.pickModel(ai, strategy.cascadeQueue)
				if (model) strategy.cascadeQueue.push(model)
			} else if (String(choice.value).startsWith('item:')) {
				lastFocusValue = yield* this.editItem(Number(choice.value.slice(5)), strategy, ai)
			}
		}
	}
}

/**
 * StrategyApp — Nested app for strategy subcommands.
 */
export class StrategyApp extends ModelAsApp {
	static alias = 'strategy'
	static UI = {
		title: 'AI Strategy Management',
	}

	static verbose = {
		help: 'Show strategy source and extension guide',
		type: 'boolean',
		default: false,
	}

	static refreshModels = {
		help: 'Force refresh models cache from remote providers',
		type: 'boolean',
		default: false,
	}

	static command = {
		help: 'Strategy subcommand to run',
		options: [
			StrategyListModel,
			StrategyRemoveModel,
			StrategyAddModel,
			StrategyEditModel,
		],
		positional: true,
		default: StrategyListModel,
	}

	/**
	 * @param {Partial<StrategyApp> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {any} Strategy subcommand to run */ this.command
		/** @type {boolean} Show strategy source and extension guide */ this.verbose
		/** @type {boolean} Force refresh models cache */ this.refreshModels
		if (this.command instanceof StrategyListModel && this.verbose && !this.command.verbose) {
			this.command.verbose = true
		}
		if (
			(this.command instanceof StrategyListModel || this.command instanceof StrategyEditModel) &&
			this.refreshModels &&
			!this.command.refreshModels
		) {
			this.command.refreshModels = true
		}
	}

	async *run() {
		if (this.help || !this.command || typeof this.command.run !== 'function') {
			return yield* super.run()
		}
		return yield* this.command.run()
	}
}
