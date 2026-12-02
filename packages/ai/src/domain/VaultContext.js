import { Model, ModelError } from '@nan0web/types'

/**
 * VaultContext — detects `.nan0vault.nan0` or `NAN0_VAULT_ROOT` and enforces
 * zero-leak isolation inside the encrypted container (`.nan0kb`).
 */
export class VaultContext extends Model {
	static UI = {
		errorHostLeak: 'Vault Mode forbids host path access: {path}',
	}

	static active = { help: 'Whether Vault Mode is active', type: 'boolean', default: false }
	static root = { help: 'Resolved vault root directory', type: 'string', default: '' }
	static source = { help: 'Detection source: marker | env | none', type: 'string', default: 'none' }
	static markerFile = { help: 'Vault marker filename', type: 'string', default: '.nan0vault.nan0' }
	static kbDir = { help: 'Local knowledge base directory', type: 'string', default: '.nan0kb' }

	/**
	 * @param {Partial<VaultContext> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {boolean} Whether Vault Mode is active */ this.active
		/** @type {string} Resolved vault root directory */ this.root
		/** @type {string} Detection source (marker, env, or none) */ this.source
		/** @type {string} Vault marker filename */ this.markerFile
		/** @type {string} Local knowledge base directory */ this.kbDir
	}

	/**
	 * @returns {boolean}
	 */
	isActive() {
		return Boolean(this.active)
	}

	/**
	 * @returns {string}
	 */
	getKbDir() {
		return this.active ? this.kbDir || '.nan0kb' : '.datasets'
	}

	/**
	 * @returns {string}
	 */
	getStoreDir() {
		return this.active ? `${this.getKbDir()}/store` : ''
	}

	/**
	 * @returns {string}
	 */
	getCacheDir() {
		return this.active ? `${this.getKbDir()}/cache` : ''
	}

	/**
	 * Throws ModelError if targetPath attempts to access ~/.nan0web or ~/.cache/nan0ai in Vault Mode.
	 * @param {string} targetPath
	 * @returns {boolean}
	 */
	assertSafePath(targetPath) {
		if (!this.active) return true
		const p = String(targetPath || '')
		if (p.includes('.nan0web') || p.includes('.cache/nan0ai') || p.startsWith('~/')) {
			throw new ModelError({
				vault: VaultContext.UI.errorHostLeak.replaceAll('{path}', p),
				$path: p,
			})
		}
		return true
	}

	/**
	 * Checks whether a URL points to a loopback address (localhost / 127.0.0.1 / ::1).
	 * @param {string} urlStr
	 * @returns {boolean}
	 */
	static isLoopbackUrl(urlStr) {
		try {
			const u = new URL(String(urlStr))
			return ['localhost', '127.0.0.1', '::1', '[::1]'].includes(u.hostname.toLowerCase())
		} catch {
			return false
		}
	}

	/**
	 * Detects Vault Mode from NAN0_VAULT_ROOT or `.nan0vault.nan0` marker upward from startDir.
	 * @param {import('@nan0web/db').DB | any} db
	 * @param {string} [startDir='.']
	 * @returns {Promise<VaultContext>}
	 */
	static async detect(db, startDir = '.') {
		const envRoot = globalThis.process?.env?.NAN0_VAULT_ROOT
		if (envRoot) {
			return new VaultContext({ active: true, root: String(envRoot), source: 'env' }, { db })
		}
		if (!db) {
			return new VaultContext({ active: false, root: '', source: 'none' }, { db })
		}

		const marker = VaultContext.markerFile.default
		if (db.data && typeof db.data.has === 'function' && db.data.has(marker)) {
			return new VaultContext({ active: true, root: '.', source: 'marker' }, { db })
		}

		const found = await VaultContext._findMarkerUp(db, startDir, marker)
		if (found !== null) {
			return new VaultContext({ active: true, root: found, source: 'marker' }, { db })
		}

		return new VaultContext({ active: false, root: '', source: 'none' }, { db })
	}

	/**
	 * Walks upward from startDir using db.statDocument / db.createRootUp to find marker.
	 * @param {any} db
	 * @param {string} startDir
	 * @param {string} marker
	 * @returns {Promise<string | null>}
	 */
	static async _findMarkerUp(db, startDir, marker) {
		const parts = String(startDir || '.')
			.replace(/^\.\//, '')
			.split('/')
			.filter(Boolean)
		for (let i = parts.length; i >= 0; i--) {
			const candidateDir = i === 0 ? '.' : parts.slice(0, i).join('/')
			const candidate = candidateDir === '.' ? marker : `${candidateDir}/${marker}`
			const stat = await db.statDocument?.(candidate).catch(() => null)
			if (stat?.exists) return candidateDir
		}
		if (typeof db.createRootUp === 'function') {
			const upDb = await db.createRootUp(marker, startDir || '.').catch(() => null)
			if (upDb && upDb.cwd) {
				const check = await upDb.statDocument?.(marker).catch(() => null)
				if (check?.exists) return upDb.cwd
			}
		}
		return null
	}
}
