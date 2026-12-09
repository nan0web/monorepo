import { ModelError } from '@nan0web/types'
import { ModelAsApp } from '@nan0web/ui'

/** @type {readonly string[]} */
const DAY_ONE_FILES = [
	'i/README.md',
	'we/7i/family/todo.md',
	'we/inbox/README.md',
	'env/home/shopping.md',
]

/**
 * Converts soulId like "soul:yaro" into safe filename slug "soul-yaro".
 * @param {string} soulId
 * @returns {string}
 */
function toSlug(soulId) {
	return String(soulId || '')
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9_-]+/g, '-')
		.replace(/^-+|-+$/g, '')
}

/**
 * Normalizes a list of circle identifiers into unique non-empty slugs.
 * @param {string[] | string} input
 * @returns {string[]}
 */
function normalizeCircles(input) {
	const raw = Array.isArray(input) ? input : String(input || '').split(',')
	return Array.from(new Set(raw.map((c) => toSlug(c)).filter(Boolean)))
}

/**
 * Fractal contact book for 7iOS we/ circles and Triad project governance.
 */
export class FractalContactBookModel extends ModelAsApp {
	static CIRCLES_URI = 'we/circles'

	static UI = {
		errorNoDb: 'Database instance ($db) is required',
		errorInvalidCircle: 'Invalid circle: must be one of configured we/ circles',
		errorEmptyCircles: 'At least one we/ circle must be configured',
		errorCircleNotFound: 'Circle not found in configured we/ circles',
		errorInvalidSoulId: 'soulId is required',
		errorTriadRule: 'Triad rule violation: partner project requires at least 3 core members',
	}

	static circles = {
		help: 'Allowed we/ circles (overridable via $db config or model options)',
		default: ['7i', 'kinship', 'partner', 'law', 'community', 'service', 'inbox'],
	}

	/**
	 * @param {Partial<FractalContactBookModel>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string[]} Allowed we/ circles */ this.circles
	}

	/**
	 * Resolves active we/ circles from $db config (we/circles or index) or model options.
	 * @returns {Promise<string[]>}
	 */
	async resolveCircles() {
		if (this.$db) {
			const circlesDoc = await this.$db.loadDocument(FractalContactBookModel.CIRCLES_URI, null)
			const fromDoc = Array.isArray(circlesDoc) ? circlesDoc : circlesDoc?.circles
			if (Array.isArray(fromDoc) && fromDoc.length > 0) {
				return normalizeCircles(fromDoc)
			}
			const rootIndex = await this.$db.loadDocument('index', null)
			if (Array.isArray(rootIndex?.circles) && rootIndex.circles.length > 0) {
				return normalizeCircles(rootIndex.circles)
			}
		}
		const fromModel = normalizeCircles(this.circles)
		if (fromModel.length > 0) {
			return fromModel
		}
		return [...FractalContactBookModel.circles.default]
	}

	/**
	 * Persists the configured list of we/ circles into $db.
	 * @param {string[] | string} circles
	 * @returns {Promise<string[]>}
	 */
	async setCircles(circles) {
		const normalized = normalizeCircles(circles)
		if (normalized.length === 0) {
			throw new ModelError({ circles: FractalContactBookModel.UI.errorEmptyCircles })
		}
		this.circles = normalized
		if (this.$db) {
			await this.$db.saveDocument(FractalContactBookModel.CIRCLES_URI, { circles: normalized })
		}
		return normalized
	}

	/**
	 * Adds a new circle to the data-driven we/ configuration in $db.
	 * @param {string} circle
	 * @returns {Promise<{ circle: string, circles: string[] }>}
	 */
	async addCircle(circle) {
		const slug = toSlug(circle)
		if (!slug) {
			throw new ModelError({ circle: FractalContactBookModel.UI.errorInvalidCircle })
		}
		const current = await this.resolveCircles()
		const updated = await this.setCircles([...current, slug])
		return { circle: slug, circles: updated }
	}

	/**
	 * Removes an existing circle from the data-driven we/ configuration in $db.
	 * @param {string} circle
	 * @returns {Promise<{ circle: string, circles: string[] }>}
	 */
	async removeCircle(circle) {
		const slug = toSlug(circle)
		const current = await this.resolveCircles()
		if (!current.includes(slug)) {
			throw new ModelError({ circle: `${FractalContactBookModel.UI.errorCircleNotFound}: ${circle}` })
		}
		const updated = await this.setCircles(current.filter((c) => c !== slug))
		return { circle: slug, circles: updated }
	}

	/**
	 * Registers a contact in one of configured we/ circles.
	 * @param {{ soulId: string, circle: string, name: string, devices?: string[], dryRun?: boolean }} input
	 * @returns {Promise<{ soulId: string, circle: string, name: string, devices: string[] }>}
	 */
	async addContact(input) {
		const { soulId, circle, name, devices = [], dryRun = false } = input || {}
		if (!soulId) {
			throw new ModelError({ soulId: FractalContactBookModel.UI.errorInvalidSoulId })
		}
		const allowed = await this.resolveCircles()
		if (!allowed.includes(circle)) {
			throw new ModelError({ circle: FractalContactBookModel.UI.errorInvalidCircle })
		}
		const contact = {
			soulId: String(soulId),
			circle: String(circle),
			name: String(name || soulId),
			devices: Array.isArray(devices) ? devices.map(String) : [],
		}
		if (!dryRun) {
			const uri = this.$db.normalize('we', circle, toSlug(soulId))
			await this.$db.saveDocument(uri, contact)
		}
		return contact
	}

	/**
	 * Creates a shared partner project enforcing the Triad Rule (N >= 3).
	 * @param {{ projectId: string, title: string, coreMembers: string[] }} input
	 * @returns {Promise<{ projectId: string, title: string, coreMembers: string[] }>}
	 */
	async createPartnerProject(input) {
		const { projectId, title, coreMembers = [] } = input || {}
		const uniqueMembers = Array.from(new Set(Array.isArray(coreMembers) ? coreMembers : []))
		if (uniqueMembers.length < 3) {
			throw new ModelError({ coreMembers: FractalContactBookModel.UI.errorTriadRule })
		}
		const project = {
			projectId: toSlug(projectId),
			title: String(title || projectId),
			coreMembers: uniqueMembers.map(String),
		}
		const uri = this.$db.normalize('we', 'partner', project.projectId, 'project')
		await this.$db.saveDocument(uri, project)
		return project
	}

	/**
	 * Bootstraps Day 1 Onboarding tree by copying template files from tourDir.
	 * @param {{ tourDir?: string, dryRun?: boolean }} [options]
	 * @returns {Promise<{ dryRun: boolean, created: string[], existing: string[] }>}
	 */
	async bootstrapDayOneTree(options = {}) {
		const { tourDir = 'docs/uk/tour/01', dryRun = false } = options
		const created = []
		const existing = []
		for (const relUri of DAY_ONE_FILES) {
			const stat = await this.$db.stat(relUri)
			if (stat && stat.exists) {
				existing.push(relUri)
				continue
			}
			const srcUri = this.$db.normalize(tourDir, relUri)
			const content = (await this.$db.loadDocument(srcUri, null)) || `# ${relUri}\n`
			if (!dryRun) {
				await this.$db.saveDocument(relUri, content)
			}
			created.push(relUri)
		}
		return { dryRun: Boolean(dryRun), created, existing }
	}
}
