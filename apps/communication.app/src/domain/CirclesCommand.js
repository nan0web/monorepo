import { ModelAsApp, show, result } from '@nan0web/ui'
import { FractalContactBookModel } from './FractalContactBookModel.js'

/**
 * Subcommand: Manage data-driven we/ circles in $db config.
 */
export class CirclesCommand extends ModelAsApp {
	static alias = 'circles'
	static UI = {
		listed: 'Configured circles: {circles}',
		added: 'Added circle "{circle}". Active: {circles}',
		removed: 'Removed circle "{circle}". Active: {circles}',
		updated: 'Updated circles: {circles}',
	}
	static action = {
		help: 'Action to execute (list, add, remove, set)',
		options: ['list', 'add', 'remove', 'set'],
		positional: true,
		default: 'list',
	}
	static circle = { help: 'Circle name for add/remove action', default: '' }
	static circles = { help: 'Comma-separated circles for set action', default: '' }

	/**
	 * @param {Partial<CirclesCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Action to execute */ this.action
		/** @type {string} Circle name */ this.circle
		/** @type {string} Comma-separated circles */ this.circles
	}

	async *run() {
		const book = new FractalContactBookModel({}, { db: this.$db })
		const act = String(this.action || 'list').toLowerCase()
		if (act === 'add') {
			const res = await book.addCircle(this.circle)
			yield show(this._.t(CirclesCommand.UI.added, { circle: res.circle, circles: res.circles.join(', ') }), 'success')
			return result({ ok: true, ...res })
		}
		if (act === 'remove') {
			const res = await book.removeCircle(this.circle)
			yield show(this._.t(CirclesCommand.UI.removed, { circle: res.circle, circles: res.circles.join(', ') }), 'success')
			return result({ ok: true, ...res })
		}
		if (act === 'set') {
			const circles = await book.setCircles(this.circles)
			yield show(this._.t(CirclesCommand.UI.updated, { circles: circles.join(', ') }), 'success')
			return result({ ok: true, circles })
		}
		const circles = await book.resolveCircles()
		yield show(this._.t(CirclesCommand.UI.listed, { circles: circles.join(', ') }), 'info')
		return result({ ok: true, circles })
	}
}
