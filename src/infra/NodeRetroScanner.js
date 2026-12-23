import path from 'node:path'
import { execFileSync } from 'node:child_process'
import DBFS from '@nan0web/db-fs'
import { RetroScannerPort } from '../ports/RetroScannerPort.js'
import {
	GENERATED_DIRS,
	TEXT_EXTENSIONS,
	getLogicalDay,
	isExcludedPath,
	isGeneratedPath,
	parseGitLogNumstat,
} from '../domain/retro/RetroTimeline.js'

/**
 * Runs git command safely in cwd and returns stdout or empty string.
 * @param {string} cwd
 * @param {string[]} args
 * @returns {string}
 */
function runGit(cwd, args) {
	try {
		return execFileSync('git', ['-C', cwd, ...args], {
			encoding: 'utf8',
			maxBuffer: 16 * 1024 * 1024,
			stdio: ['ignore', 'pipe', 'ignore'],
		})
	} catch {
		return ''
	}
}

/**
 * Counts lines and characters of a text file via DBFS (skips binary or >2MB files).
 * @param {DBFS} db
 * @param {string} fullPath
 * @returns {Promise<{ lines: number, chars: number }>}
 */
async function countTextMetrics(db, fullPath) {
	const ext = path.extname(fullPath).toLowerCase()
	if (!TEXT_EXTENSIONS.has(ext)) return { lines: 0, chars: 0 }
	try {
		const stat = await db.stat(fullPath)
		if (stat?.size > 2 * 1024 * 1024) return { lines: 0, chars: 0 }
		const text = await db.loadDocument(fullPath, '')
		if (typeof text !== 'string') return { lines: 0, chars: 0 }
		return { lines: text ? text.split('\n').length : 0, chars: text.length }
	} catch {
		return { lines: 0, chars: 0 }
	}
}

/**
 * Node.js filesystem + git/pnpm implementation of RetroScannerPort.
 */
export class NodeRetroScanner extends RetroScannerPort {
	/** @param {DBFS} [db] */
	constructor(db = new DBFS()) {
		super()
		this.db = db
	}

	/** @override */
	async exists(dir) {
		try {
			const stat = await this.db.stat(dir)
			return Boolean(stat)
		} catch {
			return false
		}
	}

	/** @override */
	async readText(filePath) {
		try {
			const content = await this.db.loadDocument(filePath, null)
			return typeof content === 'string' ? content : null
		} catch {
			return null
		}
	}

	/** @override */
	async findGitRepos(rootDir, maxDepth = 5) {
		const repos = []
		const walk = async (dir, depth) => {
			if (depth > maxDepth) return
			let entries
			try {
				entries = await this.db.listDir(dir)
			} catch {
				return
			}
			if (entries.some((e) => (e.name || e) === '.git')) repos.push(dir)
			for (const entry of entries) {
				const name = entry.name || entry
				if (GENERATED_DIRS.has(name)) continue
				const full = path.join(dir, name)
				try {
					const stat = await this.db.stat(full)
					if (stat?.isDirectory?.()) await walk(full, depth + 1)
				} catch {}
			}
		}
		await walk(rootDir, 0)
		return repos.sort()
	}

	/** @override */
	collectRepoCommits(repoDir, rootDir, sinceIso, dayStartHour) {
		const relRepo = path.relative(rootDir, repoDir) || path.basename(repoDir)
		const raw = runGit(repoDir, [
			'log',
			`--since=${sinceIso}`,
			'--no-merges',
			'--format=__COMMIT__|%h|%aI|%s',
			'--numstat',
		])
		return raw.trim() ? parseGitLogNumstat(raw, relRepo, dayStartHour) : []
	}

	/** @override */
	collectRepoDirty(repoDir, rootDir) {
		const statusRaw = runGit(repoDir, ['status', '--porcelain'])
		if (!statusRaw.trim()) return null
		const files = statusRaw
			.split('\n')
			.filter((l) => l.trim())
			.map((l) => ({ status: l.slice(0, 2).trim(), path: l.slice(3).trim().replace(/^"(.*)"$/, '$1') }))
			.filter((f) => !isGeneratedPath(f.path))
		if (!files.length) return null

		let added = 0
		let deleted = 0
		for (const line of runGit(repoDir, ['diff', '--numstat']).split('\n')) {
			const m = line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/)
			if (!m || isGeneratedPath(m[3])) continue
			added += m[1] === '-' ? 0 : Number(m[1])
			deleted += m[2] === '-' ? 0 : Number(m[2])
		}
		const relRepo = path.relative(rootDir, repoDir) || path.basename(repoDir)
		return { repo: relRepo, files, added, deleted }
	}

	/** @override */
	async collectModifiedFiles(rootDir, sinceMs, { dayStartHour = 4, excludes = [] } = {}) {
		const results = []
		const walk = async (dir) => {
			let entries
			try {
				entries = await this.db.listDir(dir)
			} catch {
				return
			}
			for (const entry of entries) {
				const name = entry.name || entry
				const full = path.join(dir, name)
				const rel = path.relative(rootDir, full)
				if (isExcludedPath(rel, excludes)) continue
				try {
					const stat = await this.db.stat(full)
					if (stat?.isDirectory?.()) {
						if (!GENERATED_DIRS.has(name)) await walk(full)
					} else if (!isGeneratedPath(rel) && stat?.mtimeMs >= sinceMs) {
						const { lines, chars } = await countTextMetrics(this.db, full)
						results.push({
							path: rel,
							mtime: stat.mtime,
							logicalDay: getLogicalDay(stat.mtime, dayStartHour),
							lines,
							chars,
						})
					}
				} catch {}
			}
		}
		await walk(rootDir)
		return results.sort((a, b) => b.mtime.getTime() - a.mtime.getTime())
	}

	/** @override */
	async collectNpmReleases(pkgDirs, rootDir, sinceMs) {
		const published = []
		const seen = new Set()
		for (const dir of pkgDirs) {
			const pkgPath = path.join(rootDir, dir, 'package.json')
			try {
				const pkg = await this.db.loadDocument(pkgPath, null)
				if (!pkg?.name || pkg.private || seen.has(pkg.name)) continue
				seen.add(pkg.name)
				const out = execFileSync('pnpm', ['info', pkg.name, 'time', '--json'], {
					encoding: 'utf8',
					timeout: 8000,
					stdio: ['ignore', 'pipe', 'ignore'],
				})
				for (const [ver, iso] of Object.entries(JSON.parse(out))) {
					if (ver !== 'created' && ver !== 'modified' && new Date(iso).getTime() >= sinceMs) {
						published.push({ name: pkg.name, version: ver, publishedAt: iso })
					}
				}
			} catch {}
		}
		return published.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
	}
}
