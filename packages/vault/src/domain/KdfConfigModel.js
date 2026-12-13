import { Model } from '@nan0web/types'

/**
 * KdfConfigModel - Key Derivation Function configuration for container keys.
 */
export class KdfConfigModel extends Model {
	static type = {
		help: 'KDF algorithm (argon2id)',
		default: 'argon2id',
	}
	static iterations = {
		help: 'Number of Argon2id time cost iterations',
		default: 4,
	}
	static memoryPow2 = {
		help: 'Memory cost as power of 2 in KiB (18 = 256 MB)',
		default: 18,
	}
	static parallelism = {
		help: 'Degree of parallelism (threads)',
		default: 2,
	}
	static salt = {
		help: 'Neutral salt identifier for key derivation',
		default: 'vault-cache-v1',
	}

	/**
	 * @param {Partial<KdfConfigModel>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} KDF algorithm */ this.type
		/** @type {number} Time cost iterations */ this.iterations
		/** @type {number} Memory cost power of 2 (KiB) */ this.memoryPow2
		/** @type {number} Parallelism factor */ this.parallelism
		/** @type {string} Neutral salt identifier */ this.salt
	}
}
