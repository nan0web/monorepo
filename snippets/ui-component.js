import { LitElement, html } from 'lit'
import { Model } from '@nan0web/types'

export class BadgeModel extends Model {
	static UI = { ok: 'OK', paused: 'Paused' }
	static active = { help: 'Badge active state', default: true }
	/** @param {Partial<BadgeModel>} [data] @param {Partial<import('@nan0web/types').ModelOptions>} [options] */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {boolean} Badge active state */ this.active
	}
	toggle() { this.active = !this.active }
}

/**
 * Model-backed Lit web component with i18n and action delegation.
 */
export class StatusBadge extends LitElement {
	static properties = { model: { type: Object } }
	constructor() {
		super()
		this.model = new BadgeModel()
	}
	onToggle() { this.model.toggle(); this.requestUpdate() }
	render() {
		const { t } = this.model._
		const label = t(this.model.active ? BadgeModel.UI.ok : BadgeModel.UI.paused)
		return html`<button @click=${this.onToggle}>${label}</button>`
	}
}
customElements.define('status-badge', StatusBadge)
