import { Model } from '@nan0web/types'

/**
 * MatrixNodeModel — Model-as-Schema representation of a semantic matrix node
 * loaded from `matrix/{ban,in}/**\/*.md`.
 */
export class MatrixNodeModel extends Model {
	static path = {
		help: 'Relative matrix node path without extension (e.g. "ban/gambling", "in/war")',
		default: '',
	}

	static polarity = {
		help: 'Node polarity: exclude (ban/*) or include (in/*)',
		default: 'include',
		options: ['exclude', 'include'],
	}

	static threshold = {
		help: 'Normalized similarity threshold u in [0, 1]',
		default: 0.35,
	}

	static weight = {
		help: 'Node ranking weight multiplier',
		default: 1,
	}

	static disabled = {
		help: 'Whether this matrix node is disabled during routing',
		type: 'boolean',
		default: false,
	}

	static prototypes = {
		help: 'Array of prototype entries { text, hash, vector }',
		default: [],
	}

	/**
	 * @param {Partial<MatrixNodeModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super({ prototypes: [], ...data }, options)
		/** @type {string} Relative matrix node path */ this.path
		/** @type {'exclude' | 'include'} Node polarity */ this.polarity
		/** @type {number} Similarity threshold */ this.threshold
		/** @type {number} Ranking weight */ this.weight
		/** @type {boolean} Disabled flag */ this.disabled
		/** @type {Array<{ text: string, hash: string, vector: number[] }>} Prototype entries */
		this.prototypes
	}
}
