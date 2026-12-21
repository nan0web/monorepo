import { Model } from '@nan0web/types'

export class WorkspaceInspectorModel extends Model {
	static name = {
		help: 'Inspector name',
		default: '',
		type: 'string',
	}

	static type = {
		help: 'Inspector type (e.g. deterministic or generic)',
		default: 'deterministic',
		type: 'string',
	}

	static command = {
		help: 'Command to run this inspector',
		default: '',
		type: 'string',
	}

	/**
	 * @param {Partial<WorkspaceInspectorModel>} [data] Initial state
	 * @param {import('@nan0web/types').ModelOptions} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Inspector name */ this.name
		/** @type {string} Inspector type */ this.type
		/** @type {string} Command to run this inspector */ this.command
	}
}
