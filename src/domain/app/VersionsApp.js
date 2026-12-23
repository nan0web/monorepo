import { ModelAsApp, show, progress, result } from '@nan0web/ui'
import { VersionsPort } from '../../ports/VersionsPort.js'
import {
	compareSemver,
	groupByMajor,
	parseGitStatus,
	parseGitTags,
	computeFlags,
	formatPackageReport,
} from './VersionsFormat.js'

/**
 * @typedef {import('@nan0web/types').ModelOptions & { port?: VersionsPort }} VersionsAppOptions
 */

/**
 * @typedef {Object} PackageMeta
 * @property {string} dir
 * @property {string} name
 * @property {string} local
 * @property {boolean} isPrivate
 */

/**
 * @typedef {import('./VersionsFormat.js').PackageReport} PackageReport
 * @typedef {import('./VersionsFormat.js').VersionsReport} VersionsReport
 * @typedef {import('./VersionsFormat.js').GitStatusFile} GitStatusFile
 */

/**
 * Discover package directories fast (depth-1) without walking src/ or types/.
 * @param {import('@nan0web/db').default} db
 * @returns {Promise<string[]>}
 */
async function discoverPkgDirs(db) {
	const pkgSet = new Set()
	if (db.meta && db.meta.size > 0) {
		for (const key of db.meta.keys()) {
			const p = String(key).replace(/^\.\//, '')
			const m = p.match(/^((?:packages|apps)\/[^/]+)\/package\.json$/)
			if (m) pkgSet.add(m[1])
		}
	}
	if (pkgSet.size === 0) {
		for (const root of ['packages', 'apps']) {
			try {
				for await (const entry of db.readDir(root, { depth: 1, includeDirs: true })) {
					if (!entry.isDirectory) continue
					let p = String(entry.path || entry.file?.path || '')
					if (db.root && p.startsWith(db.root)) p = db.relative(db.root, p)
					p = p.replace(/^\.\//, '').replace(/\/+$/, '')
					if (/^(?:packages|apps)\/[^/]+$/.test(p)) pkgSet.add(p)
				}
			} catch {}
		}
	}
	return Array.from(pkgSet).sort()
}

/**
 * Scan only `<dir>/releases/` for `v*` release directories.
 * @param {import('@nan0web/db').default} db
 * @param {string} dir
 * @returns {Promise<string[]>}
 */
async function scanPackageReleases(db, dir) {
	const relSet = new Set()
	const prefix = `${dir}/releases/`
	if (db.meta && db.meta.size > 0) {
		for (const key of db.meta.keys()) {
			const p = String(key).replace(/^\.\//, '')
			if (!p.startsWith(prefix)) continue
			const m = p.slice(prefix.length).match(/^(?:[^/]+\/){0,2}(v\d+[^/]*)(?:\/|$)/)
			if (m) relSet.add(m[1])
		}
	}
	if (relSet.size === 0) {
		try {
			for await (const entry of db.readDir(`${dir}/releases`, { depth: 3, includeDirs: true })) {
				if (!entry.isDirectory) continue
				const name = String(entry.path || '').split('/').filter(Boolean).pop() || ''
				if (/^v\d+/.test(name)) relSet.add(name)
			}
		} catch {}
	}
	return Array.from(relSet).sort(compareSemver)
}

/**
 * Filter discovered package directories by requested target names.
 * @param {PackageMeta[]} entries
 * @param {string[]} targets
 * @returns {PackageMeta[]}
 */
function matchTargets(entries, targets) {
	if (!targets.length) return entries
	const out = []
	const seen = new Set()
	for (const raw of targets) {
		const wanted = String(raw).trim().replace(/^\.\//, '').replace(/\/+$/, '')
		for (const item of entries) {
			if (seen.has(item.dir)) continue
			const short = item.dir.split('/').pop() || ''
			if (wanted === item.dir || wanted === short || wanted === item.name || wanted === item.name.replace(/^@nan0web\//, '')) {
				seen.add(item.dir)
				out.push(item)
			}
		}
	}
	return out
}

/**
 * Build a PackageReport object from collected metadata, npm version, git status, tags, and docs.
 * @param {PackageMeta} item
 * @param {string} npm
 * @param {string[]} docs
 * @param {Map<string, GitStatusFile[]>} statusMap
 * @param {Map<string, string[]>} tagsMap
 * @returns {PackageReport}
 */
function buildPackageReport(item, npm, docs, statusMap, tagsMap) {
	const files = statusMap.get(item.dir) || []
	const clean = files.length === 0
	const tags = (tagsMap.get(item.name) || []).sort(compareSemver)
	const flags = computeFlags({ local: item.local, npm, clean, tags, name: item.name })
	const status = !npm ? 'unpublished' : item.local === npm ? 'synced' : 'mismatch'
	return {
		name: item.name,
		dir: item.dir,
		kind: item.dir.startsWith('apps/') ? 'app' : 'package',
		private: item.isPrivate,
		version: { local: item.local, npm, status },
		git: { clean, files, tagsByMajor: groupByMajor(tags) },
		releasesByMajor: groupByMajor(docs),
		flags,
	}
}

/**
 * Build a VersionsReport with summary counters from filtered package reports.
 * @param {PackageReport[]} packages
 * @returns {VersionsReport}
 */
function buildVersionsReport(packages) {
	return {
		generatedAt: new Date().toISOString(),
		summary: {
			total: packages.length,
			unpublished: packages.filter((p) => !p.private && p.version.status !== 'synced').length,
			dirty: packages.filter((p) => !p.git.clean).length,
			missingTag: packages.filter((p) => p.flags.includes('missing-tag')).length,
		},
		packages,
	}
}

/**
 * VersionsApp — ModelAsApp checking local vs npm versions, git status, tags, and release docs.
 */
export class VersionsApp extends ModelAsApp {
	static alias = 'versions'
	static UI = {
		title: 'Package Versions Inspector',
		notFound: 'No matching packages found.',
		missing: 'missing',
		versionLine: 'Version of {name}: {local} | npm {npm}',
		gitStatusHeader: 'GIT status for {name}:',
		cleanWorktree: ' + clean worktree',
		swLegend: 'SW - Stage | Working tree',
		gitTagHeader: 'GIT tag for {name}:',
		noTags: ' - no tags',
		releaseDocsHeader: 'Release docs for {name}:',
		noReleaseDocs: ' - no release docs',
	}

	static targets = {
		help: 'One or more package names or paths (omit for all)',
		positional: true,
		default: [],
	}
	static json = {
		help: 'Output structured JSON report',
		type: 'boolean',
		default: false,
	}
	static out = {
		help: 'Save JSON report to the given file path via $db',
		type: 'string',
		default: '',
	}
	static unpublished = {
		help: 'Show only unpublished or version-mismatched packages',
		type: 'boolean',
		default: false,
	}
	static dirty = {
		help: 'Show only packages with uncommitted git changes',
		type: 'boolean',
		default: false,
	}
	static offline = {
		help: 'Skip npm registry lookups',
		type: 'boolean',
		default: false,
	}
	static color = {
		help: 'Use ANSI colors in text output (disable with --no-color)',
		type: 'boolean',
		default: true,
	}

	/**
	 * @param {Partial<VersionsApp>} [data={}]
	 * @param {VersionsAppOptions} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string[]} Target package names or paths */ this.targets
		/** @type {boolean} Output structured JSON report */ this.json
		/** @type {string} Optional output file path for $db */ this.out
		/** @type {boolean} Filter unpublished or mismatched packages */ this.unpublished
		/** @type {boolean} Filter packages with uncommitted changes */ this.dirty
		/** @type {boolean} Skip npm registry lookups */ this.offline
		/** @type {boolean} Enable ANSI colors in TTY output */ this.color
		/** @type {VersionsPort} Port for git and npm queries */ this.$port = options.port || new VersionsPort()
	}

	/**
	 * Loads package metadata from package.json documents discovered in $db.
	 * @param {string[]} pkgDirs
	 * @returns {Promise<PackageMeta[]>}
	 */
	async _loadMeta(pkgDirs) {
		/** @type {PackageMeta[]} */
		const meta = []
		for (const dir of pkgDirs) {
			const pkgJson = await this.$db.loadDocument(`${dir}/package.json`, null)
			if (!pkgJson?.name) continue
			meta.push({ dir, name: pkgJson.name, local: pkgJson.version || '', isPrivate: Boolean(pkgJson.private) })
		}
		return meta
	}

	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const { t } = this._
		const [pkgDirs, statusOut, tagsOut] = await Promise.all([
			discoverPkgDirs(this.$db),
			this.$port.gitStatus(),
			this.$port.gitTags(),
		])
		const statusMap = parseGitStatus(statusOut)
		const tagsMap = parseGitTags(tagsOut)
		const meta = await this._loadMeta(pkgDirs)
		const targets = Array.isArray(this.targets) ? this.targets.filter(Boolean) : this.targets ? [String(this.targets)] : []
		const selected = matchTargets(meta, targets)
		const total = selected.length
		/** @type {PackageReport[]} */
		const packages = []

		for (let i = 0; i < total; i++) {
			const item = selected[i]
			yield progress(item.name, i, { total })
			const [npm, docs] = await Promise.all([
				this.offline || item.isPrivate ? '' : this.$port.npmVersion(item.name),
				scanPackageReleases(this.$db, item.dir),
			])
			packages.push(buildPackageReport(item, npm, docs, statusMap, tagsMap))
		}

		const filtered = packages.filter((p) => {
			if (this.dirty && p.git.clean) return false
			if (this.unpublished && (p.private || p.version.status === 'synced')) return false
			return true
		})

		yield progress('', total, { total, stop: 'hide' })

		const report = buildVersionsReport(filtered)
		if (this.out) await this.$db.saveDocument(this.out, report)

		if (this.json) {
			yield show(JSON.stringify(report, null, 2), 'info')
			return result(report)
		}

		if (!report.packages.length) {
			yield show(t(VersionsApp.UI.notFound), 'warn')
			return result(report)
		}

		const useColor = this.color && Boolean(process.stdout.isTTY)
		const blocks = report.packages.map((p) =>
			formatPackageReport(p, { color: useColor, t, ui: VersionsApp.UI })
		)
		yield show(blocks.join('\n'), 'info')
		return result(report)
	}
}
