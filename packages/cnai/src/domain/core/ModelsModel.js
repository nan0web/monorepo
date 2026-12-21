import { ModelAsApp } from '@nan0web/ui-cli'
import { ask, render, result, show } from '@nan0web/ui'
import { ModelProvider } from './ModelProvider.js'

const TABLE_COLUMNS = [
	'PROVIDER',
	'MODEL',
	'CONTEXT',
	'IN $1/M',
	'OUT $1/M',
	'CACHE $1/M',
	'SPEED T/s',
	'SCORE',
]
const TABLE_ALIGNS = ['left', 'left', 'right', 'right', 'right', 'right', 'right', 'right']
const DEFAULT_TABLE_WIDTHS = [9, 32, 10, 8, 9, 11, 10, 6]
const OP_TOKEN_RE = /^(provider|id|model|price|context)(<=|>=|<|>|=|~)(.+)$/i
const numberFormatter = new Intl.NumberFormat('en-US')

/**
 * @typedef {Object} ModelRow
 * @property {string} provider
 * @property {string} id
 * @property {string} name
 * @property {number} context_length
 * @property {number} maximum_output
 * @property {{ prompt: number, completion: number, input_cache_read: number, speed: number }} pricing
 * @property {Record<string, any>} scores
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

	const opMatch = trimmed.match(OP_TOKEN_RE)
	if (!opMatch) {
		return trimmed
			.split('|')
			.map((p) => p.trim())
			.filter(Boolean)
			.some((p) => {
				const re = globToRegExp(p)
				return re.test(`${row.provider}/${row.id}`) || re.test(row.id)
			})
	}

	const [, field, op, rawVal] = opMatch
	const key = field.toLowerCase()
	const val = rawVal.trim()

	if (key === 'provider' || key === 'id' || key === 'model') {
		const vals = val
			.split('|')
			.map((v) => v.trim())
			.filter(Boolean)
		const target = key === 'provider' ? row.provider : row.id
		return vals.some((v) =>
			op === '~' ? target.toLowerCase().includes(v.toLowerCase()) : globToRegExp(v).test(target)
		)
	}
	if (key === 'price') {
		if (row.pricing.prompt < 0) return false
		return compareNumber(row.pricing.prompt, op, parseThreshold(val))
	}
	return compareNumber(row.context_length, op, parseThreshold(val))
}

/**
 * Resolves table column widths from `--width` option (preset or padded list).
 * @param {boolean | string | number[]} width
 * @param {number} [count]
 * @returns {number[] | undefined}
 */
function resolveWidths(width, count = TABLE_COLUMNS.length) {
	if (!width) return undefined
	if (width === true || width === 'true') return [...DEFAULT_TABLE_WIDTHS]
	const rawList = Array.isArray(width) ? width : String(width).split(',')
	const parsed = rawList
		.map((v) => Number(String(v).trim()))
		.filter((n) => Number.isFinite(n) && n > 0)
	if (!parsed.length) return [...DEFAULT_TABLE_WIDTHS]
	if (parsed.length >= count) return parsed.slice(0, count)
	const tail = parsed[parsed.length - 1]
	return [...parsed, ...Array(count - parsed.length).fill(tail)]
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
 * Formats a number with thousand separators for table display.
 * @param {number} value
 * @returns {string}
 */
function formatNumber(value) {
	return numberFormatter.format(Number(value || 0))
}

/**
 * Formats a token price ($/1M) for table display.
 * @param {number} value
 * @returns {string}
 */
function formatPrice(value) {
	if (value === null || value === undefined) return '-'
	const num = Number(value)
	if (Number.isNaN(num) || num < 0) return '-'
	if (num === 0) return 'free'
	return num < 0.01 ? `$${num.toFixed(4)}` : `$${num.toFixed(2)}`
}

const BENCHMARK_KEYS = [
	'mmluPro',
	'mmlu',
	'liveCodeBench',
	'deepSwe',
	'sweAtlas',
	'vibeCodeBench',
	'automationBench',
	'askClash',
]

/**
 * Clamps and rounds a numeric score into the 0..100 integer range.
 * @param {number} value
 * @returns {number}
 */
function clampScore(value) {
	return Math.round(Math.max(0, Math.min(100, value)))
}

/**
 * Normalizes heterogeneous benchmark scores into a comparable 0–100 score.
 * Returns null for embedding models or models without benchmark data.
 * @param {Record<string, any>} [scores]
 * @returns {number | null}
 */
export function normalizeScore(scores = {}) {
	if (!scores || typeof scores !== 'object' || scores.modality === 'embedding') return null
	if (typeof scores.unified === 'number') return clampScore(scores.unified)
	if (typeof scores.score === 'number') return clampScore(scores.score)
	if (typeof scores.arenaElo === 'number' && scores.arenaElo > 0) {
		return clampScore((scores.arenaElo - 1000) / 7)
	}
	const pcts = BENCHMARK_KEYS.map((k) => scores[k]).filter(
		(v) => typeof v === 'number' && Number.isFinite(v)
	)
	if (!pcts.length) return null
	const avg = pcts.reduce((sum, v) => sum + v, 0) / pcts.length
	return clampScore(avg)
}

/**
 * Formats normalized benchmark score for table display.
 * @param {Record<string, any>} [scores]
 * @returns {string}
 */
function formatScore(scores = {}) {
	const value = normalizeScore(scores)
	return value === null ? '-' : String(value)
}

/**
 * Builds table row objects for `@nan0web/ui` Table rendering.
 * @param {ModelRow[]} rows
 * @returns {Array<Record<string, string>>}
 */
function toTableData(rows) {
	return rows.map((r) => ({
		PROVIDER: r.provider,
		MODEL: r.id,
		CONTEXT: formatNumber(r.context_length),
		'IN $1/M': formatPrice(r.pricing.prompt),
		'OUT $1/M': formatPrice(r.pricing.completion),
		'CACHE $1/M': r.pricing.input_cache_read > 0 ? formatPrice(r.pricing.input_cache_read) : '-',
		'SPEED T/s': r.pricing.speed > 0 ? formatNumber(r.pricing.speed) : '-',
		SCORE: formatScore(r.scores),
	}))
}

/**
 * Applies muted ANSI styling when writing to an interactive TTY without NO_COLOR.
 * @param {string} text
 * @returns {string}
 */
function muteText(text) {
	if (process.env.NO_COLOR || process.stdout?.isTTY !== true) return text
	return `\x1b[90m${text}\x1b[0m`
}

/**
 * Formats provider source and cache trace diagnostics for `--verbose`.
 * @param {import('./ModelProvider.js').ProviderTrace[]} traces
 * @returns {string}
 */
function formatTraces(traces) {
	const lines = ['Model sources & cache trace:']
	for (const t of traces) {
		const prov = String(t.provider || '').padEnd(12)
		if (t.source === 'skipped') {
			const reason = t.reason || 'API key not set'
			lines.push(`  ${prov} skipped  ${reason}`)
			continue
		}
		const src = String(t.source || '').padEnd(8)
		const count = `${t.count} models`.padEnd(11)
		if (t.source === 'fallback' && t.error) {
			lines.push(`  ${prov} error    ${count} ${t.error}`)
			continue
		}
		const updated = t.updatedAt
			? new Date(t.updatedAt).toISOString().slice(0, 16).replace('T', ' ')
			: 'never'
		const meta = `${t.ttlStatus}, ${updated}`
		const err = t.error ? ` | error: ${t.error}` : ''
		lines.push(`  ${prov} ${src} ${count} ${t.cacheFile} (${meta})${err}`)
	}
	lines.push('  Hint: Use --no-cache to force refresh from provider APIs.')
	return muteText(lines.join('\n'))
}

/**
 * Formats model rows into compact or tsv string output.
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

	const header = 'model\tcontext\tprompt\tcompletion'
	const lines = rows.map(
		(r) =>
			`${r.provider}/${r.id}\t${r.context_length}\t${r.pricing.prompt}\t${r.pricing.completion}`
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
			input_cache_read: Number(m.pricing?.input_cache_read || 0),
			speed: Number(m.pricing?.speed || 0),
		},
		scores: m.scores && typeof m.scores === 'object' ? { ...m.scores } : {},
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
		usageExamples: [
			'cnai models "provider=hetzner"',
			'cnai models "provider~open,price=0"',
			'cnai models "price<0.5,context>=128k"',
			'cnai models "id~qwen,context>=32k"',
			'cnai models "hetzner/*" --format compact',
			'cnai models --verbose --no-cache',
		],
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
		alias: 'no-header',
		default: false,
	}

	static width = {
		help: 'Fixed column widths (preset if no value, or comma-separated e.g. 10,30,30,5)',
		type: 'string',
		default: '',
	}

	static noCache = {
		help: 'Bypass cached model lists and fetch fresh data',
		type: 'boolean',
		default: false,
	}

	static verbose = {
		help: 'Show model sources and cache trace',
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
		/** @type {boolean | string | number[]} Column widths */ this.width
		/** @type {boolean} Bypass model cache */ this.noCache
		/** @type {boolean} Show source and cache trace */ this.verbose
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
		/** @type {import('./ModelProvider.js').ProviderTrace[]} */
		const traces = []
		const modelMap = await provider.getAll({
			noCache: Boolean(this.noCache),
			onTrace: (tr) => traces.push(tr),
		})
		const rows = filterRows([...modelMap.values()].map(toModelRow), this.filter)

		if (this.verbose && traces.length) {
			yield show(formatTraces(traces), 'info')
		}

		if (this.format === 'json') {
			yield result(rows, true)
			return
		}

		if (this.format === 'table') {
			const hideHeader = Boolean(this.noHeader)
			const widths = resolveWidths(this.width, TABLE_COLUMNS.length)
			yield render('Table', {
				UI: hideHeader ? '' : ModelsModel.UI.title,
				columns: hideHeader ? [] : TABLE_COLUMNS,
				aligns: TABLE_ALIGNS,
				...(widths ? { widths } : {}),
				data: toTableData(rows),
				interactive: false,
			})
			return
		}

		const output = formatRows(rows, this.format, Boolean(this.noHeader))
		yield show(output, 'info', /** @type {any} */ ({ format: 'text', raw: true }))
	}
}
