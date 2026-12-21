import { Model } from '@nan0web/types'

/**
 * @typedef {Object} ManifestEntry
 * @property {string} name
 * @property {string} locale
 * @property {string} hash
 * @property {string} updatedAt
 */

/**
 * SkillManifest — manages .nan0web/cnai/manifest.jsonl for tracking synced skills.
 */
export class SkillManifest extends Model {
	/**
	 * @param {Partial<SkillManifest>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions & { db?: any }>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {any} Injected database provider */ this.$db = options.db
	}

	/**
	 * Computes a deterministic short hex hash for skill content.
	 * @param {string} content
	 * @returns {string}
	 */
	static hashContent(content) {
		let h = 2166136261
		for (let i = 0; i < content.length; i++) {
			h ^= content.charCodeAt(i)
			h = Math.imul(h, 16777619)
		}
		return (h >>> 0).toString(16).padStart(8, '0')
	}

	/**
	 * Loads manifest entries from JSONL file via $db.
	 * @param {string} manifestUri
	 * @returns {Promise<Map<string, ManifestEntry>>}
	 */
	async load(manifestUri) {
		/** @type {Map<string, ManifestEntry>} */
		const map = new Map()
		const raw = await this.$db.loadDocument(manifestUri).catch(() => null)
		if (typeof raw !== 'string' || !raw.trim()) {
			return map
		}
		for (const line of raw.split('\n')) {
			const trimmed = line.trim()
			if (!trimmed) continue
			try {
				const entry = JSON.parse(trimmed)
				if (entry && typeof entry.name === 'string') {
					map.set(entry.name, entry)
				}
			} catch {
				// Skip malformed line
			}
		}
		return map
	}

	/**
	 * Saves manifest entries to JSONL file via $db.
	 * @param {string} manifestUri
	 * @param {ManifestEntry[]} entries
	 * @returns {Promise<void>}
	 */
	async save(manifestUri, entries) {
		const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name))
		const content = sorted.map((e) => JSON.stringify(e)).join('\n')
		await this.$db.saveDocument(manifestUri, content ? `${content}\n` : '')
	}

	/**
	 * Returns skill filenames present in previous manifest but missing from current list.
	 * @param {Map<string, ManifestEntry>} previous
	 * @param {Set<string>} currentNames
	 * @returns {string[]}
	 */
	computeLegacy(previous, currentNames) {
		const legacy = []
		for (const name of previous.keys()) {
			if (!currentNames.has(name)) {
				legacy.push(name)
			}
		}
		return legacy
	}
}
