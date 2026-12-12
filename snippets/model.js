import { Model } from '@nan0web/types'

/** @typedef {'low' | 'medium' | 'high'} TaskPriority */

/**
 * Domain model example following Model-as-Schema v2.
 */
export class TaskModel extends Model {
	static UI = {
		errorTitleRequired: 'Title is required',
	}

	static title = {
		help: 'Short task title',
		type: 'string',
		default: '',
		validate: (v) => Boolean(String(v).trim()) || TaskModel.UI.errorTitleRequired,
	}

	static priority = {
		help: 'Execution priority',
		/** @type {TaskPriority[]} */
		options: ['low', 'medium', 'high'],
		/** @type {TaskPriority} */
		default: 'medium',
	}

	/**
	 * @param {Partial<TaskModel>} [data={}]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Short task title */ this.title
		/** @type {TaskPriority} Execution priority */ this.priority
	}
}
