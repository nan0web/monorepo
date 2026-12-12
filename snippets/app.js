import { ModelAsApp, progress, show, result } from '@nan0web/ui'

/**
 * OLMUI ModelAsApp command using injected $db without node:fs/node:path.
 */
export class SyncApp extends ModelAsApp {
	static alias = 'sync'
	static UI = {
		title: 'Sync Command',
		starting: 'Syncing {target}...',
		done: 'Synced {target}',
	}

	static target = {
		help: 'Target document key',
		default: 'index',
		positional: true,
	}

	/**
	 * @param {Partial<SyncApp>} [data={}]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Target document key */ this.target
	}

	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const { t } = this._
		yield progress(t(SyncApp.UI.starting, { target: this.target }))
		const doc = await this.$db.loadDocument(this.target, {})
		await this.$db.saveDocument(this.target, { ...doc, syncedAt: Date.now() })
		yield show(t(SyncApp.UI.done, { target: this.target }), 'success')
		return result({ ok: true, target: this.target })
	}
}
