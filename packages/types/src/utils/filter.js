import getMetadata from './getMetadata.js'

/**
 * Supported primitive types for filter comparisons.
 * @typedef {'string' | 'number' | 'boolean'} FilterFieldType
 */

/**
 * Extractor contract for a single filterable field.
 * @typedef {Object} FilterFieldConfig
 * @property {string} [path] - Dotted property path (e.g. 'pricing.prompt').
 * @property {(row: any) => any} [get] - Custom value extractor function.
 * @property {FilterFieldType} [type] - Coercion and comparison mode ('string' | 'number' | 'boolean').
 * @property {string} [alias] - Optional short or symbol field alias (e.g. 'p', '$', 'ctx').
 */

/**
 * Value extractor for bare (operator-less) glob or regex search tokens.
 * Either a dotted field path string or a pure selector function.
 * @typedef {string | ((row: any) => string)} FilterSearchTarget
 */

/**
 * Transforms an entire row/object into a single searchable string
 * used by bare (operator-less) substring, glob, or regex tokens.
 * @typedef {(row: any) => string} FilterStringify
 */

/**
 * Strict contract for `createFilter(expression, options)`.
 * @typedef {Object} FilterOptions
 * @property {Function} [model] - Optional Model-as-Schema class for auto-generating `fields` via `getMetadata(model)`.
 * @property {Record<string, FilterFieldConfig | string>} [fields] - Explicit field definitions or dotted paths (merged on top of auto-generated `model` fields).
 * @property {FilterSearchTarget[]} [search] - Target strings/paths matched by bare glob or regex tokens (OR logic across targets).
 * @property {FilterStringify} [stringify] - Custom object-to-string serializer matched by bare substring, glob, or regex tokens (overrides default `row.toString()`).
 * @property {string} [separator=','] - Delimiter between filter tokens (AND logic across tokens).
 * @property {boolean} [caseSensitive=false] - Enables case-sensitive string, glob, and regex matching.
 * @property {boolean} [allowRegex=true] - Allows `/pattern/flags` regex literals in tokens and after `~`.
 */

const OPERATOR_RE = /^([^\s=!~<>]+)\s*(=|!=|~|<=|>=|<|>)\s*(.*)$/
const REGEX_LITERAL_RE = /^\/(.+)\/([a-z]*)$/
const SKIP_META_KEYS = new Set(['UI', 'help', 'args'])

/**
 * Converts a glob pattern (`*`, `?`) into an anchored RegExp (`^...$`).
 * @param {string} pattern - Glob pattern string.
 * @param {boolean} [caseSensitive=false] - Whether matching is case-sensitive.
 * @returns {RegExp}
 */
export function globToRegExp(pattern, caseSensitive = false) {
	let source = '^'
	for (const ch of String(pattern)) {
		if (ch === '*') source += '.*'
		else if (ch === '?') source += '.'
		else source += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&')
	}
	source += '$'
	return new RegExp(source, caseSensitive ? '' : 'i')
}

/**
 * Parses a `/pattern/flags` literal when regex support is enabled.
 * @param {string} token
 * @param {boolean} caseSensitive
 * @param {boolean} allowRegex
 * @returns {RegExp | null}
 */
function parseRegexLiteral(token, caseSensitive, allowRegex) {
	if (!allowRegex) return null
	const match = REGEX_LITERAL_RE.exec(token)
	if (!match) return null
	const [, body, rawFlags] = match
	const flags = !caseSensitive && !rawFlags.includes('i') ? `${rawFlags}i` : rawFlags
	try {
		return new RegExp(body, flags)
	} catch {
		return null
	}
}

/**
 * Compiles a string matcher for bare tokens (regex literal, glob, or substring).
 * @param {string} token
 * @param {boolean} caseSensitive
 * @param {boolean} allowRegex
 * @returns {(value: string) => boolean}
 */
function compileTextMatcher(token, caseSensitive, allowRegex) {
	const regex = parseRegexLiteral(token, caseSensitive, allowRegex)
	if (regex) return (value) => regex.test(value)
	if (token.includes('*') || token.includes('?')) {
		const glob = globToRegExp(token, caseSensitive)
		return (value) => glob.test(value)
	}
	if (caseSensitive) return (value) => value.includes(token)
	const needle = token.toLowerCase()
	return (value) => value.toLowerCase().includes(needle)
}

/**
 * Reads a dotted property path from an object safely.
 * @param {any} obj
 * @param {string} path
 * @returns {any}
 */
function getByPath(obj, path) {
	let current = obj
	for (const part of path.split('.')) {
		if (current == null) return undefined
		current = current[part]
	}
	return current
}

/**
 * Parses a numeric value with optional `k` (1e3) or `m` (1e6) suffix.
 * @param {any} raw
 * @returns {number}
 */
function parseNumeric(raw) {
	if (typeof raw === 'number') return raw
	const str = String(raw ?? '').trim().toLowerCase()
	if (!str) return NaN
	if (str.endsWith('k')) return Number(str.slice(0, -1)) * 1_000
	if (str.endsWith('m')) return Number(str.slice(0, -1)) * 1_000_000
	return Number(str)
}

/**
 * Infers FilterFieldType from a Model static field descriptor.
 * @param {Record<string, any>} descriptor
 * @returns {FilterFieldType}
 */
function inferFieldType(descriptor) {
	if (typeof descriptor.default === 'number') return 'number'
	if (typeof descriptor.default === 'boolean') return 'boolean'
	return 'string'
}

/**
 * Resolves field definitions from Model metadata and explicit options.fields.
 * @param {Function | undefined} model
 * @param {Record<string, FilterFieldConfig | string> | undefined} explicitFields
 * @returns {{ fieldMap: Map<string, FilterFieldConfig>, stringKeys: string[] }}
 */
function resolveFields(model, explicitFields) {
	/** @type {Map<string, FilterFieldConfig>} */
	const fieldMap = new Map()
	/** @type {string[]} */
	const stringKeys = []

	if (model) {
		const meta = getMetadata(model)
		for (const [key, desc] of Object.entries(meta)) {
			if (SKIP_META_KEYS.has(key)) continue
			if (!('default' in desc) && !('help' in desc)) continue
			const cfg = { path: key, type: inferFieldType(desc), alias: desc.alias }
			fieldMap.set(key, cfg)
			if (cfg.alias) fieldMap.set(cfg.alias, cfg)
			if (cfg.type === 'string') stringKeys.push(key)
		}
	}

	if (explicitFields) {
		for (const [key, rawCfg] of Object.entries(explicitFields)) {
			const cfg = typeof rawCfg === 'string' ? { path: rawCfg, type: /** @type {FilterFieldType} */ ('string') } : { path: key, type: /** @type {FilterFieldType} */ ('string'), ...rawCfg }
			fieldMap.set(key, cfg)
			if (cfg.alias) fieldMap.set(cfg.alias, cfg)
			if (cfg.type === 'string' && !stringKeys.includes(key)) stringKeys.push(key)
		}
	}

	return { fieldMap, stringKeys }
}

/**
 * Compiles a predicate for an operator token (`field op value`).
 * @param {FilterFieldConfig} field
 * @param {string} op
 * @param {string} rawVal
 * @param {boolean} caseSensitive
 * @param {boolean} allowRegex
 * @returns {(row: any) => boolean}
 */
function buildFieldPredicate(field, op, rawVal, caseSensitive, allowRegex) {
	const extract = (row) => (field.get ? field.get(row) : getByPath(row, field.path || ''))

	if (op === '<' || op === '<=' || op === '>' || op === '>=') {
		const target = parseNumeric(rawVal)
		return (row) => {
			const val = parseNumeric(extract(row))
			if (Number.isNaN(val) || Number.isNaN(target)) return false
			if (op === '<') return val < target
			if (op === '<=') return val <= target
			if (op === '>') return val > target
			return val >= target
		}
	}

	if (op === '~') {
		const matcher = compileTextMatcher(rawVal, caseSensitive, allowRegex)
		return (row) => matcher(String(extract(row) ?? ''))
	}

	const negate = op === '!='
	if (field.type === 'number') {
		const target = parseNumeric(rawVal)
		return (row) => {
			const eq = parseNumeric(extract(row)) === target
			return negate ? !eq : eq
		}
	}
	if (field.type === 'boolean') {
		const target = rawVal.toLowerCase() === 'true' || rawVal === '1'
		return (row) => {
			const eq = Boolean(extract(row)) === target
			return negate ? !eq : eq
		}
	}

	const isGlob = rawVal.includes('*') || rawVal.includes('?')
	const globRe = isGlob ? globToRegExp(rawVal, caseSensitive) : null
	const expected = caseSensitive ? rawVal : rawVal.toLowerCase()
	return (row) => {
		const str = String(extract(row) ?? '')
		const eq = globRe ? globRe.test(str) : (caseSensitive ? str === expected : str.toLowerCase() === expected)
		return negate ? !eq : eq
	}
}

/**
 * Compiles a predicate for a bare (operator-less) token with strict precedence:
 * `options.stringify` -> `options.search` -> default (`row.toString()` or string fields).
 * @param {string} token
 * @param {FilterOptions} options
 * @param {string[]} stringKeys
 * @param {Map<string, FilterFieldConfig>} fieldMap
 * @returns {(row: any) => boolean}
 */
function buildBarePredicate(token, options, stringKeys, fieldMap) {
	const caseSensitive = options.caseSensitive ?? false
	const allowRegex = options.allowRegex ?? true
	const matcher = compileTextMatcher(token, caseSensitive, allowRegex)

	if (typeof options.stringify === 'function') {
		const fn = options.stringify
		return (row) => (row == null ? false : matcher(String(fn(row) ?? '')))
	}

	if (Array.isArray(options.search)) {
		const targets = options.search
		return (row) =>
			targets.some((target) => {
				const val = typeof target === 'function' ? target(row) : getByPath(row, target)
				return matcher(String(val ?? ''))
			})
	}

	return (row) => {
		if (row == null) return false
		if (typeof row.toString === 'function' && row.toString !== Object.prototype.toString) {
			return matcher(String(row.toString() ?? ''))
		}
		if (stringKeys.length > 0) {
			return stringKeys.some((key) => {
				const cfg = fieldMap.get(key)
				const val = cfg?.get ? cfg.get(row) : getByPath(row, cfg?.path || key)
				return matcher(String(val ?? ''))
			})
		}
		return Object.values(row).some((val) => typeof val === 'string' && matcher(val))
	}
}

/**
 * Creates a reusable predicate function `(row) => boolean` from a filter expression.
 * @param {string} expression - Filter query string (e.g. `'openai/*:free, p=openai, $<=1'`).
 * @param {FilterOptions} [options={}] - Filter configuration options.
 * @returns {(row: any) => boolean}
 */
export function createFilter(expression, options = {}) {
	const separator = options.separator ?? ','
	const caseSensitive = options.caseSensitive ?? false
	const allowRegex = options.allowRegex ?? true
	const tokens = String(expression ?? '')
		.split(separator)
		.map((t) => t.trim())
		.filter(Boolean)

	if (tokens.length === 0) return () => true

	const { fieldMap, stringKeys } = resolveFields(options.model, options.fields)
	const predicates = tokens.map((token) => {
		const match = OPERATOR_RE.exec(token)
		if (match) {
			const [, name, op, val] = match
			const field = fieldMap.get(name)
			if (field) return buildFieldPredicate(field, op, val.trim(), caseSensitive, allowRegex)
		}
		return buildBarePredicate(token, options, stringKeys, fieldMap)
	})

	return (row) => predicates.every((fn) => fn(row))
}
