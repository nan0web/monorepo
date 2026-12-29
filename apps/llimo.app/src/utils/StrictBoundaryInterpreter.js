/**
 * @typedef {Object} ParseResult
 * @property {boolean} isValid
 * @property {string=} error
 * @property {Array<import("../domain/app/ChatSessionModel.js").Attachment>} files
 */
/**
 * StrictBoundaryInterpreter - parses assistant output in strict boundary format
 * and checks for illegal markdown code blocks.
 */
export class StrictBoundaryInterpreter {
	/**
	 * Splits glued boundary markers (e.g. `---boundary------boundary:`) onto separate lines.
	 * @param {string} source
	 * @returns {string}
	 */
	static normalizeBoundaries(source) {
		return String(source ?? '')
			.replace(/\r/g, '')
			.replace(/(---boundary(?::[^:\s\n]+(?::\d+:\d+)?)?)[\u2013\u2014]+/g, '$1---')
			.replace(/---boundary------boundary/g, '---boundary---\n---boundary')
			.replace(/(?<!\n|^)(---boundary)/g, '\n$1')
			.replace(/(---boundary(?::[^:\s\n]+(?::\d+:\d+)?)?---)(?!\n|$)/g, '$1\n')
	}

	/**
	 * Parse response content
	 * @param {string} source
	 * @returns {ParseResult}
	 */
	static parse(source) {
		const sanitized = StrictBoundaryInterpreter.normalizeBoundaries(source)
		const lines = sanitized.split('\n')
		const files = []
		let currentFile = null
		let hasOutsideMarkdown = false
		let afterBareBoundary = false
		const autoCountFiles = new Set()

		for (let i = 0; i < lines.length; i++) {
			const line = lines[i]

			// Match boundary opening: ---boundary:filename--- or ---boundary:filename:startLine:lineCount---
			const match = line.match(/^---boundary:([^:\s]+)(?::(\d+):(\d+))?---$/)

			if (match) {
				afterBareBoundary = false
				const path = match[1]

				if (currentFile) {
					files.push(currentFile)
					if (path === currentFile.filename) {
						currentFile = null
						continue
					}
				}

				currentFile = {
					filename: path,
					content: '',
					startLine: match[2] ? parseInt(match[2], 10) : undefined,
					lineCount: match[3] ? parseInt(match[3], 10) : undefined,
				}
				if (!match[3]) autoCountFiles.add(currentFile)
			} else if (line.trim() === '---boundary---' || line.trim() === '---boundary') {
				if (currentFile) {
					files.push(currentFile)
					currentFile = null
					afterBareBoundary = false
				} else {
					afterBareBoundary = true
				}
			} else if (afterBareBoundary && !currentFile) {
				const cmdMatch = line.trim().match(/^(@[a-z][a-z0-9_-]*)(?:\s+(.*))?$/i)
				if (cmdMatch) {
					currentFile = {
						filename: cmdMatch[1],
						content: cmdMatch[2] ? cmdMatch[2] + '\n' : '',
						startLine: undefined,
						lineCount: undefined,
					}
					afterBareBoundary = false
				} else if (line.trim()) {
					afterBareBoundary = false
					if (line.trim().startsWith('```')) hasOutsideMarkdown = true
				}
			} else {
				if (currentFile) {
					currentFile.content += line + '\n'
				} else {
					// Outside boundary blocks, check for markdown code blocks
					if (line.trim().startsWith('```')) {
						hasOutsideMarkdown = true
					}
				}
			}
		}

		if (currentFile) {
			files.push(currentFile)
		}

		// Cleanup file contents trailing newlines
		for (const f of files) {
			f.content = f.content.trimEnd()
		}

		if (hasOutsideMarkdown || (files.length === 0 && String(source).includes('```'))) {
			return {
				isValid: false,
				error: 'markdown_not_allowed_use_boundary',
				files: [],
			}
		}

		return {
			isValid: true,
			files,
		}
	}
}
