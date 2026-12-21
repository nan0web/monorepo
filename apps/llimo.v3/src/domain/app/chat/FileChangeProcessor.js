import { show, ask } from '@nan0web/ui'
import { applyBoundaries } from '@nan0web/ai'
import { BoundaryProtocol } from '../../co/BoundaryProtocol.js'

/**
 * Simple diff patch applicator supporting basic unified diff or +/- line changes.
 * @param {string} original
 * @param {string} patchText
 * @returns {string}
 */
export function applyPatch(original, patchText) {
	const originalLines = original.split(/\r?\n/)
	const patchLines = patchText.split(/\r?\n/)
	if (!patchLines.some((line) => line.startsWith('+') || line.startsWith('-'))) {
		return patchText
	}

	const resultLines = []
	let origIdx = 0
	for (const patchLine of patchLines) {
		if (patchLine.startsWith('@@')) continue
		if (patchLine.startsWith('-')) {
			const toRemove = patchLine.slice(1)
			if (originalLines[origIdx]?.trim() === toRemove.trim()) origIdx++
		} else if (patchLine.startsWith('+')) {
			resultLines.push(patchLine.slice(1))
		} else {
			const content = patchLine.startsWith(' ') ? patchLine.slice(1) : patchLine
			if (originalLines[origIdx]?.trim() === content.trim()) {
				resultLines.push(originalLines[origIdx])
				origIdx++
			} else {
				resultLines.push(content)
			}
		}
	}
	while (origIdx < originalLines.length) resultLines.push(originalLines[origIdx++])
	return resultLines.join('\n')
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
	const filesToSave = parsed.files.filter((f) => f.filename && !f.filename.startsWith('@'))
	if (filesToSave.length === 0) return 0

	yield show(t(UI.files_to_save), 'success')
	for (const file of filesToSave) yield show(file.filename)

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
			await db.saveFile(file.filename, finalContent)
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
