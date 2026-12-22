import { stringifyCSV } from './csv.js'
import { CSV0Format } from './domain/CSV0Format.js'

/**
 * Column descriptor for tabular formatting.
 * @typedef {Object} TableColumn
 * @property {string} key - Property key or dotted path (e.g. 'pricing.prompt').
 * @property {string} [label] - Header display label (defaults to `key`).
 * @property {(row: Record<string, any>) => any} [get] - Custom cell value extractor.
 */

/**
 * Supported output formats for `formatTable`.
 * @typedef {'csv' | 'tsv' | 'compact' | 'table' | 'csv0'} TableFormat
 */

/**
 * Strict options contract for `formatTable(rows, options)`.
 * @typedef {Object} FormatTableOptions
 * @property {TableFormat} [format='csv'] - Target tabular format.
 * @property {boolean} [skipHeader=false] - Omit the header row when true.
 * @property {Array<string | TableColumn>} [columns] - Ordered column definitions (defaults to keys of first row).
 * @property {string} [delimiter] - Custom delimiter override (e.g. ',' for csv, '\t' for tsv).
 * @property {string} [separator] - Visual separator for `table` / `compact` (defaults to ' | ' / '\t').
 * @property {string} [quote='"'] - Quote character for CSV/TSV escaping.
 * @property {string} [eol='\n'] - Line terminator.
 */

const defaultCSV0Format = new CSV0Format()

/**
 * Reads a nested property using dot notation.
 * @param {Record<string, any> | null | undefined} row
 * @param {string} path
 * @returns {any}
 */
function getByPath(row, path) {
	if (!row || !path) return undefined
	if (!path.includes('.')) return row[path]
	return path.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), row)
}

/**
 * Normalizes column definitions to strict descriptor objects.
 * @param {Array<Record<string, any>>} rows
 * @param {Array<string | TableColumn>} [columns]
 * @returns {Array<{ key: string, label: string, get?: (row: Record<string, any>) => any }>}
 */
function normalizeColumns(rows, columns) {
	if (Array.isArray(columns) && columns.length > 0) {
		return columns.map((col) =>
			typeof col === 'string'
				? { key: col, label: col }
				: { key: col.key, label: col.label ?? col.key, get: col.get },
		)
	}
	return Object.keys(rows[0] || {}).map((key) => ({ key, label: key }))
}

/**
 * Projects raw rows onto ordered column labels.
 * @param {Array<Record<string, any>>} rows
 * @param {Array<{ key: string, label: string, get?: (row: Record<string, any>) => any }>} cols
 * @returns {Array<Record<string, any>>}
 */
function projectRows(rows, cols) {
	return rows.map((row) => {
		/** @type {Record<string, any>} */
		const out = {}
		for (const col of cols) {
			out[col.label] = col.get ? col.get(row) : getByPath(row, col.key)
		}
		return out
	})
}

/**
 * Formats rows without CSV quoting using a visual separator.
 * @param {Array<Record<string, any>>} projected
 * @param {Array<{ label: string }>} cols
 * @param {string} separator
 * @param {string} eol
 * @param {boolean} skipHeader
 * @returns {string}
 */
function formatDelimited(projected, cols, separator, eol, skipHeader) {
	const lines = skipHeader ? [] : [cols.map((c) => c.label).join(separator)]
	for (const row of projected) {
		lines.push(cols.map((c) => String(row[c.label] ?? '')).join(separator))
	}
	return lines.join(eol)
}

/**
 * Formats an array of objects into `csv`, `tsv`, `compact`, `table`, or `csv0`.
 * A string input is returned as is.
 * @param {any} rows
 * @param {FormatTableOptions} [options={}]
 * @returns {string}
 */
export function formatTable(rows, options = {}) {
	if (typeof rows === 'string') return rows
	const {
		format = 'csv',
		skipHeader = false,
		columns,
		delimiter,
		separator,
		quote = '"',
		eol = '\n',
	} = options
	if (!Array.isArray(rows) || rows.length === 0) {
		if (format === 'csv0') {
			return defaultCSV0Format.stringify([], { head: !skipHeader })
		}
		return ''
	}
	const cols = normalizeColumns(rows, columns)
	const projected = projectRows(rows, cols)
	if (format === 'tsv') {
		return stringifyCSV(projected, delimiter ?? '\t', quote, eol, skipHeader)
	}
	if (format === 'compact') {
		return formatDelimited(projected, cols, separator ?? '\t', eol, skipHeader)
	}
	if (format === 'table') {
		return formatDelimited(projected, cols, separator ?? ' | ', eol, skipHeader)
	}
	if (format === 'csv0') {
		/** @type {Record<string, string>} */
		const schema = {}
		for (const col of cols) schema[col.label] = 'string'
		return defaultCSV0Format.stringify(projected, { head: !skipHeader, columns: schema })
	}
	return stringifyCSV(projected, delimiter ?? ',', quote, eol, skipHeader)
}
