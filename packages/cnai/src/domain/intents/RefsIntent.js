import { ModelAsApp } from '@nan0web/ui-cli'
import { ask, show, result } from '@nan0web/ui'
import { DBFS } from '@nan0web/db-fs'
import { CallGraphIndex } from '@nan0web/inspect/domain/ast/CallGraphIndex'
import { FractalIndexer } from '../index/FractalIndexer.js'
import { MarkdownLinkChecker } from '../index/MarkdownLinkChecker.js'
import { filterByInclude, normalizePath } from '../utils/glob.js'

const CODE_EXT_RE = /\.(js|mjs|cjs|ts|tsx|jsx)$/

/**
 * RefsIntent — CLI command `cnai refs <target>` combining AST CallGraphIndex
 * for JS/TS symbols and Markdown link integrity checks via @nan0web/markdown.
 */
export class RefsIntent extends ModelAsApp {
	static alias = 'refs'
	static UI = {
		title: 'Reference & Link Integrity Checker',
		noTarget: 'Specify a symbol name, file/directory path, or --include glob.',
		noRefs: 'No references found for "{target}".',
		brokenFound: 'Found {count} broken markdown reference(s).',
		allValid: 'All {count} markdown reference(s) are valid.',
	}

	static target = {
		help: 'Symbol name, file path, or directory to inspect',
		type: 'string',
		positional: true,
		default: '',
	}

	static include = {
		help: 'Glob pattern to filter files (e.g. "**/AGENTS.md")',
		type: 'string',
		default: '',
	}

	static mode = {
		help: 'Mode: auto, code, or markdown',
		type: 'string',
		alias: 'm',
		options: ['auto', 'code', 'markdown'],
		default: 'auto',
	}

	static json = {
		help: 'Output results in JSON format',
		type: 'boolean',
		default: false,
	}

	/**
	 * @param {Partial<RefsIntent>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Symbol name, file path, or directory */ this.target
		/** @type {string} Glob include pattern */ this.include
		/** @type {'auto'|'code'|'markdown'} Check mode */ this.mode
		/** @type {boolean} Output JSON */ this.json
	}

	/**
	 * Resolves execution mode (code vs markdown).
	 * @returns {'code'|'markdown'}
	 */
	_resolveMode() {
		if (this.mode === 'code' || this.mode === 'markdown') return this.mode
		const target = String(this.target || '')
		if (!target || target === '.' || target.endsWith('.md') || target.includes('/')) {
			return 'markdown'
		}
		if (this.include && this.include.includes('.md')) return 'markdown'
		return 'code'
	}

	/**
	 * Scans JS/TS files with CallGraphIndex and returns matching symbol references.
	 * @param {any} db
	 * @param {string[]} files
	 */
	async _runCodeRefs(db, files) {
		const codeFiles = files.filter((f) => CODE_EXT_RE.test(f))
		/** @type {Array<{ path: string, content: string }>} */
		const inputs = []
		for (const file of codeFiles) {
			const content = await db.loadDocumentAs('.txt', file).catch(() => '')
			if (content && typeof content === 'string') inputs.push({ path: file, content })
		}
		const graph = new CallGraphIndex()
		graph.buildIndex(inputs)
		const references = graph.findReferences(this.target)
		return { mode: 'code', target: this.target, references, count: references.length }
	}

	/**
	 * Scans Markdown files for broken relative links and optional inbound references.
	 * @param {any} db
	 * @param {string[]} files
	 */
	async _runMarkdownRefs(db, files) {
		const target = normalizePath(this.target || '')
		let mdFiles = files.filter((f) => f.endsWith('.md'))
		let targetFile = ''
		if (target && target !== '.') {
			if (target.endsWith('.md')) {
				targetFile = target
			} else {
				mdFiles = mdFiles.filter((f) => f === target || f.startsWith(`${target}/`))
			}
		}
		const checker = new MarkdownLinkChecker()
		const report = await checker.checkIntegrity(db, mdFiles, { targetFile })
		return { mode: 'markdown', target: target || '.', ...report }
	}

	/**
	 * Formats report payload for human-readable terminal output.
	 * @param {any} payload
	 * @param {(key: string, vars?: any) => string} t
	 * @returns {{ text: string, level: 'info'|'success'|'error' }}
	 */
	_formatReport(payload, t) {
		if (payload.mode === 'code') {
			if (payload.count === 0) {
				return { text: t(RefsIntent.UI.noRefs, { target: payload.target }), level: 'info' }
			}
			const lines = payload.references.map(
				(/** @type {any} */ r) => `${r.file}:${r.line}:${r.column} [${r.kind}]`
			)
			return { text: lines.join('\n'), level: 'info' }
		}
		if (payload.broken.length > 0) {
			const header = t(RefsIntent.UI.brokenFound, { count: payload.broken.length })
			const lines = payload.broken.map(
				(/** @type {any} */ b) => `${b.source}:${b.line} [${b.kind}] -> ${b.target}`
			)
			return { text: `${header}\n${lines.join('\n')}`, level: 'error' }
		}
		return {
			text: t(RefsIntent.UI.allValid, { count: payload.totalLinks }),
			level: 'success',
		}
	}

	/**
	 * Renders help output for CLI or interactive viewer.
	 * @returns {AsyncGenerator<any, void, any>}
	 */
	async *_renderHelp() {
		const content = this.generateHelp()
		if (this.raw) {
			yield show(content, 'info', /** @type {any} */ ({ format: 'markdown', raw: true }))
			return
		}
		const title = /** @type {any} */ (this.constructor).UI?.title || 'Help'
		yield ask('help', { content, title: `${title} Help`, hint: 'content-viewer' })
	}

	/**
	 * Executes `cnai refs`.
	 * @returns {AsyncGenerator<any, any, any>}
	 */
	async *run() {
		const opts = /** @type {any} */ (this._)
		const t = opts.t || ((/** @type {string} */ s) => s)
		if (this.help) return yield* this._renderHelp()
		const mode = this._resolveMode()
		if (mode === 'code' && !this.target) {
			yield show(t(RefsIntent.UI.noTarget), 'error')
			return result({ success: false })
		}
		const db = opts.db || opts.workspaceDb || new DBFS({ root: opts.workspaceRoot || '.' })
		const rawFiles = await new FractalIndexer({}, { db })._scanFiles(db, '.')
		const relFiles = rawFiles.map((f) =>
			normalizePath(typeof db.relative === 'function' ? db.relative(f) : f)
		)
		const files = filterByInclude(relFiles, this.include)
		const payload =
			mode === 'code' ? await this._runCodeRefs(db, files) : await this._runMarkdownRefs(db, files)
		if (this.json) return yield result(payload, true)
		const { text, level } = this._formatReport(payload, t)
		yield show(text, level)
		return result(payload)
	}
}
