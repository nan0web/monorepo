import { Model } from '@nan0web/types'

/**
 * EmbeddingProviderModel — base Model-as-Schema contract for embedding providers.
 * Subclasses implement `embedBatch(texts, opts)` to compute vector representations.
 */
export class EmbeddingProviderModel extends Model {
	static id = {
		help: 'Unique provider identifier (used for vector cache keys)',
		default: 'default',
	}

	static model = {
		help: 'Embedding model identifier',
		default: '',
	}

	static dimensions = {
		help: 'Output embedding vector dimensionality',
		default: 0,
	}

	/**
	 * @param {Partial<EmbeddingProviderModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Unique provider identifier */ this.id
		/** @type {string} Embedding model identifier */ this.model
		/** @type {number} Output embedding vector dimensionality */ this.dimensions
	}

	/**
	 * Computes embeddings for single or multiple inputs.
	 * @param {string | string[]} input
	 * @param {{ type?: 'query' | 'passage' }} [opts]
	 * @returns {Promise<number[] | number[][]>}
	 */
	async embed(input, opts) {
		const isArray = Array.isArray(input)
		const texts = isArray ? input : [input]
		const results = await this.embedBatch(texts, opts)
		return isArray ? results : results[0]
	}

	/**
	 * Computes embeddings for a batch of texts. Must be implemented by subclasses.
	 * @param {string[]} texts
	 * @param {{ type?: 'query' | 'passage' }} [opts]
	 * @returns {Promise<number[][]>}
	 */
	async embedBatch(texts, opts) {
		void texts
		void opts
		throw new Error('EmbeddingProviderModel.embedBatch() must be implemented by subclass')
	}
}
