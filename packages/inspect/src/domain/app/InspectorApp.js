import { ArchitectureAuditor } from './ArchitectureAuditor.js'
import { PhaseAuditor } from './PhaseAuditor.js'
import { HygieneAuditor } from './HygieneAuditor.js'
import { ExportAuditor } from './ExportAuditor.js'
import { DomainAuditor } from './DomainAuditor.js'
import { VerificationAuditor } from './VerificationAuditor.js'
import { CircularDependencyAuditor } from './CircularDependencyAuditor.js'
import { BuildWorkflowsApp } from './BuildWorkflowsApp.js'
import { ListAuditorsApp } from './ListAuditorsApp.js'
import { FastApiApp } from './FastApiApp.js'
import { InstallApp } from './InstallApp.js'
import { DoctorApp } from './DoctorApp.js'
import { ReleaseAuditor } from './ReleaseAuditor.js'
import { GateApp } from './GateApp.js'
import { ModelAsApp, show, result } from '@nan0web/ui'
import { SnapshotAuditor, OlmuiThemingAuditor } from '@nan0web/ui/inspect'
import { AuditorModel } from '../AuditorModel.js'
import { InspectConfig } from '../config/InspectConfig.js'

export class InspectorApp extends ModelAsApp {
	static alias = 'nan0inspect'
	static UI = {
		title: '🏗️ NaN0Web Inspector CLI',
		description: 'Zero-Hallucination Architecture Auditor for the NaN0Web ecosystem.',
		stepCapped: '[Step-Capped Validation] skipping auditor {alias} (capped by active session step)',
		unknownCommand: 'Unknown command: {command}',
	}

	static command = {
		type: ModelAsApp,
		help: 'Command to run (e.g. phase, hygiene, auditors, list, info, all)',
		options: [
			ArchitectureAuditor,
			SnapshotAuditor,
			OlmuiThemingAuditor,
			PhaseAuditor,
			HygieneAuditor,
			ExportAuditor,
			DomainAuditor,
			VerificationAuditor,
			CircularDependencyAuditor,
			BuildWorkflowsApp,
			ListAuditorsApp,
			FastApiApp,
			InstallApp,
			DoctorApp,
			ReleaseAuditor,
			GateApp,
		],
		default: ArchitectureAuditor,
		positional: true,
	}

	static dir = {
		type: 'string',
		help: 'Target directory',
		positional: true,
		default: '.',
	}

	static fix = {
		type: 'boolean',
		help: 'Automatically apply fixes',
		default: false,
	}

	/**
	 * @param {Partial<InspectorApp>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {AuditorModel | string} Auditor model or command alias */ this.command
		/** @type {string} Target directory */ this.dir
		/** @type {boolean} Automatically apply fixes */ this.fix
		/** @type {import('../index.js').LanguagePlatform} Language platform */ this.platform
		/** @type {InspectConfig} Injected inspect configuration */ this.config = data.config
	}

	/**
	 * Detects the project platform based on configuration files and loads InspectConfig.
	 */
	async init() {
		try {
			const path = await import('node:path')
			const { default: DBFS } = await import('@nan0web/db-fs')
			const targetAbs = path.resolve(process.cwd(), this.dir || '.')

			const isMemoryDb = this._.db && this._.db.predefined && this._.db.predefined.size > 0
			if (!isMemoryDb && this._.db && typeof this._.db.mount === 'function') {
				this._.db.mount('/', new DBFS({ cwd: process.cwd(), root: '', console: this._.db.console }))
				this._.db.mount('@app', new DBFS({ cwd: targetAbs, root: '', console: this._.db.console }))
				this._.db.mount(
					'@data',
					new DBFS({ cwd: targetAbs, root: 'data', console: this._.db.console })
				)
				this._.db.mount(
					'@docs',
					new DBFS({ cwd: targetAbs, root: 'docs', console: this._.db.console })
				)
				this._.db.mount(
					'@play',
					new DBFS({ cwd: targetAbs, root: 'play', console: this._.db.console })
				)
			}
		} catch (e) {
			// Ignore mount errors
		}
		if (this._.db && !this.config) {
			this.config = await InspectConfig.load(this._.db, this.dir || '.')
		}
		try {
			const targetDir = this.dir || '.'
			const hasPkg = await this._.db
				.statDocument(this._.db.resolveSync(targetDir, 'package.json'))
				.catch(() => null)
			if (hasPkg && (hasPkg.exists || hasPkg.isFile || hasPkg.size !== undefined)) {
				this.platform = 'js'
				return
			}
			const hasPy =
				(
					await this._.db
						.statDocument(this._.db.resolveSync(targetDir, 'requirements.txt'))
						.catch(() => null)
				)?.exists ||
				(
					await this._.db
						.statDocument(this._.db.resolveSync(targetDir, 'pyproject.toml'))
						.catch(() => null)
				)?.exists
			if (hasPy) {
				this.platform = 'python'
				return
			}
		} catch (e) {
			// Fallback to unknown
		}
		this.platform = 'unknown'
	}

	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		if (!this._.db) throw new Error('DB not found in context')

		const { t } = this._
		if (this.help) return yield* super.run()

		// 1. Ambiguity fix: if "command" is a string (positional) and it looks like a path/dir,
		// and it's not a known auditor alias, move it to "dir".
		const commandValue = /** @type {any} */ (this.command)
		let explicitSubcommandClass = null
		if (typeof commandValue === 'string') {
			let normalizedCmd = commandValue
			if (commandValue === 'architecture') {
				normalizedCmd = 'audit'
			} else if (commandValue === 'ls' || commandValue === 'auditors' || commandValue === 'info') {
				normalizedCmd = 'list'
			} else if (commandValue === 'outline') {
				normalizedCmd = 'api'
			}

			const aliases = (InspectorApp.command.options || []).map((o) => o.alias).filter(Boolean)
			const isAlias = aliases.includes(normalizedCmd)
			if (!isAlias) {
				// Treat as dir
				this.dir = commandValue
			} else {
				// It IS an alias, resolve it to a class
				explicitSubcommandClass = (InspectorApp.command.options || []).find(
					(o) => o.alias === normalizedCmd
				)
			}
		}

		await this.init()

		if (explicitSubcommandClass) {
			const isInfoTarget = commandValue === 'info' && this.dir && this.dir !== '.'
			this.command = new explicitSubcommandClass(
				{
					dir: isInfoTarget ? '.' : this.dir,
					path: isInfoTarget ? '.' : this.dir,
					config: this.config,
					...(commandValue === 'info' ? { detail: true } : {}),
					...(isInfoTarget ? { target: this.dir } : {}),
				},
				this._
			)
		} else if (typeof commandValue === 'string' && !explicitSubcommandClass) {
			this.command = new ArchitectureAuditor({ dir: this.dir, config: this.config }, this._)
		} else if (
			this.command &&
			typeof this.command === 'object' &&
			this.config &&
			!this.command.config
		) {
			this.command.config = this.config
		}

		// 2. Resolve platform-specific auditor class dynamically
		if (this.command) {
			const CurrentClass = /** @type {typeof AuditorModel} */ (this.command.constructor)
			const ActualClass = await ArchitectureAuditor.getAuditorClass(CurrentClass, this.platform)
			if (ActualClass && ActualClass !== CurrentClass) {
				this.command = new ActualClass(
					{ ...this.command, platform: this.platform, dir: this.dir, config: this.config },
					this._
				)
			} else if (this.config && !this.command.config) {
				this.command.config = this.config
			}
		}

		if (
			this.command &&
			typeof this.command.isCapped === 'function' &&
			(await this.command.isCapped())
		) {
			const alias =
				/** @type {any} */ (this.command.constructor).alias || this.command.constructor.name
			yield show(t(InspectorApp.UI.stepCapped, { alias }), 'info')
			return result({ ok: true, skipped: true })
		}

		if (!this.command || !(this.command instanceof ModelAsApp)) {
			yield show(t(InspectorApp.UI.unknownCommand, { command: this.command }), 'error')
			return result({ ok: false })
		}

		return yield* this.command.run()
	}
}
