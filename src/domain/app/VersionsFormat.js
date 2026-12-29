import Logger from '@nan0web/log'

/**
 * @typedef {Object} GitStatusFile
 * @property {string} x
 * @property {string} y
 * @property {string} file
 */

/**
 * @typedef {Object} PackageVersionInfo
 * @property {string} local
 * @property {string} npm
 * @property {'synced' | 'mismatch' | 'unpublished'} status
 */

/**
 * @typedef {Object} PackageGitInfo
 * @property {boolean} clean
 * @property {GitStatusFile[]} files
 * @property {Record<string, string[]>} tagsByMajor
 */

/**
 * @typedef {Object} PackageReport
 * @property {string} name
 * @property {string} dir
 * @property {'app' | 'package'} kind
 * @property {boolean} private
 * @property {PackageVersionInfo} version
 * @property {PackageGitInfo} git
 * @property {Record<string, string[]>} releasesByMajor
 * @property {string[]} flags
 */

/**
 * @typedef {Object} VersionsSummary
 * @property {number} total
 * @property {number} unpublished
 * @property {number} dirty
 * @property {number} missingTag
 */

/**
 * @typedef {Object} VersionsReport
 * @property {string} generatedAt
 * @property {VersionsSummary} summary
 * @property {PackageReport[]} packages
 */

/**
 * @typedef {Object} FlagInput
 * @property {string} local
 * @property {string} npm
 * @property {boolean} clean
 * @property {string[]} tags
 * @property {string} name
 */

/**
 * @typedef {Object} VersionsFormatUI
 * @property {string} missing
 * @property {string} versionLine
 * @property {string} gitStatusHeader
 * @property {string} cleanWorktree
 * @property {string} swLegend
 * @property {string} gitTagHeader
 * @property {string} noTags
 * @property {string} releaseDocsHeader
 * @property {string} noReleaseDocs
 */

/**
 * @typedef {Object} FormatPackageOptions
 * @property {boolean} [color=false]
 * @property {(key: string, vars?: Record<string, string | number>) => string} t
 * @property {VersionsFormatUI} ui
 */

/**
 * Parse a semver-like string into numeric parts.
 * @param {string} str
 * @returns {number[]}
 */
function parseSemverParts(str) {
	const clean = String(str).replace(/^.*@/, '').replace(/^v/, '').split('-')[0]
	return clean.split('.').map((n) => parseInt(n, 10) || 0)
}

/**
 * Compare two version/tag strings descending (like `sort -Vr`).
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compareSemver(a, b) {
	const pa = parseSemverParts(a)
	const pb = parseSemverParts(b)
	const len = Math.max(pa.length, pb.length)
	for (let i = 0; i < len; i++) {
		const diff = (pb[i] || 0) - (pa[i] || 0)
		if (diff !== 0) return diff
	}
	return String(b).localeCompare(String(a))
}

/**
 * Group version or tag strings by their major version number.
 * @param {string[]} items
 * @returns {Record<string, string[]>}
 */
export function groupByMajor(items) {
	/** @type {Record<string, string[]>} */
	const groups = {}
	for (const item of items) {
		const major = String(parseSemverParts(item)[0] ?? 0)
		if (!groups[major]) groups[major] = []
		groups[major].push(item)
	}
	return groups
}

/**
 * Parse `git status --porcelain` output into a Map keyed by `packages/<name>` or `apps/<name>`.
 * @param {string} [stdout='']
 * @returns {Map<string, GitStatusFile[]>}
 */
export function parseGitStatus(stdout = '') {
	/** @type {Map<string, GitStatusFile[]>} */
	const map = new Map()
	for (const line of stdout.split('\n')) {
		if (line.length < 4) continue
		const x = line[0] === ' ' ? '·' : line[0]
		const y = line[1] === ' ' ? '·' : line[1]
		const rawPath = line.slice(3).trim().split(' -> ').pop() || ''
		const m = rawPath.match(/^((?:packages|apps)\/[^/]+)\/(.+)$/)
		if (!m) continue
		const [, pkgDir, file] = m
		if (!map.has(pkgDir)) map.set(pkgDir, [])
		map.get(pkgDir).push({ x, y, file })
	}
	return map
}

/**
 * Parse `git tag -l --sort=-v:refname` output into a Map keyed by package name.
 * @param {string} [stdout='']
 * @returns {Map<string, string[]>}
 */
export function parseGitTags(stdout = '') {
	/** @type {Map<string, string[]>} */
	const map = new Map()
	for (const raw of stdout.split('\n')) {
		const tag = raw.trim()
		const idx = tag.lastIndexOf('@')
		if (idx <= 0) continue
		const name = tag.slice(0, idx)
		if (!map.has(name)) map.set(name, [])
		map.get(name).push(tag)
	}
	return map
}

/**
 * Compute status flags for a package entry.
 * @param {FlagInput} info
 * @returns {string[]}
 */
export function computeFlags({ local, npm, clean, tags, name }) {
	const flags = []
	if (!npm) {
		flags.push('unpublished')
	} else if (local && local !== npm) {
		flags.push(compareSemver(local, npm) < 0 ? 'ahead-of-npm' : 'behind-npm')
	}
	if (local && !tags.includes(`${name}@${local}`)) {
		flags.push('missing-tag')
	}
	if (!clean) flags.push('dirty')
	return flags
}

/**
 * Render grouped major lines in exact `bin/versions.sh` style.
 * @param {Record<string, string[]>} groups
 * @returns {string[]}
 */
function formatMajorGroups(groups) {
	const majors = Object.keys(groups).sort((a, b) => Number(b) - Number(a))
	return majors.map((m) => ` - ${groups[m].join(' ')}`)
}

/**
 * Format a single package report in `bin/versions.sh` style using `@nan0web/log` ANSI styles and i18n.
 * @param {PackageReport} report
 * @param {FormatPackageOptions} options
 * @returns {string}
 */
export function formatPackageReport(report, options) {
	const { color = false, t, ui } = options
	const c = (code, text) => (color ? `${code}${text}${Logger.RESET}` : text)
	const missing = t(ui.missing)
	const nameStr = c(Logger.MAGENTA, report.name)
	const { local, npm } = report.version
	const syncedDirty = Boolean(local && npm && local === npm && !report.git.clean)
	const npmBehind = Boolean(local && npm && compareSemver(local, npm) < 0)
	const localStr = local ? c(syncedDirty ? Logger.RED : Logger.GREEN, local) : c(Logger.YELLOW, missing)
	const npmStr = npm ? c(npmBehind ? Logger.YELLOW : Logger.GREEN, npm) : c(Logger.YELLOW, missing)
	const lines = ['', t(ui.versionLine, { name: nameStr, local: localStr, npm: npmStr }), '']

	lines.push(t(ui.gitStatusHeader, { name: nameStr }))
	if (report.git.clean) {
		lines.push(c(Logger.GREEN, t(ui.cleanWorktree)))
	} else {
		lines.push(` ${c(Logger.DIM, t(ui.swLegend))}`)
		for (const f of report.git.files) lines.push(` ${f.x}${f.y} ${f.file}`)
	}

	lines.push('', t(ui.gitTagHeader, { name: nameStr }))
	const tagLines = formatMajorGroups(report.git.tagsByMajor)
	lines.push(...(tagLines.length ? tagLines : [c(Logger.YELLOW, t(ui.noTags))]))

	lines.push('', t(ui.releaseDocsHeader, { name: nameStr }))
	const docLines = formatMajorGroups(report.releasesByMajor)
	lines.push(...(docLines.length ? docLines : [t(ui.noReleaseDocs)]))

	return lines.join('\n')
}

/**
 * @typedef {Object} VersionsHelpUI
 * @property {string} title
 * @property {string} usageHeader
 * @property {string} optionsHeader
 * @property {string} examplesHeader
 * @property {string} helpOption
 */

/**
 * @typedef {Object} FormatHelpOptions
 * @property {(key: string, vars?: Record<string, string | number>) => string} t
 * @property {VersionsHelpUI} ui
 * @property {Record<string, any>} model
 */

/**
 * Format a single package report using a placeholder template.
 * Supported: `{name}`, `{dir}`, `{kind}`, `{local}`, `{npm}`, `{status}`, `{flags}`.
 * @param {PackageReport} report
 * @param {string} template
 * @returns {string}
 */
export function formatPackageTemplate(report, template) {
	/** @type {Record<string, string>} */
	const vars = {
		name: report.name,
		dir: report.dir,
		kind: report.kind,
		local: report.version.local,
		npm: report.version.npm,
		status: report.version.status,
		flags: report.flags.join(','),
	}
	return String(template).replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? `{${key}}`)
}

/**
 * Format pnpm publish and git tag/push commands for package reports.
 * Adds a `# <dir> (<npm> -> <local>)` header per package and comments out commands for dirty worktrees.
 * @param {PackageReport[]} packages
 * @returns {string}
 */
export function formatPnpmScript(packages) {
	/** @type {string[]} */
	const lines = []
	for (const p of packages) {
		/** @type {string[]} */
		const cmds = []
		if (!p.private && p.version.status !== 'synced') {
			cmds.push(`pnpm --filter ${p.name} publish --access public`)
		}
		if (p.version.local && p.flags.includes('missing-tag')) {
			const tag = `${p.name}@${p.version.local}`
			cmds.push(`git tag ${tag}`, `git push origin ${tag}`)
		}
		if (!cmds.length) continue
		const ver =
			p.version.status === 'synced'
				? p.version.local
				: `${p.version.npm || 'missing'} -> ${p.version.local}`
		const dirty = !p.git.clean
		const meta = dirty ? `${ver}, dirty worktree` : ver
		lines.push(`# ${p.dir} (${meta})`)
		for (const cmd of cmds) lines.push(dirty ? `# ${cmd}` : cmd)
	}
	return lines.join('\n')
}

/**
 * Format CLI help text for VersionsApp from its static field descriptors.
 * @param {FormatHelpOptions} options
 * @returns {string}
 */
export function formatVersionsHelp({ t, ui, model }) {
	const name = model.alias || 'versions'
	const options = [
		['  --json', model.json?.help],
		['  --out <path>', model.out?.help],
		['  --format <tpl>', model.format?.help],
		['  --pnpm', model.pnpm?.help],
		['  --unpublished', model.unpublished?.help],
		['  --updates', model.updates?.help],
		['  --exclude <list>', model.exclude?.help],
		['  --dirty', model.dirty?.help],
		['  --offline', model.offline?.help],
		['  --no-color', model.color?.help],
		['  --help, -h', ui.helpOption],
	]
	const lines = [
		t(ui.title),
		'',
		`${t(ui.usageHeader)} pnpm ${name} [targets...] [options]`,
		`       pnpm ${name} help`,
		'',
		`${t(ui.optionsHeader)}`,
		...options.map(([flag, desc]) => `${flag.padEnd(20)}${t(String(desc || ''))}`),
		'',
		t(ui.examplesHeader),
		`  pnpm ${name}`,
		`  pnpm ${name} types i18n`,
		`  pnpm ${name} --dirty --offline`,
		`  pnpm ${name} --unpublished --json --out reports/versions.json`,
	]
	return lines.join('\n')
}
