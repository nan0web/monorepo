import { Model } from '@nan0web/types'

export class BatchTaskModel extends Model {
	static id = {
		help: 'Task identifier',
		default: '',
		type: 'string',
	}

	static task = {
		help: 'Task command or type (e.g. cnai:refactor)',
		default: '',
		type: 'string',
	}

	static context = {
		help: 'Context parameters for the task',
		default: {},
		type: 'object',
	}

	/**
	 * @param {Partial<BatchTaskModel>} [data] Initial state
	 * @param {import('@nan0web/types').ModelOptions} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Task identifier */ this.id
		/** @type {string} Task command or type */ this.task
		/** @type {object} Context parameters for the task */ this.context
	}
}
