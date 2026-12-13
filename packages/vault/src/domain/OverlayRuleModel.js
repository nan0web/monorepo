import { Model } from '@nan0web/types'

/**
 * OverlayRuleModel - OverlayFS mount configuration with optional sync on umount.
 */
export class OverlayRuleModel extends Model {
	static lower = {
		help: 'Base read-only lower directory path',
		default: '',
	}
	static merged = {
		help: 'Merged target mount point path',
		default: '',
	}
	static syncExistingOnUmount = {
		help: 'Sync modified existing files back to lower directory on umount',
		default: false,
	}

	/**
	 * @param {Partial<OverlayRuleModel>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Base lower directory path */ this.lower
		/** @type {string} Merged target mount point */ this.merged
		/** @type {boolean} Sync existing files back on umount */ this.syncExistingOnUmount
	}
}
