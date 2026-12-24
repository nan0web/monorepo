#!/usr/bin/env node
/**
 * Release Guard: verifies that modified files in packages/*\/src or apps/*\/src
 * are declared in the latest release's Target Files (releases/X/Y/vX.Y.Z/task.md).
 * Packages/apps without `release:spec` or `test:release` in package.json are ignored.
 */

import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'

const ROOT = process.cwd()

/**
 * Parse semver tuple from vX.Y.Z
 * @param {string} name
 * @returns {[number, number, number] | null}
 */
export function parseVersion(name) {
	const m = name.match(/^v?(\d+)\.(\d+)\.(\d+)$/)
	if (!m) return null
	return [Number(m[1]), Number(m[2]), Number(m[3])]
}

/**
 * Check whether a release directory's task.md frontmatter marks it as draft.
 * @param {string} verDir
 * @returns {boolean}
 */
function isDraftRelease(verDir) {
	const taskMdPath = path.join(verDir, 'task.md')
	if (!fs.existsSync(taskMdPath)) return false
	const content = fs.readFileSync(taskMdPath, 'utf8')
	const fm = content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
	if (!fm) return false
	return /^\s*status\s*:\s*["']?draft["']?\s*$/mi.test(fm[1])
}

/**
 * Find the latest non-draft release directory under <pkgDir>/releases/X/Y/vX.Y.Z
 * @param {string} pkgDir
 * @returns {string | null}
 */
export function findLatestReleaseDir(pkgDir) {
	const releasesRoot = path.join(pkgDir, 'releases')
	if (!fs.existsSync(releasesRoot)) return null

	let best = null
	let bestVer = [-1, -1, -1]

	for (const major of fs.readdirSync(releasesRoot)) {
		const majorDir = path.join(releasesRoot, major)
		if (!fs.statSync(majorDir).isDirectory() || !/^\d+$/.test(major)) continue
		for (const minor of fs.readdirSync(majorDir)) {
			const minorDir = path.join(majorDir, minor)
			if (!fs.statSync(minorDir).isDirectory() || !/^\d+$/.test(minor)) continue
			for (const verName of fs.readdirSync(minorDir)) {
				const verDir = path.join(minorDir, verName)
				if (!fs.statSync(verDir).isDirectory()) continue
				const ver = parseVersion(verName)
				if (!ver) continue
				if (isDraftRelease(verDir)) continue
				if (
					ver[0] > bestVer[0] ||
					(ver[0] === bestVer[0] && ver[1] > bestVer[1]) ||
					(ver[0] === bestVer[0] && ver[1] === bestVer[1] && ver[2] > bestVer[2])
				) {
					bestVer = ver
					best = verDir
				}
			}
		}
	}
	return best
}

/**
 * Extract target file paths from task.md `## Target Files` section.
 * @param {string} taskMd
 * @returns {string[]}
 */
export function parseTargetFiles(taskMd) {
	const sectionMatch = taskMd.match(/##\s+Target Files([\s\S]*?)(?:\n##\s|$)/i)
	if (!sectionMatch) return []
	const lines = sectionMatch[1].split('\n')
	const targets = []
	for (const line of lines) {
		const matches = line.matchAll(/`([^`]+)`/g)
		for (const m of matches) {
			const val = m[1].trim()
			if (val && !/^\[?(NEW|MODIFY|DELETE|UPDATE)\]?$/i.test(val)) {
				targets.push(val)
			}
		}
	}
	return targets
}

/**
 * Check if a relative file path is covered by targetFiles entries.
 * @param {string} relFile
 * @param {string[]} targets
 * @returns {boolean}
 */
export function isFileCovered(relFile, targets) {
	for (const t of targets) {
		const braceMatch = t.match(/^(.*)\{([^}]+)\}(.*)$/)
		if (braceMatch) {
			const expanded = braceMatch[2]
				.split(',')
				.map((part) => `${braceMatch[1]}${part.trim()}${braceMatch[3]}`)
			if (isFileCovered(relFile, expanded)) return true
			continue
		}
		if (t === relFile) return true
		if (t.endsWith('/') && relFile.startsWith(t)) return true
		if (t.includes('*')) {
			const prefix = t.split('*')[0]
			if (relFile.startsWith(prefix)) return true
		}
	}
	return false
}

/**
 * Run release-guard on a list of changed repo-relative file paths.
 * @param {string[]} changedFiles
 * @param {string} [rootDir]
 * @param {string[]} [targets] Optional list of package/app paths to filter (e.g. ['apps/llimo.v3', 'packages/i18n'])
 * @returns {{ ok: boolean, errors: string[], checked: number }}
 */
export function checkReleaseGuard(changedFiles, rootDir = ROOT, targets = []) {
	const errors = []
	const reportedReleaseMissing = new Set()
	const filterSet = new Set(
		targets
			.map((t) => t.replace(/^\.\//, '').replace(/\/+$/, ''))
			.filter(Boolean)
	)
	let checked = 0

	for (const file of changedFiles) {
		const m = file.match(/^((?:packages|apps)\/[^/]+)\/(src\/.+)$/)
		if (!m) continue

		const pkgRel = m[1]
		if (filterSet.size > 0 && !filterSet.has(pkgRel)) continue
		const fileRel = m[2]
		const pkgDir = path.join(rootDir, pkgRel)
		const pkgJsonPath = path.join(pkgDir, 'package.json')
		if (!fs.existsSync(pkgJsonPath)) continue

		const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'))
		const scripts = pkgJson.scripts || {}
		if (!scripts['release:spec'] && !scripts['test:release']) continue

		checked++
		const latestDir = findLatestReleaseDir(pkgDir)
		if (!latestDir) {
			if (!reportedReleaseMissing.has(pkgRel)) {
				reportedReleaseMissing.add(pkgRel)
				errors.push(`${pkgRel}: missing releases/X/Y/vX.Y.Z/ for ${fileRel}`)
			}
			continue
		}

		if (!reportedReleaseMissing.has(latestDir)) {
			reportedReleaseMissing.add(latestDir)
			for (const reqFile of ['task.md', 'user.md', 'task.spec.js']) {
				if (!fs.existsSync(path.join(latestDir, reqFile))) {
					errors.push(`${path.relative(rootDir, latestDir)}: missing ${reqFile}`)
				}
			}
		}

		const taskMdPath = path.join(latestDir, 'task.md')
		if (fs.existsSync(taskMdPath)) {
			const targets = parseTargetFiles(fs.readFileSync(taskMdPath, 'utf8'))
			if (!isFileCovered(fileRel, targets)) {
				errors.push(
					`${pkgRel}: ${fileRel} is not listed in ${path.relative(rootDir, taskMdPath)} Target Files`
				)
			}
		}
	}

	return { ok: errors.length === 0, errors, checked }
}

if (import.meta.url === `file://${process.argv[1]}`) {
	const args = process.argv.slice(2)
	const staged = args.includes('--staged')
	const targets = args.filter((a) => !a.startsWith('-'))
	const cmd = staged
		? 'git diff --cached --name-only'
		: 'git diff --name-only HEAD'
	const out = execSync(cmd, { encoding: 'utf8', cwd: ROOT }).trim()
	const files = out ? out.split('\n').filter(Boolean) : []
	const res = checkReleaseGuard(files, ROOT, targets)
	if (!res.ok) {
		console.error('❌ Release Guard failed:')
		for (const err of res.errors) console.error(`  - ${err}`)
		process.exit(1)
	}
	const scope = targets.length > 0 ? ` for ${targets.join(', ')}` : ''
	console.log(`✅ Release Guard passed (${res.checked} guarded src files checked${scope}).`)
}
