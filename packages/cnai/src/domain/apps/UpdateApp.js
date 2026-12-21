import { ModelAsApp } from '@nan0web/ui'
import { InstallApp } from './InstallApp.js'

/**
 * UpdateApp — fetches latest workflows from remote repository and updates synced skills.
 */
export class UpdateApp extends ModelAsApp {
	static alias = 'update'

	static UI = {
		title: 'NaN0•Web AI Updater',
		description: 'Fetches latest workflows from GitHub and updates editor skills.',
	}

	static lang = {
		type: 'string',
		help: 'Target locale for workflows (e.g. uk, en)',
		alias: 'l',
		default: '',
	}

	static global = {
		type: 'boolean',
		help: 'Update skills globally in user home directory',
		alias: 'g',
		default: false,
	}

	static storeLegacy = {
		type: 'boolean',
		help: 'Keep legacy skills removed from the active source',
		default: false,
	}

	/**
	 * @param {Partial<UpdateApp>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Target locale */ this.lang
		/** @type {boolean} Global mode */ this.global
		/** @type {boolean} Keep legacy skills */ this.storeLegacy
		/** @type {typeof fetch | undefined} Injected fetch implementation */ this.$fetch =
			/** @type {any} */ (options).fetch
		/** @type {Record<string, string | undefined> | undefined} Injected environment variables */ this.$env =
			/** @type {any} */ (options).env
	}

	/**
	 * Runs remote workflow update via InstallApp.
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const installer = new InstallApp(
			{
				lang: this.lang,
				global: this.global,
				storeLegacy: this.storeLegacy,
				remote: true,
				mcp: false,
				skills: true,
				rules: true,
			},
			/** @type {any} */ ({
				...this._,
				db: this.$db,
				fetch: this.$fetch,
				env: this.$env,
			})
		)
		return yield* installer.run()
	}
}
