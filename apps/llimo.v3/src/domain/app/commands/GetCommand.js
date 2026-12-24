import { result } from '@nan0web/ui'
import { Command } from './Command.js'

export class GetCommand extends Command {
	static alias = 'get'
	static help = 'Read contents of file(s) or DB path(s)'
	static usage = '@get <path-or-glob>'
	static example = '---boundary:@get---\nsrc/index.js\n---boundary---'
	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const { db, os } = this.chat._
		const lines = this.content
			.split('\n')
			.map((l) => l.trim())
			.filter(Boolean)
		let resultText = `---boundary:@${GetCommand.alias}---\n`

		for (const pattern of lines) {
			if (pattern.startsWith('@')) {
				// DB path
				try {
					if (db) {
						const doc = await db.loadDocumentAs('.txt', pattern, '')
						if (typeof doc === 'string') {
							resultText += `${pattern}\n\`\`\`\n${doc}\n\`\`\`\n`
						} else {
							resultText += `${pattern}: not found or not a text file\n`
						}
					}
				} catch (e) {
					resultText += `${pattern}: error reading DB file: ${/** @type {any} */ (e).message}\n`
				}
			} else {
				// Local path/glob
				try {
					const resolved = await this.chat.resolvePaths(pattern)
					if (resolved.length > 0) {
						if (resolved.length > 5) {
							resultText += `${pattern}: too many files matched (${resolved.length}). Specify files explicitly.\n`
						} else {
							for (const { path } of resolved) {
								if (await os.exists(path)) {
									const doc = await os.readFile(path)
									const ext = path.split('.').pop() || 'txt'
									resultText += `${path}\n\`\`\`${ext}\n${doc}\n\`\`\`\n`
								} else {
									resultText += `File not found: ${path}\n`
								}
							}
						}
					} else {
						resultText += `No files matched pattern: ${pattern}\n`
					}
				} catch (e) {
					resultText += `${pattern}: error reading files: ${/** @type {any} */ (e).message}\n`
				}
			}
		}

		return result(resultText.trimEnd() + '\n---boundary---')
	}
}
