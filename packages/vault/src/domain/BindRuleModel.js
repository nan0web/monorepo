import { Model } from '@nan0web/types'

/**
 * BindRuleModel - Bind mount mapping between decrypted container and host root.
 */
export class BindRuleModel extends Model {
	static from = {
		help: 'Relative path inside decrypted mountPoint',
		default: '',
	}
	static to = {
		help: 'Relative path inside hostRoot (defaults to `from`)',
		default: '',
	}

	/**
	 * @param {Partial<BindRuleModel>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Relative source path inside mountPoint */ this.from
		/** @type {string} Relative target path inside hostRoot */ this.to
		if (!this.to && this.from) {
			this.to = this.from
		}
	}
}
