import MDElement from './MDElement.js'
import MDHeading from './MDHeading.js'
import MDHorizontalRule from './MDHorizontalRule.js'
import MDCodeBlock from './MDCodeBlock.js'
import MDSpace from './MDSpace.js'

/**
 * @typedef {Object} MDSelectorOptions
 * @property {Record<string, (md: import('./Markdown.js').default) => any>} [fallbacks]
 * Optional fallback resolvers for missing `#vars` fields (e.g. `{ intent: (md) => ... }`).
 */

/**
 * Pure domain selector engine for Markdown AST and frontmatter.
 * Evaluates `#vars` and `#content` selector expressions without regex
 * and always returns an array of matched values or elements.
 */
export default class MDSelector {
	/**
	 * Select frontmatter fields or AST elements from a Markdown document.
	 * Supports composite `&` expressions; empty selectors return all document children.
	 * @param {import('./Markdown.js').default} md - Parsed Markdown document instance.
	 * @param {string} [selector=''] - Selector expression (e.g. `#vars#{layer,intent}&#content#Terms[0]+2`).
	 * @param {MDSelectorOptions} [options={}] - Optional resolver configuration.
	 * @returns {Array<any>} Always returns an array of matched values or `MDElement` instances.
	 */
	static select(md, selector = '', options = {}) {
		const trimmed = String(selector ?? '').trim()
		if (!trimmed) {
			return [...md.document.children]
		}
		const parts = trimmed.split('&').map((p) => p.trim()).filter(Boolean)
		const results = []
		for (const part of parts) {
			results.push(...MDSelector.#selectSingle(md, part, options))
		}
		return results
	}

	/**
	 * Route a single non-composite selector part to `#vars` or `#content` handlers.
	 * @param {import('./Markdown.js').default} md - Parsed Markdown document instance.
	 * @param {string} part - Single selector segment starting with `#vars` or `#content`.
	 * @param {MDSelectorOptions} options - Resolver configuration.
	 * @returns {Array<any>} Matched values or AST elements, or `[]` if unrecognized.
	 */
	static #selectSingle(md, part, options) {
		if (part === '#vars') {
			return [{ ...md.vars }]
		}
		if (part.startsWith('#vars#')) {
			return MDSelector.#selectVars(md, part.slice(6), options)
		}
		if (part === '#content') {
			return [...md.document.children]
		}
		if (part.startsWith('#content#')) {
			return MDSelector.#selectContent(md, part.slice(9))
		}
		return []
	}

	/**
	 * Extract one or more frontmatter fields (`field` or `{a,b}`), applying
	 * configured `options.fallbacks` when a requested key is missing in `md.vars`.
	 * @param {import('./Markdown.js').default} md - Parsed Markdown document instance.
	 * @param {string} expr - Field name or brace-enclosed comma-separated list.
	 * @param {MDSelectorOptions} options - Resolver configuration with optional `fallbacks`.
	 * @returns {Array<Record<string, any>>} Single-element array containing the projected object.
	 */
	static #selectVars(md, expr, options) {
		const key = expr.trim()
		if (!key) return [{ ...md.vars }]
		const fields = key.startsWith('{') && key.endsWith('}')
			? key.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean)
			: [key]
		const fallbacks = options.fallbacks || {}
		/** @type {Record<string, any>} */
		const out = {}
		for (const field of fields) {
			if (md.vars[field] !== undefined) {
				out[field] = md.vars[field]
			} else if (typeof fallbacks[field] === 'function') {
				const resolved = fallbacks[field](md)
				if (resolved !== undefined) out[field] = resolved
			}
		}
		return [out]
	}

	/**
	 * Resolve a `#content#...` path: either a line range (`L10-L25`) or
	 * nested heading segments separated by `/` (e.g. `Parent/Child[0]+2`).
	 * @param {import('./Markdown.js').default} md - Parsed Markdown document instance.
	 * @param {string} path - Content selector expression after `#content#`.
	 * @returns {MDElement[]} Matched AST elements in document order.
	 */
	static #selectContent(md, path) {
		const trimmed = path.trim()
		if (!trimmed) return [...md.document.children]
		const range = MDSelector.#selectLineRange(md, trimmed)
		if (range) return range
		const segments = trimmed.split('/').map((s) => s.trim()).filter(Boolean)
		let scopes = [md.document.children]
		for (let s = 0; s < segments.length; s++) {
			const token = MDSelector.#parseToken(segments[s])
			const isLast = s === segments.length - 1
			const nextScopes = []
			for (const scope of scopes) {
				const matched = MDSelector.#findSections(scope, token, isLast ? token.limit : null)
				nextScopes.push(...matched)
			}
			scopes = nextScopes
			if (scopes.length === 0) return []
		}
		return scopes.flat()
	}

	/**
	 * Extract a 1-based inclusive line range (`L<start>-L<end>`) from `md.content`.
	 * @param {import('./Markdown.js').default} md - Parsed Markdown document instance.
	 * @param {string} expr - Candidate line-range expression.
	 * @returns {MDElement[] | null} Single `MDElement` with sliced text, or `null` if not a line range.
	 */
	static #selectLineRange(md, expr) {
		if (!expr.startsWith('L')) return null
		const dash = expr.indexOf('-')
		if (dash < 2) return null
		const left = expr.slice(1, dash)
		const rightRaw = expr.slice(dash + 1)
		if (!rightRaw.startsWith('L')) return null
		const right = rightRaw.slice(1)
		const start = Number(left)
		const end = Number(right)
		if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start) {
			return null
		}
		const lines = md.content.split('\n').slice(start - 1, end)
		return [new MDElement({ content: lines.join('\n') })]
	}

	/**
	 * Parse a single heading token such as `Terms\+0[1]+2` into its unescaped
	 * heading name, optional 0-based match `index`, and optional child `limit`.
	 * @param {string} raw - Raw segment string.
	 * @returns {{ name: string, index: number | null, limit: number | null }} Parsed token descriptor.
	 */
	static #parseToken(raw) {
		let text = raw
		/** @type {number | null} */
		let limit = null
		const plusIdx = MDSelector.#findUnescapedLast(text, '+')
		if (plusIdx > 0) {
			const numStr = text.slice(plusIdx + 1)
			const parsed = Number(numStr)
			if (numStr !== '' && Number.isInteger(parsed) && parsed >= 0) {
				limit = parsed
				text = text.slice(0, plusIdx)
			}
		}
		/** @type {number | null} */
		let index = null
		if (text.endsWith(']')) {
			const openIdx = text.lastIndexOf('[')
			if (openIdx > 0) {
				const idxStr = text.slice(openIdx + 1, -1)
				const parsed = Number(idxStr)
				if (idxStr !== '' && Number.isInteger(parsed) && parsed >= 0) {
					index = parsed
					text = text.slice(0, openIdx)
				}
			}
		}
		const name = text.replaceAll('\\+', '+')
		return { name, index, limit }
	}

	/**
	 * Find the rightmost occurrence of `char` not preceded by an odd number of backslashes.
	 * @param {string} text - Input string to scan from right to left.
	 * @param {string} char - Single character to locate.
	 * @returns {number} Zero-based index of the unescaped character, or `-1`.
	 */
	static #findUnescapedLast(text, char) {
		for (let i = text.length - 1; i >= 0; i--) {
			if (text[i] !== char) continue
			let slashes = 0
			let j = i - 1
			while (j >= 0 && text[j] === '\\') {
				slashes++
				j--
			}
			if (slashes % 2 === 0) return i
		}
		return -1
	}

	/**
	 * Scan `elements` for headings matching `token.name` (ignoring `MDCodeBlock`)
	 * and slice each matched section, optionally filtering by `token.index`.
	 * @param {MDElement[]} elements - AST elements in the current search scope.
	 * @param {{ name: string, index: number | null }} token - Parsed heading token.
	 * @param {number | null} limit - Optional max number of non-space child elements.
	 * @returns {MDElement[][]} Array of matched section slices.
	 */
	static #findSections(elements, token, limit) {
		/** @type {MDElement[][]} */
		const matches = []
		for (let i = 0; i < elements.length; i++) {
			const el = elements[i]
			if (el instanceof MDCodeBlock) continue
			if (!(el instanceof MDHeading)) continue
			if (!MDSelector.#matchesHeading(el, token.name)) continue
			matches.push(MDSelector.#sliceScope(elements, i, limit))
		}
		if (token.index !== null) {
			return matches[token.index] ? [matches[token.index]] : []
		}
		return matches
	}

	/**
	 * Check whether a heading matches a level shorthand (`H1`..`H6`) or
	 * case-insensitive heading text.
	 * @param {MDHeading} heading - Heading AST node to test.
	 * @param {string} name - Target level shorthand or heading text.
	 * @returns {boolean} `true` if the heading matches.
	 */
	static #matchesHeading(heading, name) {
		if (name.length === 2 && (name[0] === 'H' || name[0] === 'h')) {
			const level = Number(name[1])
			if (level >= 1 && level <= 6) {
				return heading.heading === level
			}
		}
		return heading.content.trim().toLowerCase() === name.trim().toLowerCase()
	}

	/**
	 * Slice a heading and its body elements up to the next heading of level <= L
	 * or `MDHorizontalRule`, applying an optional non-space child `limit`.
	 * @param {MDElement[]} elements - Parent scope elements.
	 * @param {number} startIdx - Index of the matched heading in `elements`.
	 * @param {number | null} limit - `0` for heading only, `N > 0` for first `N` non-space children, or `null` for all.
	 * @returns {MDElement[]} Sliced section elements starting with the heading.
	 */
	static #sliceScope(elements, startIdx, limit) {
		const heading = /** @type {MDHeading} */ (elements[startIdx])
		if (limit === 0) return [heading]
		/** @type {MDElement[]} */
		const body = []
		for (let j = startIdx + 1; j < elements.length; j++) {
			const cur = elements[j]
			if (cur instanceof MDHorizontalRule) break
			if (cur instanceof MDHeading && cur.heading <= heading.heading) break
			body.push(cur)
		}
		if (limit !== null && limit > 0) {
			const nonSpace = body.filter((el) => !(el instanceof MDSpace))
			return [heading, ...nonSpace.slice(0, limit)]
		}
		return [heading, ...body]
	}
}
