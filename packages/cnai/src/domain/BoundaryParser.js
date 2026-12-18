import { Model, ModelError } from '@nan0web/types'

/**
 * BoundaryParser — parses and applies OLMUI boundary markers into structured file maps.
 */
export class BoundaryParser extends Model {
	static markerStart = {
		help: 'Opening boundary marker prefix',
		default: '---boundary:',
	}
	static markerEnd = {
		help: 'Closing boundary marker',
		default: '---boundary---',
	}
	static UI = {
		errorHeaderNotClosed: 'Boundary header not closed with "---"',
		errorBoundaryNotClosed: 'Boundary for "{filePath}" not closed with "{markerEnd}"',
		errorSnippetLength: 'Snippet for "{filePath}" expects {lineCount} lines, but got {actualCount}',
		errorInvalidStartLine:
			'Invalid startLine {startLine} for file "{filePath}" with {totalLines} lines',
	}

	/**
	 * @param {Partial<BoundaryParser>} [data] Initial state
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Opening boundary marker prefix */ this.markerStart
		/** @type {string} Closing boundary marker */ this.markerEnd
	}

	/**
	 * Parses a string containing OLMUI boundary markers into a structured file map.
	 * @param {string} text The raw text received from the LLM or external agent.
	 * @throws {ModelError} If a boundary is not closed or snippet constraints are violated.
	 * @returns {Record<string, string>} Hash map of updated file contents.
	 */
	parse(text) {
		const t = this._.t
		/** @type {Record<string, string>} */
		const files = {}
		let offset = 0

		while (offset < text.length) {
			const startIdx = text.indexOf(this.markerStart, offset)
			if (startIdx === -1) break

			const headerEndIdx = text.indexOf('---', startIdx + this.markerStart.length)
			if (headerEndIdx === -1) {
				throw new ModelError({ header: t(BoundaryParser.UI.errorHeaderNotClosed) })
			}

			const header = text.slice(startIdx + this.markerStart.length, headerEndIdx)
			const parts = header.split(':')
			const filePath = parts[0].trim()

			let contentStartIdx = headerEndIdx + 3
			if (text[contentStartIdx] === '\r') contentStartIdx++
			if (text[contentStartIdx] === '\n') contentStartIdx++

			const contentEndIdx = text.indexOf(this.markerEnd, contentStartIdx)
			if (contentEndIdx === -1) {
				throw new ModelError({
					boundary: t(BoundaryParser.UI.errorBoundaryNotClosed, {
						filePath,
						markerEnd: this.markerEnd,
					}),
				})
			}

			let content = text.slice(contentStartIdx, contentEndIdx)
			if (content.endsWith('\n')) content = content.slice(0, -1)
			if (content.endsWith('\r')) content = content.slice(0, -1)

			if (parts.length === 3) {
				const lineCount = parseInt(parts[2])
				const actualCount = content.split('\n').length
				if (actualCount !== lineCount) {
					throw new ModelError({
						snippet: t(BoundaryParser.UI.errorSnippetLength, {
							filePath,
							lineCount,
							actualCount,
						}),
					})
				}
				files[header] = content
			} else {
				files[filePath] = content
			}

			offset = contentEndIdx + this.markerEnd.length
		}

		return files
	}

	/**
	 * Applies parsed boundaries (full files or line-range snippets) to a set of original files.
	 * @param {Record<string, string>} originalFiles Map of original file paths to their contents.
	 * @param {Record<string, string>} parsedBoundaries Map of parsed boundary keys to their contents.
	 * @throws {ModelError} If snippet boundaries fall out of bounds of the original file.
	 * @returns {Record<string, string>} Map of updated file contents.
	 */
	apply(originalFiles, parsedBoundaries) {
		const t = this._.t
		const result = { ...originalFiles }

		for (const [key, content] of Object.entries(parsedBoundaries)) {
			const parts = key.split(':')
			const filePath = parts[0].trim()

			if (parts.length === 3) {
				const startLine = parseInt(parts[1])
				const lineCount = parseInt(parts[2])

				const originalContent = result[filePath] ?? ''
				const lines = originalContent ? originalContent.split('\n') : []

				if (startLine < 1 || startLine > lines.length + 1) {
					throw new ModelError({
						startLine: t(BoundaryParser.UI.errorInvalidStartLine, {
							startLine,
							filePath,
							totalLines: lines.length,
						}),
					})
				}

				lines.splice(startLine - 1, lineCount, ...content.split('\n'))
				result[filePath] = lines.join('\n')
			} else {
				result[filePath] = content
			}
		}

		return result
	}
}

/**
 * Parses a string containing OLMUI boundary markers into a structured file map.
 * @param {string} text
 * @returns {Record<string, string>}
 */
export function parseBoundaries(text) {
	return new BoundaryParser().parse(text)
}

/**
 * Applies parsed boundaries to original files.
 * @param {Record<string, string>} originalFiles
 * @param {Record<string, string>} parsedBoundaries
 * @returns {Record<string, string>}
 */
export function applyBoundaries(originalFiles, parsedBoundaries) {
	return new BoundaryParser().apply(originalFiles, parsedBoundaries)
}
