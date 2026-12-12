import { ModelAsApp, show, result } from '@nan0web/ui'

/**
 * @typedef {import('@nan0web/ui').ModelAsAppOptions & { port?: { send: (msg: string) => Promise<void> } }} NotifyOptions
 */

/**
 * Extending ModelAsApp with custom injected port options ($port).
 */
export class NotifyApp extends ModelAsApp {
	static alias = 'notify'
	static UI = { sent: 'Sent: {message}' }
	static message = { help: 'Message to send', default: 'ping', positional: true }

	/**
	 * @param {Partial<NotifyApp>} [data={}]
	 * @param {Partial<NotifyOptions>} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Message to send */ this.message
		/** @type {{ send: (msg: string) => Promise<void> } | undefined} Injected port */
		this.$port = options.port
	}

	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const { t } = this._
		if (this.$port) await this.$port.send(this.message)
		yield show(t(NotifyApp.UI.sent, { message: this.message }), 'success')
		return result({ ok: true, message: this.message })
	}
}
