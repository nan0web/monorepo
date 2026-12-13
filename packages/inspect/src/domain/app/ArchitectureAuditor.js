import { show, progress, result, render, log } from '@nan0web/ui'
import { SnapshotAuditor } from '@nan0web/ui/inspect'

import { AuditorModel } from '../AuditorModel.js'
import { InspectConfig } from '../config/InspectConfig.js'
import { PhaseAuditor } from './PhaseAuditor.js'
import { HygieneAuditor } from './HygieneAuditor.js'
import { ExportAuditor } from './ExportAuditor.js'
import { DomainAuditor } from './DomainAuditor.js'
import { VerificationAuditor } from './VerificationAuditor.js'
import { CircularDependencyAuditor } from './CircularDependencyAuditor.js'
import { JsAuditorDiscovery } from './js/JsAuditorDiscovery.js'

/**
 * ArchitectureAuditor — Orchestrates the full architectural audit pipeline.
 */
class ArchitectureAuditor extends AuditorModel {
	static alias = 'audit'
	static UI = {
		title: '🏗️ Architecture Auditor',
		description: 'Full Inspector Pipeline — analyzes package architecture for compliance.',
		icon: '🏗️',
		db_unavailable: 'DB not available',
		error_audit: 'Audit {name} failed',
		error_auditor_class_alias: 'Auditor class [{name}] has no alias',
		error_external_auditors: 'Error with the external auditor while importing',
		ok: 'OK',
		fail: 'FAIL',
		crashed: 'Crashed',
		done: 'Done',
		issues_found: 'Issues found',
		starting: 'Starting Architecture Audit in {dir}...',
		scan_failed: 'Audit scan failed: {error}',
	}

	static skip = {
		help: 'Auditors to skip from all (comma-separated names or aliases)',
		type: 'string',
		default: 'provendocs',
	}

	static command = {
		help: 'Audit architecture of a project',
		options: [
			PhaseAuditor,
			HygieneAuditor,
			ExportAuditor,
			DomainAuditor,
			VerificationAuditor,
			CircularDependencyAuditor,
			SnapshotAuditor,
		],
		default: null,
	}

	static timeout = {
		help: 'Timeout for the audit operations in ms',
		type: 'number',
		default: 30_000,
	}

	/**
	 * @param {Partial<ArchitectureAuditor>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Auditors to skip */ this.skip
		/** @type {typeof AuditorModel | null} Current command */ this.command
		/** @type {number} Timeout for audit */ this.timeout
		/** @type {InspectConfig} Injected inspect configuration */ this.config = data.config
	}

	/**
	 * @param {string | typeof AuditorModel} key
	 * @param {import('../AuditorModel.js').LanguagePlatform} [platform='js']
	 * @returns {Promise<typeof AuditorModel | undefined>}
	 */
	static async getAuditorClass(key, platform = 'js') {
		let OriginalClass = undefined
		if ('string' !== typeof key && key.prototype instanceof AuditorModel) {
			OriginalClass = key
			key = String(key.alias)
		}
		key = String(key)
		const prefix = platform === 'js' ? 'Js' : 'Py'
		const name = key === 'exports' ? 'Export' : key.charAt(0).toUpperCase() + key.slice(1)
		const path = `./${platform}/${prefix}${name}Auditor.js`

		try {
			const mod = await import(path)
			const className = `${prefix}${name}Auditor`
			return mod[className] || OriginalClass
		} catch {
			return OriginalClass
		}
	}

	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const { db, t } = this._
		if (!db) {
			throw new Error(ArchitectureAuditor.UI.db_unavailable)
		}

		const dir = this.dir
		await this.init()

		if (!this.config) {
			this.config = await InspectConfig.load(db, dir || '.')
		}

		yield progress(t(ArchitectureAuditor.UI.starting, { dir }))

		const scores = {}
		let overallSuccess = true

		const discovery = new JsAuditorDiscovery({ dir }, this._)
		let externalAuditors = new Set()
		try {
			externalAuditors = await discovery.discover(dir)
		} catch (/** @type {any} */ err) {
			yield show(t(ArchitectureAuditor.UI.error_external_auditors), 'error')
			yield log('debug', String(err))
		}
		const allAuditors = new Set([
			...(ArchitectureAuditor.command.options || []),
			...externalAuditors,
		])

		const configInclude = Array.isArray(this.config?.include) ? this.config.include : []
		const includeAliases = configInclude.map((s) => String(s).trim().toLowerCase()).filter(Boolean)

		const configSkip =
			typeof this.config?.getSkippedAliases === 'function'
				? this.config.getSkippedAliases()
				: Array.isArray(this.config?.skip)
					? this.config.skip
					: Object.keys(this.config?.skip || {})
		const skipAliases = [
			...(this.skip || '').split(',').map((s) => s.trim().toLowerCase()),
			...configSkip.map((s) => String(s).trim().toLowerCase()),
		].filter(Boolean)

		/**
		 * @typedef {Object} AuditorConfig
		 * @property {string} key Auditor alias or name.
		 * @property {string} title Auditor UI title.
		 * @property {typeof AuditorModel} Class Auditor class.
		 * @property {string} subDir Sub-directory of the auditor package.
		 */
		/**
		 * @type {AuditorConfig[]}
		 */
		const auditorsConfig = []
		for (const AuditorClass of allAuditors) {
			/** @type {string} */
			const key = String(AuditorClass.alias ?? '')
			if (!key) {
				yield show(
					t(ArchitectureAuditor.UI.error_auditor_class_alias, { name: AuditorClass.name }),
					'warn'
				)
				continue
			}
			const lowerKey = key.toLowerCase()
			if (key === 'provendocs' || key === 'audit') continue

			// If include whitelist is defined, run strictly auditors that match include
			if (includeAliases.length > 0) {
				if (!includeAliases.includes(lowerKey)) continue
			} else if (skipAliases.includes(lowerKey)) {
				continue
			}

			let subDir = dir
			let ActualClass = await ArchitectureAuditor.getAuditorClass(AuditorClass, this.platform)
			if (!ActualClass) continue
			auditorsConfig.push({
				key,
				title: ActualClass?.['UI']?.['title'] || ActualClass?.name,
				Class: ActualClass,
				subDir,
			})
		}

		// Sequential execution for maximum stability and clean output
		for (const config of auditorsConfig) {
			const { _, ...data } = this
			let extraAuditorOptions = {}
			if (this.config?.modules && this.config.modules[config.key]) {
				extraAuditorOptions = { ...this.config.modules[config.key] }
			} else if (config.key === 'snapshots' && this.config?.snapshots) {
				extraAuditorOptions = { ...this.config.snapshots }
			} else if (config.key === 'theming' && this.config?.theming) {
				extraAuditorOptions = { ...this.config.theming }
			}
			const auditor = new config.Class(
				{ ...data, ...extraAuditorOptions, dir: config.subDir, config: this.config },
				_
			)

			if (await auditor.isCapped()) {
				yield show(
					`[Step-Capped Validation] skipping auditor ${config.key} (capped by active session step)`,
					'info'
				)
				scores[config.key] = { ok: true, skipped: true }
				continue
			}

			const gen = auditor.run()
			try {
				let lastStep = null
				let resValue = null

				let lastProgress = null
				while (true) {
					// Add a safety timeout for each step of the auditor
					const stepPromise = gen.next()
					let timerId
					const timeoutPromise = new Promise((_, reject) => {
						timerId = setTimeout(
							() => reject(new Error(`Auditor ${config.key} timed out`)),
							this.timeout
						)
					})

					try {
						const { done, value } = await Promise.race([stepPromise, timeoutPromise])

						if (done) {
							resValue = value
							break
						}
						lastStep = value
						if (value?.type === 'progress') {
							const msg = value.message || ''
							const title = `[${config.key}] ${String(msg).replace(/\.+$/, '')}`
							if (title === lastProgress) continue
							lastProgress = title
							value.message = title
						}
						yield value
					} finally {
						clearTimeout(timerId)
					}
				}

				const data = resValue?.data || resValue || { ok: true }
				scores[config.key] = data
				const isOk = data.ok !== undefined ? data.ok : data.success
				if (isOk === false) overallSuccess = false

				// Ensure progress is cleared after each auditor
				if (lastStep?.type === 'progress') {
					yield progress('')
				}
			} catch (e) {
				const error = e instanceof Error ? e : new Error(String(e))
				yield render('Alert', {
					title: t(ArchitectureAuditor.UI.error_audit, { name: config.key }),
					children: error.message,
					variant: 'error',
				})
				scores[config.key] = { ok: false, crashed: true, error: error.message }
				overallSuccess = false
				yield progress('')
			}
		}

		// Build Summary Table
		const totalCount = Object.keys(scores).length
		const passedCount = Object.values(scores).filter((s) =>
			s.ok !== undefined ? s.ok : s.success
		).length
		const pct = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 100

		const allErrors = Object.entries(scores).flatMap(([key, s]) =>
			(Array.isArray(s.errors) ? s.errors : []).map((e) => ({ auditor: key, ...e }))
		)

		const formattedErrors = allErrors.map((err) => {
			const loc = err.line
				? `${err.file || err.check || '?'}:${err.line}`
				: `${err.file || err.check || '?'}:1`
			const rule = err.check || err.auditor || 'architecture'
			const fix = err.suggestion || err.error || ''
			return `${loc} | ${rule} | ${fix}`
		})

		for (const line of formattedErrors) {
			yield show(line, 'error')
		}

		const summaryRows = auditorsConfig.map((config) => {
			const score = scores[config.key] || { ok: false }
			const isOk = score.ok !== undefined ? score.ok : score.success
			const status = isOk ? 'OK' : 'FAIL'
			const details = score.crashed ? 'Crashed' : isOk ? 'Done' : 'Issues found'
			return `| ${config.title} | ${status} | ${details} |`
		})

		const summaryMd = [
			`# ${t(ArchitectureAuditor.UI.title)}`,
			'',
			'| Auditor | Status | Details |',
			'| :--- | :--- | :--- |',
			...summaryRows,
		].join('\n')

		yield progress(t(ArchitectureAuditor.UI.done), 1, { stop: 'success' })
		yield render('Markdown', { content: summaryMd })
		return result(
			{
				ok: overallSuccess,
				success: overallSuccess,
				score: pct,
				metrics: { passed: passedCount, total: totalCount, pct },
				...scores,
				errors: allErrors,
				formattedErrors,
			},
			overallSuccess
		)
	}
}

export { ArchitectureAuditor }
