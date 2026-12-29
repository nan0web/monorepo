import { show, ask } from '@nan0web/ui'

const LONG_ANSWER_THRESHOLD = 10

const DEFAULT_UI = {
	readOption: 'Прочитати відповідь: "{preview}"',
	saveOption: 'Зберегти відповідь у файл',
	openOption: 'Відкрити відповідь у редакторі (VS Code / $EDITOR)',
	continueOption: 'Продовжити чат',
	exitOption: 'Завершити чат',
	menuPrompt: 'Відповідь ({lines} рядків):',
	savePathPrompt: 'Шлях до файлу для збереження:',
	savedTo: 'Збережено у файл: {path}',
	saveFailed: 'Не вдалося зберегти файл: {error}',
	editorOpened: 'Відкрито у редакторі: {editor} {path}',
	editorFailed: 'Не вдалося відкрити редактор: {error}',
}

function getPreview(text, maxWidth = 52) {
	const firstLine = String(text || '').split('\n').map((l) => l.trim()).find(Boolean) || ''
	if (firstLine.length <= maxWidth) return firstLine
	return `${firstLine.slice(0, maxWidth - 1).trimEnd()}…`
}

async function saveAnswerFile(text, filePath, { db, os }) {
	if (typeof db?.saveFile === 'function') {
		await db.saveFile(filePath, text)
		return filePath
	}
	if (typeof os?.writeFile === 'function') {
		await os.writeFile(filePath, text)
		return filePath
	}
	throw new Error('No writable file port available')
}

/**
 * Presents a model answer directly if <= 10 lines (or non-TTY),
 * otherwise shows an interactive 5-option action menu.
 * @param {string} text
 * @param {{ t?: Function, db?: any, os?: any, isTTY?: boolean, columns?: number, ui?: Record<string, string> }} [ctx]
 * @returns {AsyncGenerator<any, 'continue' | 'exit', any>}
 */
export async function* presentAnswer(text, ctx = {}) {
	const content = String(text || '').trim()
	if (!content) return 'continue'
	const t = typeof ctx.t === 'function' ? ctx.t : (tpl, vars = {}) => String(tpl).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))
	const ui = { ...DEFAULT_UI, ...(ctx.ui || {}) }
	const lines = content.split('\n').length
	const isTTY = typeof ctx.isTTY === 'boolean' ? ctx.isTTY : globalThis.process?.stdout?.isTTY !== false

	if (lines <= LONG_ANSWER_THRESHOLD || !isTTY) {
		yield show(content)
		return 'continue'
	}

	const maxCols = Number(ctx.columns) || Number(globalThis.process?.stdout?.columns) || 80
	const preview = getPreview(content, Math.max(20, maxCols - 32))
	const options = [
		{ title: t(ui.readOption, { preview }), value: 'read' },
		{ title: t(ui.saveOption), value: 'save' },
		{ title: t(ui.openOption), value: 'open' },
		{ title: t(ui.continueOption), value: 'continue' },
		{ title: t(ui.exitOption), value: 'exit' },
	]

	while (true) {
		const choice = yield ask('select', { help: t(ui.menuPrompt, { lines }), options, default: 'read' })
		if (!choice || choice.cancelled || choice.value === 'exit') return 'exit'
		if (choice.value === 'continue') return 'continue'
		if (choice.value === 'read') {
			yield show(content)
			continue
		}
		if (choice.value === 'save') {
			const res = yield ask('input', { help: t(ui.savePathPrompt), type: 'text' })
			const filePath = String(res?.value || '').trim()
			if (!res?.cancelled && filePath) {
				try {
					await saveAnswerFile(content, filePath, ctx)
					yield show(t(ui.savedTo, { path: filePath }), 'success')
				} catch (/** @type {any} */ err) {
					yield show(t(ui.saveFailed, { error: err?.message || String(err) }), 'error')
				}
			}
			continue
		}
		if (choice.value === 'open') {
			const editor = globalThis.process?.env?.EDITOR || 'code'
			const tmpPath = typeof ctx.db?.location === 'function' ? ctx.db.location('answer.md') : 'answer.md'
			try {
				await saveAnswerFile(content, tmpPath, ctx)
				if (typeof ctx.os?.executeCommand === 'function') {
					await ctx.os.executeCommand(`${editor} ${JSON.stringify(tmpPath)}`)
				}
				yield show(t(ui.editorOpened, { editor, path: tmpPath }), 'info')
			} catch (/** @type {any} */ err) {
				yield show(t(ui.editorFailed, { error: err?.message || String(err) }), 'error')
			}
		}
	}
}
