/**
 * @typedef {Object} Context
 * @property {Array<{ text: string, id: string }>} [comments=[]]
 * @property {number} [i]
 * @property {string} [next]
 * @property {typeof Object} [Body]
 */

export const NEW_LINE = '\n'
export const TAB = '  '
export const EMPTY_ARRAY = '[]'
export const EMPTY_DATE = '0000-00-00'
export const EMPTY_OBJECT = '{}'
export const MULTILINE_START = '|'
export const VALUE_DELIMITER = [': ', /^(.+):$/]
export const COMMENT_START = '# '

export const numberRegex = /^-?\d+(?:_\d+)*(?:\.\d+(?:_\d+)*)?$/
export const dateRegex = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?(?:[+-]\d{2}:\d{2}|[+-]\d{4}|Z)?)?$/
export const tzSuffixRegex = /[+-]\d{4}$/
export const tzMatchRegex = /([+-]\d{4})$/

/**
 * Parses a scalar NaN0 value string with optional schema type override.
 * @param {string} str
 * @param {string} [key]
 * @param {Context} [context]
 * @returns {any}
 */
export function parseValue(str, key, context) {
	const s = str.trim()
	if (s.length === 0) return ''

	const bodyType = context?.Body
	if (bodyType === /** @type {any} */ (String) || (key && (/** @type {any} */ (bodyType))?.[key]?.type === String)) {
		return s
	}
	if (s === 'true') return true
	if (s === 'false') return false
	if (s === 'null') return null

	const firstChar = s[0]
	if ((firstChar >= '0' && firstChar <= '9') || firstChar === '-') {
		if (numberRegex.test(s)) {
			if (s.length > 1 && s[0] === '0' && s[1] !== '.') return s
			const asNum = Number(s.replace(/_/g, ''))
			if (!isNaN(asNum)) return asNum
		}
		if (s.length >= 10 && dateRegex.test(s)) {
			let dateStr = s
			if (tzSuffixRegex.test(s) && !s.includes(':')) {
				const tzMatch = s.match(tzMatchRegex)
				if (tzMatch) {
					const tz = tzMatch[1]
					dateStr = s.replace(tz, `${tz[0]}${tz.substring(1, 3)}:${tz.substring(3)}`)
				}
			}
			const asDate = new Date(dateStr)
			if (!isNaN(asDate.getTime())) return asDate
		}
	}

	if (firstChar === '"' && s.endsWith('"')) {
		try {
			return JSON.parse(s)
		} catch {
			return s.slice(1, -1)
		}
	}
	if (firstChar === "'" && s.endsWith("'")) {
		return s.slice(1, -1)
	}
	return s
}

/**
 * Formats a JavaScript scalar value into its NaN0 string representation.
 * @param {any} value
 * @returns {string}
 */
export function formatValue(value) {
	if (value === null) return 'null'
	if (typeof value === 'boolean') return value.toString()
	if (typeof value === 'number') {
		if (Number.isNaN(value)) return 'NaN'
		let numStr = value.toString()
		if (numStr === '-0') numStr = '0'
		return numStr.replace(/\B(?=(\d{3})+(?!\d))/g, '_')
	}
	if (value instanceof Date) {
		const year = value.getFullYear()
		if (isNaN(year)) return EMPTY_DATE
		const month = String(value.getMonth() + 1).padStart(2, '0')
		const day = String(value.getDate()).padStart(2, '0')
		const dateStr = `${year}-${month}-${day}`
		const hours = String(value.getHours()).padStart(2, '0')
		const minutes = String(value.getMinutes()).padStart(2, '0')
		const seconds = String(value.getSeconds()).padStart(2, '0')
		if (hours === '00' && minutes === '00' && seconds === '00') {
			return dateStr
		}
		return `${dateStr}T${hours}:${minutes}:${seconds}`
	}
	if (typeof value === 'string') {
		if (value.includes('"') || value.includes(NEW_LINE) || value.trim() === '' || /[:#]/.test(value)) {
			return `"${value.replace(/"/g, '\\"')}"`
		}
		return value
	}
	return String(value)
}

/**
 * Wraps an object key in double quotes when it contains colons, quotes, newlines, or edge whitespace.
 * @param {string} key
 * @returns {string}
 */
export function formatKey(key) {
	const str = String(key)
	if (
		str === '' ||
		str.trim() !== str ||
		str.includes(':') ||
		str.includes('"') ||
		str.includes("'") ||
		str.includes(NEW_LINE)
	) {
		return JSON.stringify(str)
	}
	return str
}

/**
 * Splits a NaN0 field line into an unquoted key and raw value part.
 * Supports single- and double-quoted keys containing colons.
 * @param {string} content
 * @returns {{ key: string, valPart: string } | null}
 */
export function parseKeyValue(content) {
	const quote = content[0]
	if (quote === '"' || quote === "'") {
		let i = 1
		while (i < content.length) {
			if (quote === '"' && content[i] === '\\') {
				i += 2
				continue
			}
			if (content[i] === quote) break
			i++
		}
		if (i < content.length) {
			const after = content.slice(i + 1)
			const colonOffset = after.indexOf(':')
			if (colonOffset === -1 || after.slice(0, colonOffset).trim() !== '') {
				return null
			}
			const rawKey = content.slice(0, i + 1)
			let key = rawKey.slice(1, -1)
			if (quote === '"') {
				try {
					key = JSON.parse(rawKey)
				} catch {
					// keep sliced fallback
				}
			}
			return { key, valPart: after.slice(colonOffset + 1).trim() }
		}
	}
	const colonIdx = content.indexOf(':')
	if (colonIdx === -1) return null
	return {
		key: content.substring(0, colonIdx).trim(),
		valPart: content.substring(colonIdx + 1).trim(),
	}
}

/**
 * Matches a line against string or RegExp delimiter conditions.
 * @param {string} text
 * @param {string | RegExp | Array<string | RegExp>} condition
 * @returns {{ condition: string | RegExp, name: string } | false}
 */
export function match(text, condition) {
	const conditions = Array.isArray(condition) ? condition : [condition]
	for (const cond of conditions) {
		if (cond instanceof RegExp) {
			const found = text.match(cond)
			if (found) return { condition: cond, name: found[1] }
		}
		if (typeof cond === 'string' && text.includes(cond)) {
			const [name] = text.split(cond)
			return { condition: cond, name }
		}
	}
	return false
}
