import { Model } from '@nan0web/types'

/**
 * Structured retrospective report model (supports Markdown & JSON serialization).
 */
export class RetroReportModel extends Model {
	static hours = { type: 'number', default: 20, help: 'Lookback window in hours' }
	static days = { type: 'number', help: 'Lookback window in logical days' }
	static dayStartHour = { type: 'number', default: 4, help: 'Logical day start hour (0-23)' }
	static timeline = { type: 'array', default: [], help: 'Aggregated daily timeline' }
	static commits = { type: 'array', default: [], help: 'Collected git commits' }
	static dirtyRepos = { type: 'array', default: [], help: 'Repositories with uncommitted changes' }
	static modifiedFiles = { type: 'array', default: [], help: 'Files modified within the window' }
	static npmReleases = { type: 'array', default: [], help: 'Published npm packages in window' }
	static efficiency = { type: 'array', default: [], help: 'Daily E_day% efficiency metrics' }

	/**
	 * @param {Partial<RetroReportModel>} [data]
	 * @param {import('@nan0web/types').ModelOptions} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {number} */ this.hours
		/** @type {number|undefined} */ this.days
		/** @type {number} */ this.dayStartHour
		/** @type {Array<object>} */ this.timeline
		/** @type {Array<object>} */ this.commits
		/** @type {Array<object>} */ this.dirtyRepos
		/** @type {Array<object>} */ this.modifiedFiles
		/** @type {Array<object>} */ this.npmReleases
		/** @type {Array<object>} */ this.efficiency
	}
}
