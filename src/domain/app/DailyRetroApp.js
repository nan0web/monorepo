import { ModelAsApp, progress, show, result } from '@nan0web/ui'
import { RetroScannerPort } from '../../ports/RetroScannerPort.js'
import { RetroReportModel } from '../retro/RetroReportModel.js'
import { calculateDayEfficiency, parseTodoEfficiency } from '../retro/RetroEfficiency.js'
import { buildDailyTimeline, formatLocalDate, formatMarkdownReport, getLogicalDay, isReleaseCommit } from '../retro/RetroTimeline.js'

const SEVEN_IOS_ROOTS = ['/Users/i/i', '/Users/i/we', '/Users/i/7i', '/Users/i/env', '/Users/i/src', '/Users/i/arch']

/**
 * DailyRetroApp — ModelAsApp for daily retrospective analytics across git repos & 7iOS domains.
 */
export class DailyRetroApp extends ModelAsApp {
	static alias = 'retro'

	static UI = {
		title: 'Daily Retrospective Analytics',
		discovering: 'Discovering git repositories in {root}...',
		scanningRepo: 'Scanning repo {repo} ({current}/{total})...',
		scanningFiles: 'Scanning modified files in {root}...',
		scanningNpm: 'Checking npm releases for {count} packages...',
		saved: 'Report saved to {path}',
	}

	static hours = { type: 'number', default: 20, help: 'Lookback window in hours (default: 20)' }
	static days = { type: 'number', help: 'Lookback window in logical days (overrides --hours)' }
	static dayStartHour = { type: 'number', default: 4, help: 'Logical day start hour (default: 4)' }
	static roots = { type: 'array', default: ['/Users/i/src'], help: 'Root directories to scan' }
	static excludes = { type: 'array', default: [], help: 'Path patterns to exclude from mtime scan' }
	static sevenIos = { type: 'boolean', default: false, help: 'Scan all 7iOS domains (--7ios)' }
	static npm = { type: 'boolean', default: false, help: 'Check npm registry publish times' }
	static save = { type: 'string', help: 'Save Markdown report via $db to path' }
	static json = { type: 'boolean', default: false, help: 'Output structured JSON report' }
	static help = { type: 'boolean', default: false, alias: 'h', help: 'Show help' }

	/**
	 * @param {Partial<DailyRetroApp>} [data]
	 * @param {import('@nan0web/types').ModelOptions & { scanner?: RetroScannerPort }} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {number} */ this.hours
		/** @type {number|undefined} */ this.days
		/** @type {number} */ this.dayStartHour
		/** @type {string[]} */ this.roots
		/** @type {string[]} */ this.excludes
		/** @type {boolean} */ this.sevenIos
		/** @type {boolean} */ this.npm
		/** @type {string|undefined} */ this.save
		/** @type {boolean} */ this.json
		/** @type {boolean} */ this.help
		/** @type {RetroScannerPort} */ this.$scanner = options.scanner || new RetroScannerPort()
	}

	/**
	 * Resolves time window (`sinceDate` and list of `allDays`).
	 * @returns {{ sinceDate: Date, allDays: string[] }}
	 */
	_resolveWindow() {
		const now = new Date()
		const allDays = []
		if (this.days) {
			const [y, m, d] = getLogicalDay(now, this.dayStartHour).split('-').map(Number)
			const endDay = new Date(y, m - 1, d, this.dayStartHour, 0, 0)
			const sinceDate = new Date(endDay.getTime() - (this.days - 1) * 24 * 3600_000)
			for (let i = 0; i < this.days; i++) {
				allDays.push(formatLocalDate(new Date(sinceDate.getTime() + i * 24 * 3600_000)))
			}
			return { sinceDate, allDays }
		}
		return { sinceDate: new Date(now.getTime() - this.hours * 3600_000), allDays }
	}

	/**
	 * Computes daily efficiency ($E_{day}\%$ + conversion) for timeline days.
	 * @param {Array<object>} timeline
	 * @param {Array<object>} dirtyRepos
	 * @returns {Array<object>}
	 */
	async _computeEfficiency(timeline, dirtyRepos) {
		const totalDirty = dirtyRepos.reduce((sum, d) => sum + (d.files?.length || 0), 0)
		const today = getLogicalDay(new Date(), this.dayStartHour)
		const results = []
		for (const entry of timeline) {
			const [y, m, d] = entry.day.split('-')
			const todoPath = `/Users/i/arch/diary/${y}/${m}/${d}/todo.md`
			const todoText = await this.$scanner.readText(todoPath)
			const parsed = parseTodoEfficiency(todoText || '')
			const dirtyFiles = entry.day === today ? totalDirty : 0
			results.push({
				day: entry.day,
				...parsed,
				conversion: calculateDayEfficiency({ commits: entry.commits, dirtyFiles, releases: entry.releases }),
			})
		}
		return results
	}

	/**
	 * Executes the retrospective scan yielding progress and result intents.
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
	 */
	async *run() {
		const { t } = this._
		if (this.help) {
			const fields = Object.entries(DailyRetroApp)
				.filter(([, v]) => v && typeof v === 'object' && 'help' in v)
				.map(([k, v]) => `- \`--${k}\` (${v.type || 'any'}${v.default !== undefined ? `, default: ${JSON.stringify(v.default)}` : ''}) — ${v.help}`)
			yield show(`# ${DailyRetroApp.UI.title}\n\n${fields.join('\n')}`, 'info')
			return
		}
		const rawRoots = Array.isArray(this.roots) ? this.roots : String(this.roots || '').split(',').map((s) => s.trim()).filter(Boolean)
		let activeRoots = rawRoots
		if (this.sevenIos) {
			activeRoots = []
			for (const d of SEVEN_IOS_ROOTS) {
				if (await this.$scanner.exists(d)) activeRoots.push(d)
			}
		}
		const { sinceDate, allDays } = this._resolveWindow()
		const sinceIso = sinceDate.toISOString()

		const commits = []
		const dirtyRepos = []
		const modifiedFiles = []
		const pkgDirs = new Set()

		for (const rootDir of activeRoots) {
			const rootLabel = rootDir.split('/').filter(Boolean).pop() || rootDir
			yield progress(t(DailyRetroApp.UI.discovering, { root: rootDir }), 0, 100, 'retro')
			const repos = await this.$scanner.findGitRepos(rootDir, 5)
			const total = Math.max(1, repos.length + 1)

			for (let i = 0; i < repos.length; i++) {
				const repoDir = repos[i]
				const repoName = repoDir.split('/').pop() || repoDir
				yield progress(t(DailyRetroApp.UI.scanningRepo, { repo: repoName, current: i + 1, total: repos.length }), i + 1, total, 'retro')
				const repoCommits = this.$scanner.collectRepoCommits(repoDir, rootDir, sinceIso, this.dayStartHour)
				for (const c of repoCommits) {
					c.repo = `${rootLabel}/${c.repo}`
					if (this.npm) {
						for (const f of c.files) {
							if (f.path.endsWith('package.json') || isReleaseCommit(c)) {
								const dir = f.path.includes('/') ? f.path.slice(0, f.path.lastIndexOf('/')) : ''
								pkgDirs.add(dir ? `${repoDir}/${dir}` : repoDir)
							}
						}
					}
				}
				commits.push(...repoCommits)
				const dirty = this.$scanner.collectRepoDirty(repoDir, rootDir)
				if (dirty) dirtyRepos.push({ ...dirty, repo: `${rootLabel}/${dirty.repo}` })
			}

			yield progress(t(DailyRetroApp.UI.scanningFiles, { root: rootDir }), total, total, 'retro')
			for (const m of await this.$scanner.collectModifiedFiles(rootDir, sinceDate.getTime(), { dayStartHour: this.dayStartHour, excludes: this.excludes })) {
				modifiedFiles.push({ ...m, path: `${rootLabel}/${m.path}` })
			}
		}

		commits.sort((a, b) => b.date.getTime() - a.date.getTime())
		const timeline = buildDailyTimeline(commits, allDays)
		const npmReleases = this.npm ? await this.$scanner.collectNpmReleases(Array.from(pkgDirs), '', sinceDate.getTime()) : []
		const efficiency = await this._computeEfficiency(timeline, dirtyRepos)

		const report = new RetroReportModel({
			hours: this.hours, days: this.days, dayStartHour: this.dayStartHour,
			timeline, commits, dirtyRepos, modifiedFiles, npmReleases, efficiency,
		})

		if (this.save) {
			const md = formatMarkdownReport(report)
			await this.$db.saveDocument(this.save, md)
			yield show(t(DailyRetroApp.UI.saved, { path: this.save }), 'info')
			return
		}
		if (this.json) {
			return yield result(report)
		}
		yield show(formatMarkdownReport(report), 'info')
	}
}
