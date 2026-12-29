import { ModelAsApp, render, result, show } from '@nan0web/ui'
import { InputPacker } from '../app/chat/InputPacker.js'
import { StrictBoundaryInterpreter } from '../../utils/StrictBoundaryInterpreter.js'

/**
 * Formats an array of file entries into strict `---boundary:path---` blocks.
 * @param {Array<{ filename: string, content: string }>} files
 * @returns {string}
 */
export function formatBoundaryBlocks(files = []) {
	return files
		.map(({ filename, content }) => {
			const clean = String(content ?? '').replace(/\n$/, '')
			return `---boundary:${filename}---\n${clean}\n---boundary---`
		})
		.join('\n\n')
}

/**
 * PackCommand — packs checklist/paths into strict boundary format (stdout/file friendly for pbcopy).
 */
export class PackCommand extends ModelAsApp {
	static alias = 'pack'
	static UI = {
		packed: 'Packed {$count} file(s) in boundary format',
		noInput: 'No input provided for packing',
	}

	static input = {
		help: 'Input markdown checklist file or glob/path (reads stdin if omitted)',
		default: '',
		positional: true,
	}

	static output = {
		help: 'Optional output file path (prints to stdout when empty, convenient for pbcopy)',
		default: '',
		positional: true,
	}

	/**
	 * @param {Partial<PackCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} */ this.input
		/** @type {string} */ this.output
	}

	async *run() {
		const { db, os, t = (v) => v } = /** @type {any} */ (this._)
		const raw = this.input || ''
		if (!raw.trim()) {
			yield show(t(PackCommand.UI.noInput), 'warn')
			return result({ status: 'failed', reason: 'no_input' })
		}

		const injected = new Map()
		const packer = new InputPacker({ db, os, injectedFiles: injected })
		const text = await packer.pack(raw)

		if (this.output && db && typeof db.saveDocument === 'function') {
			await db.saveDocument(this.output, text)
			yield show(t(PackCommand.UI.packed).replace('{$count}', String(injected.size)), 'success')
			return result({ status: 'ok', output: this.output, count: injected.size })
		}

		yield render(text)
		return result({ status: 'ok', text, count: injected.size })
	}
}

/**
 * UnpackCommand — parses strict boundary output (stdin/file friendly for pbpaste) and writes files.
 */
export class UnpackCommand extends ModelAsApp {
	static alias = 'unpack'
	static UI = {
		noInput: 'No boundary content provided',
		invalid: 'Invalid boundary format',
		dryRun: 'Dry run: would write {$count} file(s)',
		written: 'Written {$count} file(s)',
	}

	static input = {
		help: 'Path to boundary markdown file (reads content directly if provided)',
		default: '',
		positional: true,
	}

	static dry = {
		help: 'Preview files without writing changes',
		type: 'boolean',
		default: false,
	}

	/**
	 * @param {Partial<UnpackCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} */ this.input
		/** @type {boolean} */ this.dry
	}

	async *run() {
		const { db, t = (v) => v } = /** @type {any} */ (this._)
		let content = this.input || ''
		if (content && db && typeof db.loadDocument === 'function' && !content.includes('---boundary')) {
			try {
				const loaded = await db.loadDocument(content)
				if (typeof loaded === 'string') content = loaded
			} catch {
				// Keep raw content when input is not a DB document
			}
		}
		if (!content.trim()) {
			yield show(t(UnpackCommand.UI.noInput), 'warn')
			return result({ status: 'failed', reason: 'no_input' })
		}

		const parsed = StrictBoundaryInterpreter.parse(content)
		if (!parsed.isValid) {
			yield show(parsed.error || t(UnpackCommand.UI.invalid), 'error')
			return result({ status: 'failed', error: parsed.error })
		}

		const fileEntries = parsed.files.filter((f) => f.filename && !f.filename.startsWith('@'))
		if (this.dry) {
			yield show(t(UnpackCommand.UI.dryRun).replace('{$count}', String(fileEntries.length)), 'info')
			return result({ status: 'ok', dry: true, files: fileEntries.map((f) => f.filename) })
		}

		if (db && typeof db.saveDocument === 'function') {
			for (const entry of fileEntries) {
				await db.saveDocument(entry.filename, entry.content)
			}
		}
		yield show(t(UnpackCommand.UI.written).replace('{$count}', String(fileEntries.length)), 'success')
		return result({ status: 'ok', dry: false, files: fileEntries.map((f) => f.filename) })
	}
}
