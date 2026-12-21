import { ModelAsApp } from '@nan0web/ui-cli'
import { ask, result, show } from '@nan0web/ui'
import { ModelProvider } from './ModelProvider.js'

/**
 * @typedef {Object} ModelRow
 * @property {string} provider
 * @property {string} id
 * @property {string} name
 * @property {number} context_length
 * @property {number} maximum_output
 * @property {{ prompt: number, completion: number }} pricing
 * @property {boolean} supports_tools
 */

/**
 * Converts a simple glob pattern (`*`, `?`) into a case-insensitive RegExp.
 * @param {string} pattern
 * @returns {RegExp}
 */
function globToRegExp(pattern) {
	const escaped = pattern
		.replace(/[.+^${}()|[\]\\]/g, '\\$&')
		.replace(/\*/g, '.*')
		.replace(/\?/g, '.')
	return new RegExp(`^${escaped}$`, 'i')
}

/**
 * Parses numeric thresholds with optional `k`/`m` suffixes.
 * @param {string} raw
 * @returns {number}
 */
function parseThreshold(raw) {
	const m = raw.trim().match(/^(\d+(?:\.\d+)?)([km])?$/i)
	if (!m) return Number.NaN
	const base = Number(m[1])
	const suffix = (m[2] || '').toLowerCase()
	if (suffix === 'k') return base * 1000
	if (suffix === 'm') return base * 1_000_000
	return base
}

/**
 * Compares a numeric field value against an operator and threshold.
 * @param {number} actual
 * @param {string} op
 * @param {number} expected
 * @returns {boolean}
 */
function compareNumber(actual, op, expected) {
	if (Number.isNaN(expected)) return false
	if (op === '<') return actual < expected
	if (op === '<=') return actual <= expected
	if (op === '>') return actual > expected
	if (op === '>=') return actual >= expected
	return actual === expected
}

/**
 * Checks whether a model matches a single filter token (glob or operator).
 * @param {ModelRow} row
 * @param {string} token
 * @returns {boolean}
 */
function matchesToken(row, token) {
	const trimmed = token.trim()
	if (!trimmed) return true

	const opMatch = trimmed.match(/^(provider|id|price|context)(<=|>=|<|>|=|~)(.+)$/i)
	if (!opMatch) {
		const re = globToRegExp(trimmed)
		return re.test(`${row.provider}/${row.id}`) || re.test(row.id)
	}

	const [, field, op, rawVal] = opMatch
	const key = field.toLowerCase()
	const val = rawVal.trim()

	if (key === 'provider') {
		const target = row.provider.toLowerCase()
		return op === '~' ? target.includes(val.toLowerCase()) : globToRegExp(val).test(row.provider)
	}
	if (key === 'id') {
		return op === '~'
			? row.id.toLowerCase().includes(val.toLowerCase())
			: globToRegExp(val).test(row.id)
	}
	if (key === 'price') {
		return compareNumber(row.pricing.prompt, op, parseThreshold(val))
	}
	return compareNumber(row.context_length, op, parseThreshold(val))
}

/**
 * Filters and sorts normalized model rows.
 * @param {ModelRow[]} rows
 * @param {string} filter
 * @returns {ModelRow[]}
 */
function filterRows(rows, filter) {
	const tokens = (filter || '')
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean)
	const matched = tokens.length
		? rows.filter((row) => tokens.every((tok) => matchesToken(row, tok)))
		: rows
	return [...matched].sort(
		(a, b) => a.provider.localeCompare(b.provider) || a.id.localeCompare(b.id)
	)
}

/**
 * Formats model rows into table, compact, or tsv string output.
 * @param {ModelRow[]} rows
 * @param {string} format
 * @param {boolean} noHeader
 * @returns {string}
 */
function formatRows(rows, format, noHeader) {
	if (format === 'tsv') {
		const header = 'provider\tid\tcontext\tprompt\tcompletion'
		const lines = rows.map(
			(r) =>
				`${r.provider}\t${r.id}\t${r.context_length}\t${r.pricing.prompt}\t${r.pricing.completion}`
		)
		return (noHeader ? lines : [header, ...lines]).join('\n')
	}

	if (format === 'compact') {
		const header = 'model\tcontext\tprompt\tcompletion'
		const lines = rows.map(
			(r) =>
				`${r.provider}/${r.id}\t${r.context_length}\t${r.pricing.prompt}\t${r.pricing.completion}`
		)
		return (noHeader ? lines : [header, ...lines]).join('\n')
	}

	const header = 'PROVIDER | MODEL | CONTEXT | PROMPT ($/1M) | COMPLETION ($/1M)'
	const lines = rows.map(
		(r) =>
			`${r.provider} | ${r.id} | ${r.context_length} | ${r.pricing.prompt} | ${r.pricing.completion}`
	)
	return (noHeader ? lines : [header, ...lines]).join('\n')
}

/**
 * Normalizes a ModelInfo entry into a plain ModelRow contract.
 * @param {import('./ModelInfo.js').ModelInfo} m
 * @returns {ModelRow}
 */
function toModelRow(m) {
	return {
		provider: m.provider || '',
		id: m.id || '',
		name: m.name || '',
		context_length: Number(m.context_length || 0),
		maximum_output: Number(m.maximum_output || 0),
		pricing: {
			prompt: Number(m.pricing?.prompt || 0),
			completion: Number(m.pricing?.completion || 0),
		},
		supports_tools: Boolean(m.supports_tools),
	}
}

/**
 * ModelsModel — lists, filters, and exports available LLM models and pricing.
 */
export class ModelsModel extends ModelAsApp {
	static alias = 'models'
	static UI = {
		title: 'Available AI Models',
	}

	static filter = {
		help: 'Filter models by glob (e.g. "hetzner/*") or operators (provider=, id~, price<, context>)',
		type: 'string',
		alias: 'f',
		default: '',
		positional: true,
	}

	static format = {
		help: 'Output format: table, compact, tsv, or json',
		type: 'string',
		options: ['table', 'compact', 'tsv', 'json'],
		default: 'table',
	}

	static noHeader = {
		help: 'Omit header line in table, compact, and tsv output',
		type: 'boolean',
		default: false,
	}

	static noCache = {
		help: 'Bypass cached model lists and fetch fresh data',
		type: 'boolean',
		default: false,
	}

	/**
	 * @param {Partial<ModelsModel>} [data] Initial state
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions> & { modelProvider?: any }} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Filter expression */ this.filter
		/** @type {'table' | 'compact' | 'tsv' | 'json'} Output format */ this.format
		/** @type {boolean} Omit header row */ this.noHeader
		/** @type {boolean} Bypass model cache */ this.noCache
	}

	/**
	 * Executes the models listing command.
	 * @returns {AsyncGenerator<any, any, any>}
	 */
	async *run() {
		if (this.help) {
			const content = this.generateHelp()
			if (this.raw) {
				yield show(content, 'info', /** @type {any} */ ({ format: 'markdown', raw: true }))
				return
			}
			const title = /** @type {any} */ (this.constructor).UI?.title || 'Help'
			yield ask('help', { content, title: `${title} Help`, hint: 'content-viewer' })
			return
		}

		const ctx = /** @type {any} */ (this._)
		const provider = ctx.modelProvider || new ModelProvider({ fs: ctx.db })
		const modelMap = await provider.getAll({ noCache: Boolean(this.noCache) })
		const rows = filterRows([...modelMap.values()].map(toModelRow), this.filter)

		if (this.format === 'json') {
			yield result(rows, true)
			return
		}

		const output = formatRows(rows, this.format, Boolean(this.noHeader))
		yield show(output, 'info', /** @type {any} */ ({ format: 'text', raw: true }))
	}
}
