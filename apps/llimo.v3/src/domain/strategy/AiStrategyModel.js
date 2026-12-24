import { ModelAsApp, show, result, ask } from '@nan0web/ui'
import DBFS from '@nan0web/db-fs'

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
	 * @returns {Promise<{ strategy: AiStrategyModel, source: string, isLocal: boolean }>}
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
			candidates.push({ db: new DBFS({ root: homeDir }), isLocal: false })
		}

		for (const candidate of candidates) {
			try {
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
					return { strategy: new AiStrategyModel(raw), source, isLocal: candidate.isLocal }
				}
			} catch {}
		}
		return { strategy: new AiStrategyModel(), source: 'defaults', isLocal: false }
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
	 * Save strategy configuration to database
	 * @param {any} db
	 * @returns {Promise<void>}
	 */
	async saveToDb(db) {
		await db.set('.agent/strategy', this.toPayload())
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

	/**
	 * @param {Partial<StrategyListModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {boolean} Show strategy source and extension guide */ this.verbose
	}

	async *run() {
		const { t, db } = /** @type {any} */ (this._)
		const { strategy, source, isLocal } = await AiStrategyModel.loadWithSource(db)
		const payload = strategy.toPayload()

		yield show(t(AiStrategyModel.UI.currentQueue), 'info')
		for (let i = 0; i < strategy.cascadeQueue.length; i++) {
			yield show(`  ${i + 1}. ${strategy.cascadeQueue[i]}`)
		}
		yield show(`  budgetLimitUsd: $${strategy.budgetLimitUsd}`)
		yield show(`  timeoutMs: ${strategy.timeoutMs}ms`)
		yield show(`  failoverLimit: ${strategy.failoverLimit}`)
		yield show(`  retryCount: ${strategy.retryCount}`)
		yield show(`  fallbackCodes: ${strategy.fallbackCodes.join(', ')}`)
		yield show(`  concurrencyLimit: ${strategy.concurrencyLimit}`)
		yield show(`  cachingMode: ${strategy.cachingMode}`)

		if (this.verbose) {
			const originMsg = isLocal ? AiStrategyModel.UI.loaded : AiStrategyModel.UI.loadedGlobal
			yield show(t(originMsg), 'info')
			yield show(t(AiStrategyModel.UI.sourceLabel).replace('{$source}', source), 'info')
			yield show(t(AiStrategyModel.UI.guideTitle), 'info')
			yield show(t(AiStrategyModel.UI.guideCommands))
			yield show(t(AiStrategyModel.UI.guideFile).replace('{$fields}', Object.keys(payload).join(', ')))
		}

		return result({ status: 'ok', strategy: payload, source, isLocal })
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
		const strategy = await AiStrategyModel.loadFromDb(db)

		let modelId = this.model
		if (!modelId) {
			const res = yield ask('model', StrategyAddModel.model)
			if (res.cancelled) return result({ status: 'cancelled' })
			modelId = String(res.value)
		}

		strategy.cascadeQueue.push(modelId)
		await strategy.saveToDb(db)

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
		const strategy = await AiStrategyModel.loadFromDb(db)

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
		await strategy.saveToDb(db)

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
		addOption: '+ Add model',
		saveOption: '✔ Save & Exit',
		cancelOption: '✖ Cancel',
		backOption: '← Back',
	}

	/**
	 * @param {Partial<StrategyEditModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
	}

	async *pickModel(ai, existing = []) {
		const { t } = /** @type {any} */ (this._)
		const map = typeof ai?.getModelsMap === 'function' ? ai.getModelsMap() : ai?.models
		const all = map instanceof Map ? [...map.keys()].filter((k) => !existing.includes(k)) : []
		if (all.length > 0) {
			const options = [...all.map((m) => ({ title: m, value: m })), { title: '✎ Custom model@provider...', value: '__manual__' }, { title: t(StrategyEditModel.UI.backOption), value: '' }]
			const picked = yield ask('select', { help: t(StrategyEditModel.UI.pickModelHelp), options, default: '' })
			if (picked?.cancelled || !picked?.value) return null
			if (picked.value !== '__manual__') return picked.value
		}
		const manual = yield ask('text', { help: t(StrategyEditModel.UI.manualModelHelp), default: '' })
		const val = String(manual?.value || '').trim()
		return !manual?.cancelled && val ? val : null
	}

	async *editItem(idx, strategy, ai) {
		const { t } = /** @type {any} */ (this._)
		const q = strategy.cascadeQueue
		const options = []
		if (idx > 0) options.push({ title: '↑ Move up', value: 'up' })
		if (idx < q.length - 1) options.push({ title: '↓ Move down', value: 'down' })
		options.push({ title: '⇄ Replace model', value: 'replace' }, { title: '✕ Remove', value: 'remove' }, { title: t(StrategyEditModel.UI.backOption), value: 'back' })
		const act = yield ask('select', { help: t(StrategyEditModel.UI.itemHelp, { model: q[idx] }), options, default: 'back' })
		if (act?.cancelled || !act?.value || act.value === 'back') return
		if (act.value === 'up' && idx > 0) [q[idx - 1], q[idx]] = [q[idx], q[idx - 1]]
		else if (act.value === 'down' && idx < q.length - 1) [q[idx + 1], q[idx]] = [q[idx], q[idx + 1]]
		else if (act.value === 'remove') q.splice(idx, 1)
		else if (act.value === 'replace') {
			const nextModel = yield* this.pickModel(ai, q)
			if (nextModel) q[idx] = nextModel
		}
	}

	async *run() {
		const { t, db, ai } = /** @type {any} */ (this._)
		const { strategy, source } = await AiStrategyModel.loadWithSource(db)
		const targetPath = source !== 'defaults' ? source : AiStrategyModel.resolveSourcePath(db, '.agent/strategy')
		yield show(t(StrategyEditModel.UI.configFile, { path: targetPath }), 'info')

		while (true) {
			const options = [
				...strategy.cascadeQueue.map((m, i) => ({ title: `${i + 1}. ${m}`, value: `item:${i}` })),
				{ title: t(StrategyEditModel.UI.addOption), value: 'add' },
				{ title: `⚙ skipValidate: ${strategy.skipValidate}`, value: 'toggleSkip' },
				{ title: `⚙ hallucinationAction: ${strategy.hallucinationAction}`, value: 'cycleAction' },
				{ title: t(StrategyEditModel.UI.saveOption), value: 'save' },
				{ title: t(StrategyEditModel.UI.cancelOption), value: 'cancel' },
			]
			const choice = yield ask('select', { help: t(StrategyEditModel.UI.menuHelp), options, default: 'save' })
			if (choice?.cancelled || choice?.value === 'cancel') {
				yield show(t(AiStrategyModel.UI.noChanges), 'info')
				return result({ status: 'cancelled' })
			}
			if (choice.value === 'save') {
				await strategy.saveToDb(db)
				yield show(t(AiStrategyModel.UI.saved), 'success')
				return result({ status: 'ok', strategy: strategy.toPayload() })
			}
			if (choice.value === 'toggleSkip') strategy.skipValidate = !strategy.skipValidate
			else if (choice.value === 'cycleAction') {
				const act = yield ask('select', {
					help: 'Select hallucinationAction:',
					options: ['retry_then_fallback', 'skip_to_next', 'abort'].map((v) => ({ title: v, value: v })),
					default: strategy.hallucinationAction,
				})
				if (!act?.cancelled && act?.value) strategy.hallucinationAction = act.value
			} else if (choice.value === 'add') {
				const model = yield* this.pickModel(ai, strategy.cascadeQueue)
				if (model) strategy.cascadeQueue.push(model)
			} else if (String(choice.value).startsWith('item:')) {
				yield* this.editItem(Number(choice.value.slice(5)), strategy, ai)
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
		if (this.command instanceof StrategyListModel && this.verbose && !this.command.verbose) {
			this.command.verbose = true
		}
	}

	async *run() {
		if (this.help || !this.command || typeof this.command.run !== 'function') {
			return yield* super.run()
		}
		return yield* this.command.run()
	}
}
