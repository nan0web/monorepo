/**
 * Pure glob matching utilities without node:fs or node:path.
 */

/**
 * Normalizes a relative path using forward slashes without leading "./" or "/".
 * @param {string} rawPath
 * @returns {string}
 */
export function normalizePath(rawPath) {
	return String(rawPath || '')
		.replace(/\\/g, '/')
		.replace(/^(\.\/|\/)+/, '')
		.replace(/\/+/g, '/')
}

/**
 * Converts a glob pattern into a RegExp.
 * Supports "**\/" (zero or more directories), "**", "*", and "?".
 * @param {string} pattern
 * @returns {RegExp}
 */
export function globToRegExp(pattern) {
	const norm = normalizePath(pattern)
	let out = ''
	for (let i = 0; i < norm.length; i++) {
		const ch = norm[i]
		const next = norm[i + 1]
		const after = norm[i + 2]
		if (ch === '*' && next === '*' && after === '/') {
			out += '(?:.*/)?'
			i += 2
		} else if (ch === '*' && next === '*') {
			out += '.*'
			i += 1
		} else if (ch === '*') {
			out += '[^/]*'
		} else if (ch === '?') {
			out += '[^/]'
		} else {
			out += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&')
		}
	}
	return new RegExp(`^${out}$`)
}

/**
 * Tests whether a relative path matches a single glob pattern.
 * @param {string} relPath
 * @param {string} pattern
 * @returns {boolean}
 */
export function matchGlob(relPath, pattern) {
	if (!pattern) return true
	return globToRegExp(pattern).test(normalizePath(relPath))
}

/**
 * Filters a list of relative file paths by an include glob string or array.
 * Comma-separated strings are treated as multiple OR patterns.
 * @param {string[]} files
 * @param {string | string[] | null | undefined} include
 * @returns {string[]}
 */
export function filterByInclude(files, include) {
	if (!include) return files
	const patterns = (Array.isArray(include) ? include : String(include).split(','))
		.map((p) => p.trim())
		.filter(Boolean)
	if (patterns.length === 0) return files
	const regexes = patterns.map((p) => globToRegExp(p))
	return files.filter((file) => {
		const norm = normalizePath(file)
		return regexes.some((rx) => rx.test(norm))
	})
}
