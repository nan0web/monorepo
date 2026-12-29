import { show, ask } from '@nan0web/ui'
import { applyBoundaries } from '@nan0web/cnai'
import { BoundaryProtocol } from '../../co/BoundaryProtocol.js'

const SEARCH_REPLACE_RE =
	/<<<<<<< SEARCH\r?\n([\s\S]*?)\r?\n=======\r?\n([\s\S]*?)\r?\n>>>>>>> REPLACE/g

/**
 * Counts exact non-overlapping occurrences of needle in haystack.
 * @param {string} haystack
 * @param {string} needle
 * @returns {number}
 */
function countOccurrences(haystack, needle) {
	if (!needle) return 0
	let count = 0
	let pos = 0
	while ((pos = haystack.indexOf(needle, pos)) !== -1) {
		count++
		pos += needle.length
	}
	return count
}

/**
 * Applies strict SEARCH/REPLACE blocks to original content.
 * Throws if any SEARCH block matches 0 times or more than 1 time.
 * @param {string} original
 * @param {string} content
 * @returns {string}
 */
export function applySearchReplace(original, content) {
	const matches = [...String(content).matchAll(SEARCH_REPLACE_RE)]
	if (matches.length === 0) return content

	let updated = String(original).replace(/\r\n/g, '\n')
	for (const match of matches) {
		const search = match[1].replace(/\r\n/g, '\n')
		const replace = match[2].replace(/\r\n/g, '\n')
		const count = countOccurrences(updated, search)
		if (count === 0) {
			throw new Error('SEARCH block not found')
		}
		if (count > 1) {
			throw new Error(`ambiguous match: found ${count} times`)
		}
		updated = updated.replace(search, () => replace)
	}
	return updated
}

/**
 * Applies partial SEARCH/REPLACE edits or returns full replacement content.
 * @param {string} original
 * @param {string} patchText
 * @returns {string}
 */
export function applyPatch(original, patchText) {
	if (String(patchText).includes('<<<<<<< SEARCH')) {
		return applySearchReplace(original, patchText)
	}
	return patchText
}

function collectRequestedGetTargets(files) {
	const targets = new Set()
	for (const f of files || []) {
		if (f?.filename !== '@get') continue
		for (const line of String(f.content || '').split(/\r?\n/)) {
			const cleaned = line.trim().replace(/^\.\//, '')
			if (cleaned) targets.add(cleaned)
		}
	}
	return targets
}

/**
 * Validates and applies file updates from a parsed boundary response.
 * @param {any} session ChatSessionModel instance
 * @param {{ files: Array<{ filename: string, content: string, startLine?: number, lineCount?: number }> }} parsed
 * @param {Record<string, string>} UI
 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, boolean | number | string[], any>}
 */
export async function* processFileChanges(session, parsed, UI) {
	const { t, os, db } = session._
	const requestedReads = collectRequestedGetTargets(parsed.files)
	const skippedWarnings = new Set()
	const filesToSave = []
	for (const f of parsed.files) {
		if (!f.filename || f.filename.startsWith('@')) continue
		const normalized = f.filename.trim().replace(/^\.\//, '')
		if (requestedReads.has(normalized)) {
			if (!skippedWarnings.has(normalized)) {
				skippedWarnings.add(normalized)
				yield show(`Skipped ungrounded write for ${f.filename}: @get requested in the same response.`, 'warn')
			}
			continue
		}
		filesToSave.push(f)
	}
	if (filesToSave.length === 0) return []

	yield show(t(UI.files_to_save), 'success')
	for (const file of filesToSave) yield show(`- ${file.filename}`)

	if (!session.autoVerify) {
		const res = yield ask('confirm', {
			help: t(UI.confirm_save_files),
			hint: 'confirm',
			default: true,
		})
		if (!res || res.cancelled || res.value !== true) {
			yield show(t(UI.file_changes_discarded), 'warn')
			return false
		}
	}
	if (!db) throw new Error('DB is required')

	const modifiedFiles = []
	const filesNotSaved = []
	for (const file of filesToSave) {
		try {
			const orig = (await os.exists(file.filename)) ? await os.readFile(file.filename) : ''
			const finalContent =
				file.startLine !== undefined && file.lineCount !== undefined
					? applyBoundaries(
							{ [file.filename]: orig },
							{ [`${file.filename}:${file.startLine}:${file.lineCount}`]: file.content.trimEnd() }
						)[file.filename]
					: applyPatch(orig, file.content)

			const validation = BoundaryProtocol.validateFileContent(file.filename, finalContent)
			if (!validation.valid) {
				yield show(t(UI.syntax_error, { filename: file.filename, error: validation.error }), 'error')
				filesNotSaved.push(file.filename)
				continue
			}
			const saved = await db.saveFile(file.filename, finalContent)
			if (saved === false) {
				yield show(t(UI.syntax_error, { filename: file.filename, error: 'Failed to save file' }), 'error')
				filesNotSaved.push(file.filename)
				continue
			}
			modifiedFiles.push(file.filename)
			yield show(t(UI.saved_file, { filename: file.filename }), 'success')
			await session.logTrace({ type: 'file_save', path: file.filename, bytes: finalContent.length })
		} catch (/** @type {any} */ e) {
			yield show(t(UI.syntax_error, { filename: file.filename, error: e.message }), 'error')
			filesNotSaved.push(file.filename)
		}
	}

	if (filesNotSaved.length > 0) {
		yield show(t(UI.files_not_saved, { count: filesNotSaved.length }), 'error')
	}

	if (modifiedFiles.includes('package.json')) {
		yield show('Detected package.json change. Installing dependencies...', 'info')
		const hasPnpm =
			(await os.exists('pnpm-lock.yaml')) ||
			(await os.exists('../../pnpm-lock.yaml')) ||
			(await os.exists('../../../pnpm-lock.yaml'))
		const installCmd = hasPnpm ? 'pnpm install' : 'npm install'
		yield show(`Running: ${installCmd}...`, 'info')
		const installResult = await os.executeCommand(installCmd)
		yield show(
			installResult.code === 0
				? 'Dependencies installed successfully.'
				: `Dependencies installation failed: ${installResult.stderr || installResult.stdout}`,
			installResult.code === 0 ? 'success' : 'warn'
		)
	}
	return modifiedFiles
}
