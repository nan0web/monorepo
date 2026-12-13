import { Model } from '@nan0web/types'
import { KdfConfigModel } from './KdfConfigModel.js'
import { BindRuleModel } from './BindRuleModel.js'
import { OverlayRuleModel } from './OverlayRuleModel.js'

/**
 * ContainerProfileModel - Declarative profile for encrypted container mounting.
 */
export class ContainerProfileModel extends Model {
	static name = {
		help: 'Neutral container profile name (e.g. work, docs, archive)',
		default: 'work',
	}
	static container = {
		help: 'Path to encrypted container .img file',
		default: '',
	}
	static size = {
		help: 'Container volume size for init (e.g. 2G)',
		default: '2G',
	}
	static mountPoint = {
		help: 'Mount point for decrypted container',
		default: '/mnt/work',
	}
	static hostRoot = {
		help: 'Host root directory for bind targets',
		default: '/mnt/host',
	}
	static kdf = {
		help: 'KDF configuration for key derivation',
		type: KdfConfigModel,
		default: new KdfConfigModel(),
	}
	static binds = {
		help: 'List of bind mount rules',
		type: [BindRuleModel],
		default: [],
	}
	static overlays = {
		help: 'List of OverlayFS mount rules',
		type: [OverlayRuleModel],
		default: [],
	}

	/**
	 * @param {Partial<ContainerProfileModel>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Neutral profile name */ this.name
		/** @type {string} Path to .img container */ this.container
		/** @type {string} Volume size for init */ this.size
		/** @type {string} Decrypted mount point */ this.mountPoint
		/** @type {string} Host root for binds */ this.hostRoot
		/** @type {KdfConfigModel} KDF config */
		this.kdf = this.kdf instanceof KdfConfigModel ? this.kdf : new KdfConfigModel(this.kdf || {})
		/** @type {BindRuleModel[]} Bind mount rules */
		this.binds = Array.isArray(this.binds)
			? this.binds.map((b) => (b instanceof BindRuleModel ? b : new BindRuleModel(b)))
			: []
		/** @type {OverlayRuleModel[]} OverlayFS rules */
		this.overlays = Array.isArray(this.overlays)
			? this.overlays.map((o) => (o instanceof OverlayRuleModel ? o : new OverlayRuleModel(o)))
			: []
	}
}
