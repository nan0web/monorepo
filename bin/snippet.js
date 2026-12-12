#!/usr/bin/env node
import { fileURLToPath } from 'node:url'
import { Model } from '@nan0web/types'
import { ModelAsApp, show, result } from '@nan0web/ui'
import { bootstrapApp } from '@nan0web/ui-cli'

/**
 * Snippets — Domain model transforming CSV array rows into a keyed record.
 */
export class Snippets extends Model {
	static items = {
		help: 'Array of snippet records loaded from snippets/_/snippets.csv',
		default: [],
	}

	/**
	 * @param {Partial<Snippets> | Array<{ name: string, file: string, description: string }>} [data=[]]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
	 */
	constructor(data = [], options = {}) {
		const normalized = Array.isArray(data) ? { items: data } : data
		super(normalized, options)
		/** @type {Array<{ name: string, file: string, description: string }>} Array of snippet records */
		this.items
	}

	/**
	 * Transforms array of snippet entries into a keyed Record<string, { file, description }>.
	 * @returns {Record<string, { file: string, description: string }>}
	 */
	toRecord() {
		/** @type {Record<string, { file: string, description: string }>} */
		const record = {}
		for (const row of this.items || []) {
			if (row?.name) {
				record[row.name] = { file: row.file, description: row.description || '' }
			}
		}
		return record
	}
}

/**
 * SnippetApp — OLMUI CLI app serving canonical NaN0Web snippets via $db.
 */
export class SnippetApp extends ModelAsApp {
	static alias = 'snippet'
	static UI = {
		title: 'Canonical Snippets',
		unknown: 'Unknown snippet "{kind}". Available: {available}',
	}

	static kind = {
		help: 'Snippet kind to print (omit to list all)',
		type: 'string',
		positional: true,
		default: '',
	}

	/**
	 * @param {Partial<SnippetApp>} [data={}]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Snippet kind to print (omit to list all) */ this.kind
	}

	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const { t } = this._
		const raw = await this.$db.loadDocument('snippets/_/snippets.csv', [])
		const rows = Array.isArray(raw) ? raw : raw?.snippets || []
		const record = new Snippets(rows).toRecord()

		if (!this.kind || this.kind === '--list' || this.kind === '-l') {
			const lines = Object.entries(record).map(
				([k, v]) => `${k.padEnd(14)} ${v.file.padEnd(16)} ${v.description}`
			)
			yield show(lines.join('\n'), 'info')
			return result({ ok: true, snippets: record })
		}

		const entry = record[this.kind]
		if (!entry) {
			const msg = t(SnippetApp.UI.unknown, {
				kind: this.kind,
				available: Object.keys(record).join(', '),
			})
			yield show(msg, 'error')
			return result({ ok: false, error: msg }, false)
		}

		const content = await this.$db.loadDocument(`snippets/${entry.file}`, '')
		const text = typeof content === 'string' ? content : String(content)
		yield show(text, 'info')
		return result({ ok: true, kind: this.kind, file: entry.file, content: text })
	}
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	bootstrapApp(SnippetApp, { appName: 'snippet', root: '.' })
}
