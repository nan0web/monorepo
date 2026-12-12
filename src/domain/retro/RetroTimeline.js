export const GENERATED_DIRS = new Set([
	'node_modules', '.git', 'dist', 'build', 'target', 'coverage',
	'.turbo', '.next', '.datasets', 'play-results', '.husky', 'indices',
])

const GENERATED_FILE_PATTERNS = [
	/\.d\.ts$/, /\.d\.ts\.map$/, /\.tsbuildinfo$/, /\.js\.map$/, /\.DS_Store$/,
	/(^|\/)pnpm-lock\.yaml$/, /(^|\/)package-lock\.json$/, /(^|\/)payload-types\.ts$/,
]

export const TEXT_EXTENSIONS = new Set([
	'.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx',
	'.md', '.yaml', '.yml', '.json', '.sh', '.html',
	'.css', '.rs', '.txt', '.nan0', '.csv0', '.sql',
])

/**
 * Checks whether a relative path points to a generated/ignored artifact.
 * @param {string} relPath
 * @returns {boolean}
 */
export function isGeneratedPath(relPath) {
	const normalized = relPath.replace(/\\/g, '/')
	if (normalized.split('/').some((p) => GENERATED_DIRS.has(p))) return true
	return GENERATED_FILE_PATTERNS.some((re) => re.test(normalized))
}

/**
 * Checks whether a path matches any exclusion pattern.
 * @param {string} relPath
 * @param {string[]} [excludes=[]]
 * @returns {boolean}
 */
export function isExcludedPath(relPath, excludes = []) {
	const list = Array.isArray(excludes) ? excludes : String(excludes || '').split(',').map((s) => s.trim()).filter(Boolean)
	if (!list.length) return false
	const norm = relPath.replace(/\\/g, '/')
	return list.some(
		(ex) => norm === ex || norm.startsWith(`${ex}/`) || norm.includes(`/${ex}/`) || norm.includes(ex),
	)
}

/**
 * Formats a Date into YYYY-MM-DD in local time.
 * @param {Date} date
 * @returns {string}
 */
export function formatLocalDate(date) {
	const y = date.getFullYear()
	const m = String(date.getMonth() + 1).padStart(2, '0')
	const d = String(date.getDate()).padStart(2, '0')
	return `${y}-${m}-${d}`
}

/**
 * Maps a timestamp to a logical day (YYYY-MM-DD) shifted by dayStartHour.
 * @param {Date|string|number} input
 * @param {number} [dayStartHour=4]
 * @returns {string}
 */
export function getLogicalDay(input, dayStartHour = 4) {
	const d = input instanceof Date ? input : new Date(input)
	return formatLocalDate(new Date(d.getTime() - dayStartHour * 3600_000))
}

/**
 * Parses `git log --format=__COMMIT__|%h|%aI|%s --numstat` output.
 * @param {string} raw
 * @param {string} repoName
 * @param {number} [dayStartHour=4]
 * @returns {Array<object>}
 */
export function parseGitLogNumstat(raw, repoName, dayStartHour = 4) {
	const commits = []
	let current = null
	for (const line of raw.split('\n')) {
		if (!line) continue
		if (line.startsWith('__COMMIT__|')) {
			const [, hash, isoDate, ...subjectParts] = line.split('|')
			const date = new Date(isoDate)
			current = {
				repo: repoName, hash, date, logicalDay: getLogicalDay(date, dayStartHour),
				subject: subjectParts.join('|'), added: 0, deleted: 0, files: [],
			}
			commits.push(current)
			continue
		}
		const match = current && line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/)
		if (!match || isGeneratedPath(match[3])) continue
		const added = match[1] === '-' ? 0 : Number(match[1])
		const deleted = match[2] === '-' ? 0 : Number(match[2])
		current.added += added
		current.deleted += deleted
		current.files.push({ path: match[3], added, deleted })
	}
	return commits
}

/**
 * Extracts logical package/app group from a relative file path.
 * @param {string} relPath
 * @returns {string}
 */
export function getPackageGroup(relPath) {
	const parts = relPath.replace(/\\/g, '/').split('/')
	if (parts[0] === 'apps' && parts[1] === '3rdparty' && parts[2]) return `apps/3rdparty/${parts[2]}`
	if ((parts[0] === 'packages' || parts[0] === 'apps') && parts[1]) return `${parts[0]}/${parts[1]}`
	return 'root'
}

/**
 * Groups an array of file paths by package/app.
 * @param {string[]} files
 * @returns {Record<string, string[]>}
 */
export function groupByPackage(files) {
	const groups = {}
	for (const file of files) {
		const group = getPackageGroup(file)
		if (!groups[group]) groups[group] = []
		groups[group].push(file)
	}
	return groups
}

/**
 * Checks if a commit subject or touched files indicate a release.
 * @param {object} commit
 * @returns {boolean}
 */
export function isReleaseCommit(commit) {
	if (/release|v\d+\.\d+\.\d+/i.test(commit.subject)) return true
	return commit.files.some((f) => /releases\/\d+\/\d+\/v\d+\.\d+\.\d+/.test(f.path))
}

/**
 * Aggregates commits into a descending daily timeline.
 * @param {Array<object>} commits
 * @param {string[]} [allDays=[]]
 * @returns {Array<object>}
 */
export function buildDailyTimeline(commits, allDays = []) {
	const map = new Map()
	const ensure = (day) => map.get(day) || map.set(day, { day, commits: 0, filesSet: new Set(), added: 0, deleted: 0, releases: 0 }).get(day)
	for (const day of allDays) ensure(day)
	for (const c of commits) {
		const entry = ensure(c.logicalDay)
		entry.commits += 1
		entry.added += c.added
		entry.deleted += c.deleted
		if (isReleaseCommit(c)) entry.releases += 1
		for (const f of c.files) entry.filesSet.add(`${c.repo}:${f.path}`)
	}
	return Array.from(map.values())
		.map((e) => ({ day: e.day, commits: e.commits, files: e.filesSet.size, added: e.added, deleted: e.deleted, releases: e.releases }))
		.sort((a, b) => b.day.localeCompare(a.day))
}

/**
 * Aggregates mtime-modified files by logicalDay.
 * @param {Array<{path: string, logicalDay: string, lines?: number, chars?: number}>} modifiedFiles
 * @param {string[]} [allDays=[]]
 * @returns {Array<{day: string, files: number, lines: number, chars: number, groups: Record<string, number>}>}
 */
export function buildModifiedTimeline(modifiedFiles, allDays = []) {
	const map = new Map()
	const ensure = (day) => map.get(day) || map.set(day, { day, files: 0, lines: 0, chars: 0, groups: {} }).get(day)
	for (const day of allDays) ensure(day)
	for (const f of modifiedFiles) {
		const entry = ensure(f.logicalDay)
		entry.files += 1
		entry.lines += f.lines || 0
		entry.chars += f.chars || 0
		const parts = f.path.replace(/\\/g, '/').split('/')
		const grp = parts.length >= 2 ? `${parts[0]}/${parts[1]}` : parts[0]
		entry.groups[grp] = (entry.groups[grp] || 0) + 1
	}
	return Array.from(map.values()).sort((a, b) => b.day.localeCompare(a.day))
}

/**
 * Renders an ASCII/Unicode bar chart of daily code changes (+added + deleted).
 * @param {Array<object>} timeline
 * @param {number} [width=28]
 * @returns {string}
 */
export function renderBarChart(timeline, width = 28) {
	if (!timeline.length) return '_Немає закомічених змін за період._'
	const maxVol = Math.max(1, ...timeline.map((d) => d.added + d.deleted))
	const lines = ['```text']
	for (const d of [...timeline].reverse()) {
		const vol = d.added + d.deleted
		const barLen = vol === 0 ? 0 : Math.max(1, Math.round((vol / maxVol) * width))
		const bar = '█'.repeat(barLen).padEnd(width, ' ')
		const relTag = d.releases > 0 ? ` ★${d.releases}` : ''
		lines.push(`${d.day} │ ${bar} │ ${String(d.commits).padStart(2)} ком. (+${d.added}/-${d.deleted})${relTag}`)
	}
	lines.push('```')
	return lines.join('\n')
}

/**
 * Renders a Markdown comparison table for the daily timeline.
 * @param {Array<object>} timeline
 * @returns {string}
 */
export function formatComparisonTable(timeline) {
	if (!timeline.length) return '_Дані відсутні._'
	const rows = ['| Дата | Коміти | Файли | +Рядки | -Рядки | Релізи |', '| :--- | ---: | ---: | ---: | ---: | ---: |']
	let tot = { commits: 0, files: 0, added: 0, deleted: 0, releases: 0 }
	for (const d of timeline) {
		tot.commits += d.commits; tot.files += d.files; tot.added += d.added; tot.deleted += d.deleted; tot.releases += d.releases
		rows.push(`| ${d.day} | ${d.commits} | ${d.files} | +${d.added} | -${d.deleted} | ${d.releases || '—'} |`)
	}
	rows.push(`| **Разом** | **${tot.commits}** | **${tot.files}** | **+${tot.added}** | **-${tot.deleted}** | **${tot.releases}** |`)
	return rows.join('\n')
}

/**
 * Formats efficiency section if todo.md or conversion metrics are available.
 * @param {Array<object>} efficiency
 * @returns {string[]}
 */
function formatEfficiencySection(efficiency = []) {
	if (!efficiency.length) return []
	const lines = ['## ⚡ Ефективність дня ($E_{\\text{day}}\\%$ & Конверсія)', '']
	lines.push('| Дата | $E_{\\text{day}}\\%$ | Виконано | Конверсія (черн. → ком. → рел.) |')
	lines.push('| :--- | ---: | ---: | :--- |')
	for (const e of efficiency) {
		const pct = e.totalCount > 0 ? `${e.efficiencyPct}%` : '—'
		const tasks = e.totalCount > 0 ? `${e.doneCount}/${e.totalCount}` : '—'
		lines.push(`| ${e.day} | ${pct} | ${tasks} | ${e.conversion?.label || '—'} |`)
	}
	lines.push('')
	return lines
}

/**
 * Formats the complete Markdown report for the user's diary.
 * @param {object} data
 * @returns {string}
 */
export function formatMarkdownReport(data) {
	const { hours, days, dayStartHour = 4, commits = [], dirtyRepos = [], modifiedFiles = [], npmReleases = [], timeline = [], efficiency = [] } = data
	const periodLabel = days ? `останні ${days} дн.` : `останні ${hours} год.`
	const startStr = `${String(dayStartHour).padStart(2, '0')}:00`
	const lines = [
		`# Ретроспективна аналітика (${periodLabel})`,
		`> Логічна доба: з **${startStr}** до **${startStr}** наступного дня (нічні коміти до ${startStr} належать попередньому дню).`,
		'',
	]
	if (timeline.length > 0) {
		lines.push('## 📊 Графік активності за днями', '', renderBarChart(timeline), '')
		lines.push('## 📅 Порівняльна таблиця', '', formatComparisonTable(timeline), '')
	} else {
		lines.push('## 📊 Активність за днями', '', '_Закомічених змін за цей період не знайдено._', '')
	}
	lines.push(...formatEfficiencySection(efficiency))
	lines.push(...formatDetailsSections({ days, commits, dirtyRepos, modifiedFiles, npmReleases }))
	return lines.join('\n')
}

/**
 * Formats detailed packages, releases, commits, dirty repos, and mtime sections.
 * @param {object} data
 * @returns {string[]}
 */
function formatDetailsSections({ days, commits, dirtyRepos, modifiedFiles, npmReleases }) {
	const lines = []
	const pkgStats = new Map()
	for (const c of commits) {
		for (const f of c.files) {
			const grp = `${c.repo}/${getPackageGroup(f.path)}`
			const s = pkgStats.get(grp) || pkgStats.set(grp, { added: 0, deleted: 0, files: new Set() }).get(grp)
			s.added += f.added; s.deleted += f.deleted; s.files.add(f.path)
		}
	}
	if (pkgStats.size > 0) {
		lines.push('## 📦 Найактивніші модулі (з комітів)', '', '| Модуль | Файли | +Рядки | -Рядки |', '| :--- | ---: | ---: | ---: |')
		const top = Array.from(pkgStats.entries()).sort((a, b) => b[1].added + b[1].deleted - (a[1].added + a[1].deleted)).slice(0, 15)
		for (const [name, s] of top) lines.push(`| \`${name}\` | ${s.files.size} | +${s.added} | -${s.deleted} |`)
		lines.push('')
	}
	const releaseCommits = commits.filter(isReleaseCommit)
	if (releaseCommits.length > 0 || npmReleases.length > 0) {
		lines.push('## 🚀 Релізи та публікації', '')
		for (const r of npmReleases) lines.push(`- \`${r.name}@${r.version}\` (${r.publishedAt})`)
		for (const c of releaseCommits.slice(0, 20)) lines.push(`- \`${c.hash}\` (${c.logicalDay}) — ${c.subject}`)
		lines.push('')
	}
	if (commits.length > 0 && (!days || days <= 2)) {
		lines.push('## 📝 Коміти за період', '')
		for (const c of commits.slice(0, 30)) lines.push(`- \`${c.hash}\` [${c.repo}] (${c.logicalDay}) **+${c.added}/-${c.deleted}** — ${c.subject}`)
		lines.push('')
	}
	if (dirtyRepos.length > 0) {
		lines.push('## 🛠 Незакомічені зміни (`git status`, без згенерованих)', '')
		for (const d of dirtyRepos) {
			const groupList = Object.entries(groupByPackage(d.files.map((f) => f.path))).map(([k, v]) => `\`${k}\` (${v.length})`).slice(0, 8).join(', ')
			lines.push(`- **${d.repo}**: ${d.files.length} файлів (+${d.added}/-${d.deleted}) — ${groupList}`)
		}
		lines.push('')
	}
	if (modifiedFiles.length > 0) {
		const modTimeline = buildModifiedTimeline(modifiedFiles)
		lines.push(`## ⏱ Файли змінені за часом (${modifiedFiles.length} шт., включно з незакоміченими)`, '')
		lines.push('| Дата | Файли | Рядків (всього) | Символів (всього) | Топ-директорії |', '| :--- | ---: | ---: | ---: | :--- |')
		for (const d of modTimeline) {
			const topGrps = Object.entries(d.groups).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `\`${k}\` (${v})`).join(', ')
			lines.push(`| ${d.day} | ${d.files} | ${d.lines} | ${d.chars} | ${topGrps || '—'} |`)
		}
		lines.push('')
	}
	return lines
}
