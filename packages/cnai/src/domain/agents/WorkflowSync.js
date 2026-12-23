import { Model } from '@nan0web/types'
import { Markdown } from '@nan0web/markdown'

/**
 * @typedef {Object} WorkflowFile
 * @property {string} name
 * @property {string} content
 * @property {string} locale
 * @property {string} source
 */

/**
 * @typedef {Object} RepoRef
 * @property {string} owner
 * @property {string} repo
 * @property {string} branch
 */

/**
 * WorkflowSync — resolves locale, cascades workflow sources, and fetches remote updates.
 */
export class WorkflowSync extends Model {
	/**
	 * @param {Partial<WorkflowSync>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions & { db?: any, fetch?: typeof fetch }>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {any} Injected database provider */ this.$db = options.db
		/** @type {typeof fetch} Injected fetch implementation */ this.$fetch =
			options.fetch || globalThis.fetch
	}

	/**
	 * Resolves target locale from explicit flag, @ws/AGENTS.md, or LANG env.
	 * @param {string} [explicitLang]
	 * @param {Record<string, string | undefined>} [env]
	 * @returns {Promise<string>}
	 */
	async resolveLocale(explicitLang = '', env = {}) {
		if (explicitLang && explicitLang.trim()) {
			return explicitLang.trim().split(/[-_.]/)[0].toLowerCase()
		}
		const agentsRaw = await this.$db.loadDocument('@ws/AGENTS.md').catch(() => null)
		if (typeof agentsRaw === 'string') {
			const md = new Markdown(agentsRaw)
			if (typeof md.vars?.locale === 'string' && md.vars.locale.trim()) {
				return md.vars.locale.trim().toLowerCase()
			}
		}
		const envLang = env.LANG || env.LC_ALL || ''
		if (envLang && envLang !== 'C' && envLang !== 'POSIX') {
			const code = envLang.split(/[-_.]/)[0].toLowerCase()
			if (code) return code
		}
		return 'en'
	}

	/**
	 * Parses GitHub owner/repo from package.json repository field.
	 * @param {Record<string, any> | null} pkg
	 * @returns {RepoRef | null}
	 */
	parseRepoSlug(pkg) {
		const rawUrl = typeof pkg?.repository === 'string' ? pkg.repository : pkg?.repository?.url
		if (typeof rawUrl !== 'string') return null
		const match = rawUrl.match(/github\.com[:/]([^/]+)\/([^/#]+?)(?:\.git)?(?:[#/]|$)/i)
		if (!match) return null
		return { owner: match[1], repo: match[2], branch: 'main' }
	}

	/**
	 * Fetches workflow markdown files for a locale from GitHub into cache.
	 * @param {string} locale
	 * @param {string} cacheBaseUri
	 * @returns {Promise<WorkflowFile[]>}
	 */
	async fetchRemote(locale, cacheBaseUri) {
		const pkg = await this.$db.loadDocument('@app/package').catch(() => null)
		const repo = this.parseRepoSlug(pkg)
		if (!repo || !this.$fetch) return []

		const fallback = 'en'
		const files = await this.fetchLocaleDir(repo, locale, cacheBaseUri)
		if (locale !== fallback) {
			const fallbackFiles = await this.fetchLocaleDir(repo, fallback, cacheBaseUri)
			const names = new Set(files.map((f) => f.name))
			for (const f of fallbackFiles) {
				if (!names.has(f.name)) files.push(f)
			}
		}
		return files
	}

	/**
	 * Fetches a single locale directory (recursively) from GitHub Contents API.
	 * @param {RepoRef} repo
	 * @param {string} locale
	 * @param {string} cacheBaseUri
	 * @param {string} [relPrefix]
	 * @returns {Promise<WorkflowFile[]>}
	 */
	async fetchLocaleDir(repo, locale, cacheBaseUri, relPrefix = '') {
		const apiPath = relPrefix
			? `docs/${locale}/workflows/${relPrefix}`
			: `docs/${locale}/workflows`
		const apiUrl = `https://api.github.com/repos/${repo.owner}/${repo.repo}/contents/${apiPath}?ref=${repo.branch}`
		const res = await this.$fetch(apiUrl).catch(() => null)
		if (!res || !res.ok) return []

		const items = await res.json().catch(() => [])
		if (!Array.isArray(items)) return []

		/** @type {WorkflowFile[]} */
		const fetched = []
		const dir = `${cacheBaseUri}/workflows/${locale}`
		for (const item of items) {
			if (item?.type === 'dir' && item.name) {
				const nextPrefix = relPrefix ? `${relPrefix}/${item.name}` : item.name
				fetched.push(...(await this.fetchLocaleDir(repo, locale, cacheBaseUri, nextPrefix)))
				continue
			}
			if (item?.type !== 'file' || !item.name?.endsWith('.md') || !item.download_url) continue
			const fileRes = await this.$fetch(item.download_url).catch(() => null)
			if (!fileRes || !fileRes.ok) continue
			const content = await fileRes.text()
			const relName = relPrefix ? `${relPrefix}/${item.name}` : item.name
			await this.$db.saveDocument(`${dir}/${relName}`, content)
			fetched.push({ name: relName, content, locale, source: dir })
		}
		return fetched
	}

	/**
	 * Collects workflow files using source cascade with English fallback.
	 * @param {string} locale
	 * @param {string} cacheBaseUri
	 * @returns {Promise<WorkflowFile[]>}
	 */
	async collectWorkflows(locale, cacheBaseUri) {
		/** @type {Map<string, WorkflowFile>} */
		const collected = new Map()
		const locales = Array.from(new Set([locale, 'en']))

		for (const loc of locales) {
			const dirs = [
				`@ws/docs/${loc}/workflows`,
				`${cacheBaseUri}/workflows/${loc}`,
				`@app/assets/workflows/${loc}`,
				`@app/docs/${loc}/workflows`,
			]
			for (const dir of dirs) {
				await this.readDirIntoMap(dir, loc, collected)
			}
		}

		return Array.from(collected.values())
	}

	/**
	 * Reads markdown files recursively from a virtual directory without overwriting higher-priority entries.
	 * @param {string} dir
	 * @param {string} locale
	 * @param {Map<string, WorkflowFile>} target
	 * @param {string} [relPrefix]
	 * @returns {Promise<void>}
	 */
	async readDirIntoMap(dir, locale, target, relPrefix = '') {
		const currentDir = relPrefix ? `${dir}/${relPrefix}` : dir
		const entries = await this.$db.listDir(currentDir).catch(() => [])
		for (const entry of entries) {
			const name = typeof entry === 'string' ? entry : entry.name
			if (!name) continue
			const relName = relPrefix ? `${relPrefix}/${name}` : name
			if (typeof entry === 'object' && entry.isDirectory) {
				await this.readDirIntoMap(dir, locale, target, relName)
				continue
			}
			if (!name.endsWith('.md') || target.has(relName)) continue
			const content = await this.$db.loadDocument(`${dir}/${relName}`).catch(() => null)
			if (typeof content === 'string') {
				target.set(relName, { name: relName, content, locale, source: dir })
			}
		}
	}
}
