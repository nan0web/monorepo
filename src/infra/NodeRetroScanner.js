import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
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
 * Counts lines and characters of a text file (skips binary or >2MB files).
 * @param {string} fullPath
 * @returns {{ lines: number, chars: number }}
 */
function countTextMetrics(fullPath) {
	const ext = path.extname(fullPath).toLowerCase()
	if (!TEXT_EXTENSIONS.has(ext)) return { lines: 0, chars: 0 }
	try {
		const stat = fs.statSync(fullPath)
		if (stat.size > 2 * 1024 * 1024) return { lines: 0, chars: 0 }
		const text = fs.readFileSync(fullPath, 'utf8')
		return { lines: text ? text.split('\n').length : 0, chars: text.length }
	} catch {
		return { lines: 0, chars: 0 }
	}
}

/**
 * Node.js filesystem + git/pnpm implementation of RetroScannerPort.
 */
export class NodeRetroScanner extends RetroScannerPort {
	/** @override */
	exists(dir) {
		return fs.existsSync(dir)
	}

	/** @override */
	readText(filePath) {
		try {
			return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : null
		} catch {
			return null
		}
	}

	/** @override */
	findGitRepos(rootDir, maxDepth = 5) {
		const repos = []
		const walk = (dir, depth) => {
			if (depth > maxDepth) return
			let entries
			try {
				entries = fs.readdirSync(dir, { withFileTypes: true })
			} catch {
				return
			}
			if (entries.some((e) => e.name === '.git' && e.isDirectory())) repos.push(dir)
			for (const entry of entries) {
				if (entry.isDirectory() && !GENERATED_DIRS.has(entry.name)) {
					walk(path.join(dir, entry.name), depth + 1)
				}
			}
		}
		walk(rootDir, 0)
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
	collectModifiedFiles(rootDir, sinceMs, { dayStartHour = 4, excludes = [] } = {}) {
		const results = []
		const walk = (dir) => {
			let entries
			try {
				entries = fs.readdirSync(dir, { withFileTypes: true })
			} catch {
				return
			}
			for (const entry of entries) {
				const full = path.join(dir, entry.name)
				const rel = path.relative(rootDir, full)
				if (isExcludedPath(rel, excludes)) continue
				if (entry.isDirectory()) {
					if (!GENERATED_DIRS.has(entry.name)) walk(full)
				} else if (entry.isFile() && !isGeneratedPath(rel)) {
					try {
						const stat = fs.statSync(full)
						if (stat.mtimeMs >= sinceMs) {
							const { lines, chars } = countTextMetrics(full)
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
		}
		walk(rootDir)
		return results.sort((a, b) => b.mtime.getTime() - a.mtime.getTime())
	}

	/** @override */
	collectNpmReleases(pkgDirs, rootDir, sinceMs) {
		const published = []
		const seen = new Set()
		for (const dir of pkgDirs) {
			const pkgPath = path.join(rootDir, dir, 'package.json')
			if (!fs.existsSync(pkgPath)) continue
			try {
				const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
				if (!pkg.name || pkg.private || seen.has(pkg.name)) continue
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
