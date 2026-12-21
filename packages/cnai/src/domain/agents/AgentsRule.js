import { Model } from '@nan0web/types'

/**
 * Valid hierarchy layer identifiers for cascading AGENTS.md documents.
 */
export const AGENT_LAYERS = ['', 'L0', 'L1', 'L2', 'L3', 'L4']

/**
 * Validates that a layer value belongs to AGENT_LAYERS.
 * @param {string} value Layer identifier to validate
 * @returns {boolean} True when value is valid
 */
export function validateAgentLayer(value) {
	return AGENT_LAYERS.includes(String(value ?? ''))
}

/**
 * AgentsRule — represents a single H2 rule parsed from an AGENTS.md layer.
 */
export class AgentsRule extends Model {
	static key = {
		help: 'Primary functional #tag or "unknown"',
		type: 'string',
		default: 'unknown',
	}
	static title = {
		help: 'Clean heading title without tags',
		type: 'string',
		default: '',
	}
	static tags = {
		help: 'Normalized heading tags',
		type: 'string[]',
		default: [],
	}
	static role = {
		help: 'Target prompt role (system or user)',
		type: 'string',
		options: ['system', 'user'],
		default: 'system',
	}
	static mode = {
		help: 'Merge mode (replace or append)',
		type: 'string',
		options: ['replace', 'append'],
		default: 'replace',
	}
	static content = {
		help: 'Rule body markdown content',
		type: 'string',
		default: '',
	}
	static source = {
		help: 'Source AGENTS.md path',
		type: 'string',
		default: '',
	}
	static layer = {
		help: 'Hierarchy layer (L0..L4)',
		type: 'string',
		options: AGENT_LAYERS,
		validate: validateAgentLayer,
		default: '',
	}

	/**
	 * Creates a new AgentsRule instance.
	 * @param {Partial<AgentsRule>} [data] Initial rule data
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Primary functional #tag or "unknown" */ this.key
		/** @type {string} Clean heading title without tags */ this.title
		/** @type {string[]} Normalized heading tags */ this.tags
		/** @type {'system' | 'user'} Target prompt role */ this.role
		/** @type {'replace' | 'append'} Merge mode for cascading layers */ this.mode
		/** @type {string} Rule body markdown content */ this.content
		/** @type {string} Source AGENTS.md path */ this.source
		/** @type {string} Hierarchy layer identifier (L0..L4) */ this.layer
	}
}
