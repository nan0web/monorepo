import { Model } from '@nan0web/types'

/**
 * Valid semantic tones for verbose metric tokens.
 */
export const VERBOSE_TONES = ['muted', 'accent', 'thought', 'success', 'value', 'cost']

/**
 * VerboseToken — single formatted fragment within a VerboseMetric template.
 */
export class VerboseToken extends Model {
	static text = {
		help: 'Formatted token text',
		type: 'string',
		default: '',
	}
	static tone = {
		help: 'Semantic visual tone: muted | accent | thought | success | value | cost',
		type: 'string',
		options: VERBOSE_TONES,
		default: 'value',
	}

	/**
	 * Creates a VerboseToken instance.
	 * @param {Partial<VerboseToken>} [data] Initial token data
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Formatted token text */ this.text
		/** @type {string} Semantic visual tone */ this.tone
	}
}

/**
 * VerboseMetric — contract for structured template messages with typed visual tokens.
 */
export class VerboseMetric extends Model {
	static template = {
		help: 'Translated template string with {key} placeholders',
		type: 'string',
		default: '',
	}
	static tokens = {
		help: 'Named map of VerboseToken instances for placeholders',
		type: 'Record<string, VerboseToken>',
		default: () => ({}),
	}

	/**
	 * Creates a VerboseMetric instance.
	 * @param {Partial<VerboseMetric>} [data] Initial metric data
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Template string with {key} placeholders */ this.template
		/** @type {Record<string, VerboseToken>} Named token map */ this.tokens
	}
}
