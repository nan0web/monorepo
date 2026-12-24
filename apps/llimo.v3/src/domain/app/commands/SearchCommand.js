import { show, result } from '@nan0web/ui'
import { Command } from './Command.js'

const MAX_FALLBACK_FILES = 500

/**
 * Formats a single `@nan0web/cnai` Projection item for LLM/CLI display.
 * @param {any} item
 * @returns {string}
 */
function formatProjection(item) {
	const src = item.source || item.file || 'unknown'
	const slice = Array.isArray(item.slice) ? `${item.slice[0]}-${item.slice[1]}` : ''
	const tokens = item.totalTokens !== undefined ? ` | tokens: ${item.totalTokens}` : ''
	const header = slice ? `Source: ${src} [${slice}]${tokens}` : `Source: ${src}${tokens}`
	return `${header}\n${item.content || ''}\n────────────────────────────────────────\n`
}

/**
 * Returns true if the target directory points at the user's home directory (`~`).
 * @param {string} targetDir
 * @param {string} homeDir
 * @param {import('node:path')} pathMod
 * @returns {boolean}
 */
function isHomeDirectory(targetDir, homeDir, pathMod) {
	if (!targetDir) return false
	if (targetDir === '~' || targetDir === '~/') return true
	if (!homeDir) return false
	return pathMod.resolve(targetDir) === pathMod.resolve(homeDir)
}

export class SearchCommand extends Command {
	static alias = 'search'
	static help = 'Search project files via @nan0web/cnai vector index or scoped text fallback'
	static usage = '@search <query>'
	static example = '---boundary:@search---\nAiStrategyModel\n---boundary---'

	/**
	 * Runs semantic search via @nan0web/cnai with explicit status and safe fallback.
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const lines = this.content.split('\n').map((l) => l.trim()).filter(Boolean)
		const query = lines[0] || ''
		const searchDir = lines[1] || '.'
		const workspaceRoot = this.chat?._?.['workspaceRoot'] || process.cwd()
		let resultText = `---boundary:@${SearchCommand.alias}---\n`

		if (!query) {
			return result(`${resultText}Error: Empty search query\n---boundary---`)
		}

		const isTesting =
			typeof globalThis.it === 'function' ||
			process.env.NODE_ENV === 'test' ||
			process.argv.some((arg) => arg.includes('test'))

		let ragNote = ''
		const canRunRag = typeof this.chat?.searchIntentFactory === 'function' || !isTesting
		if (canRunRag) {
			try {
				yield show(`Searching (vector) in ${workspaceRoot}: "${query}"`, 'info')
				const searchApp =
					typeof this.chat?.searchIntentFactory === 'function'
						? this.chat.searchIntentFactory({ query, limit: 10 }, { workspaceRoot, db: this.chat?._?.db })
						: new (await import('@nan0web/cnai')).SearchSourcesIntent(
								{ query, limit: 10, json: false },
								{ workspaceRoot, db: this.chat?._?.db }
							)

				let projections = []
				for await (const it of searchApp.run()) {
					if (it.type === 'progress') yield it
					if (it.type === 'result') {
						projections = Array.isArray(it.data)
							? it.data
							: it.data?.projections || []
					}
				}

				if (projections.length > 0) {
					resultText += `Search query: "${query}" | mode: vector | root: ${workspaceRoot}\n\n`
					for (const item of projections) resultText += formatProjection(item)
					return result(`${resultText.trimEnd()}\n---boundary---`)
				}
				ragNote = 'Vector search returned 0 results (index may be missing or empty).'
			} catch (err) {
				ragNote = `Vector search unavailable: ${/** @type {any} */ (err).message}`
			}
		}

		resultText += await this._runFallbackSearch(query, searchDir, workspaceRoot, ragNote)
		return result(`${resultText.trimEnd()}\n---boundary---`)
	}

	/**
	 * Executes bounded text fallback search, refusing recursive home directory scans.
	 * @param {string} query
	 * @param {string} searchDir
	 * @param {string} workspaceRoot
	 * @param {string} ragNote
	 * @returns {Promise<string>}
	 */
	async _runFallbackSearch(query, searchDir, workspaceRoot, ragNote) {
		const pathMod = await import('node:path')
		const homeDir =
			this.chat?._?.homeDir ||
			(typeof this.chat?._?.os?.homedir === 'function' ? this.chat._.os.homedir() : '')
		if (isHomeDirectory(searchDir, homeDir, pathMod) || (searchDir === '.' && isHomeDirectory(workspaceRoot, homeDir, pathMod))) {
			const note = ragNote ? `${ragNote}\n` : ''
			return `${note}Search refused: recursive fallback scan of home directory (~) is disabled. Run inside a project directory or build the @nan0web/cnai vector index.\n`
		}

		const { readdir, readFile } = await import('node:fs/promises')
		let text = `${ragNote ? `${ragNote}\n` : ''}Search query: "${query}" | mode: fallback | dir: ${searchDir}\n\n`
		const matches = []
		let scanned = 0
		const walk = async (dir) => {
			if (scanned >= MAX_FALLBACK_FILES) return
			const entries = await readdir(dir, { withFileTypes: true })
			for (const entry of entries) {
				if (scanned >= MAX_FALLBACK_FILES) break
				const fullPath = pathMod.join(dir, entry.name)
				if (fullPath.includes('node_modules') || fullPath.includes('.git')) continue
				if (entry.isDirectory()) await walk(fullPath)
				else if (entry.isFile()) {
					scanned++
					try {
						const content = await readFile(fullPath, 'utf8')
						if (!content.includes(query)) continue
						const lineMatches = []
						content.split('\n').forEach((lineText, idx) => {
							if (lineText.includes(query)) lineMatches.push({ lineNum: idx + 1, content: lineText.trim() })
						})
						matches.push({ path: fullPath, lines: lineMatches.slice(0, 10) })
					} catch {}
				}
			}
		}
		try {
			await walk(searchDir)
			if (matches.length === 0) return `${text}No matches found (scanned ${scanned} files)\n`
			for (const match of matches) {
				text += `File: ${match.path}\n`
				match.lines.forEach((lm) => { text += `  Line ${lm.lineNum}: ${lm.content}\n` })
				text += '\n'
			}
			if (scanned >= MAX_FALLBACK_FILES) text += `... [limit reached: scanned ${MAX_FALLBACK_FILES} files]\n`
			return text
		} catch (err) {
			return `${text}Error performing search: ${/** @type {any} */ (err).message}\n`
		}
	}
}
