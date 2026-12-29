import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { VersionsPort } from '../ports/VersionsPort.js'

const execFileAsync = promisify(execFile)

/**
 * @typedef {Object} NodeVersionsAdapterOptions
 * @property {typeof globalThis.fetch} [fetchFn]
 * @property {(name: string) => Promise<string>} [execFallback]
 * @property {string} [registry]
 */

/**
 * Default fallback using `pnpm info <name> version`.
 * @param {string} name
 * @returns {Promise<string>}
 */
async function defaultPnpmInfo(name) {
	try {
		const { stdout } = await execFileAsync('pnpm', ['info', name, 'version'], {
			timeout: 15000,
		})
		const lines = stdout.trim().split('\n').filter(Boolean)
		return lines.at(-1) || ''
	} catch {
		return ''
	}
}

/**
 * Node.js adapter implementing VersionsPort via `git`, direct registry `fetch`, and `pnpm info` fallback.
 */
export class NodeVersionsAdapter extends VersionsPort {
	/**
	 * @param {NodeVersionsAdapterOptions} [options={}]
	 */
	constructor(options = {}) {
		super()
		/** @type {typeof globalThis.fetch} */ this._fetch = options.fetchFn || globalThis.fetch
		/** @type {(name: string) => Promise<string>} */ this._execFallback = options.execFallback || defaultPnpmInfo
		/** @type {string} */ this._registry = (options.registry || 'https://registry.npmjs.org').replace(/\/+$/, '')
	}

	/** @override */
	async gitStatus() {
		const { stdout } = await execFileAsync('git', ['status', '--porcelain'], {
			maxBuffer: 8 * 1024 * 1024,
		})
		return stdout
	}

	/** @override */
	async gitTags() {
		const { stdout } = await execFileAsync('git', ['tag', '-l', '--sort=-v:refname'], {
			maxBuffer: 8 * 1024 * 1024,
		})
		return stdout
	}

	/** @override */
	async npmVersion(name) {
		try {
			const url = `${this._registry}/${encodeURIComponent(name)}/latest`
			const res = await this._fetch(url, { signal: AbortSignal.timeout(10000) })
			if (res.status === 404) return ''
			if (res.ok) {
				const data = await res.json()
				return String(data?.version || '')
			}
		} catch {
			// Fall back to pnpm info for private registries, auth, or transient network issues
		}
		return this._execFallback(name)
	}
}
