function posixJoin(dir, name) {
	const cleanDir = String(dir || '').replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '')
	const cleanName = String(name || '').replace(/\\/g, '/').replace(/^\/+/, '')
	if (!cleanDir || cleanDir === '.') return cleanName
	return `${cleanDir}/${cleanName}`
}

function posixResolve(base, target) {
	const cleanTarget = String(target || '').replace(/\\/g, '/')
	const cleanBase = String(base || '').replace(/\\/g, '/')
	const raw = cleanTarget.startsWith('/') ? cleanTarget : cleanBase ? `${cleanBase}/${cleanTarget}` : cleanTarget
	const parts = []
	for (const seg of raw.split('/')) {
		if (!seg || seg === '.') continue
		if (seg === '..') parts.pop()
		else parts.push(seg)
	}
	return (raw.startsWith('/') ? '/' : '') + parts.join('/') || '.'
}

/**
 * Checks whether a string is a glob pattern rather than plain prose or a question.
 * @param {string} value
 * @returns {boolean}
 */
export function isGlobPattern(value) {
	const s = String(value || '').trim()
	if (!s || s.includes('\n')) return false
	if (!/[\*\?\{]/.test(s)) return false
	// Plain prose / questions containing spaces without path separators are not globs
	if (/\s/.test(s) && !s.includes('/') && !s.startsWith('@')) return false
	// Trailing '?' with no other glob tokens (e.g. "How?", "Why?") is punctuation, not a glob
	if (!s.includes('*') && !s.includes('{') && s.endsWith('?') && !s.slice(0, -1).includes('?')) {
		if (!s.includes('/') && !/\.\w/.test(s)) return false
	}
	// Single '{' without matching '}' is not a brace expansion glob
	if (!s.includes('*') && !s.includes('?') && !(s.includes('{') && s.includes('}'))) return false
	return true
}

/**
 * InputPacker — expands file paths, globs, checklist references, and CLI positionals into prompt text.
 */
export class InputPacker {
	/**
	 * @param {{ db?: any, os?: any, positionals?: string[], injectedFiles?: Map<string, number> }} [options]
	 */
	constructor(options = {}) {
		this.db = options.db || null
		this.os = options.os || null
		this.positionals = options.positionals || []
		this.injectedFiles = options.injectedFiles || new Map()
	}

	/**
	 * Expands a path or glob pattern into an array of `{ path, isDb }` entries.
	 * @param {string} relativePath
	 * @returns {Promise<Array<{ path: string, isDb: boolean }>>}
	 */
	async resolvePaths(relativePath) {
		if (!relativePath) return []

		if (relativePath.startsWith('@data/') || relativePath.startsWith('@workflows/')) {
			const dbPath = relativePath.startsWith('@workflows/')
				? `@data/uk/workflows/${relativePath.substring(11)}`
				: relativePath
			if (!dbPath.includes('*') && !dbPath.includes('?') && !dbPath.includes('{')) {
				return [{ path: dbPath, isDb: true }]
			}
		}

		if (isGlobPattern(relativePath)) {
			return this.resolveGlob(relativePath)
		}

		return [{ path: relativePath, isDb: false }]
	}

	/**
	 * Resolves a glob pattern via DB browse or filesystem fallback.
	 * @param {string} relativePath
	 * @returns {Promise<Array<{ path: string, isDb: boolean }>>}
	 */
	async resolveGlob(relativePath) {
		if (!isGlobPattern(relativePath)) return []
		try {
			const mm = (await import('micromatch')).default
			const pattern = relativePath.startsWith('@workflows/')
				? `@data/uk/workflows/${relativePath.substring(11)}`
				: relativePath
			const firstWildcard = pattern.search(/[\*\?\{]/)
			const lastSlash = firstWildcard !== -1 ? pattern.lastIndexOf('/', firstWildcard) : -1
			const baseDir = lastSlash !== -1 ? pattern.substring(0, lastSlash) : '.'
			const matches = []

			if (this.db && typeof this.db.browse === 'function') {
				const ignore = pattern.startsWith('@')
					? []
					: ['.git', 'node_modules', 'dist', '.datasets', 'chat', 'releases']
				for await (const entry of this.db.browse(baseDir, { depth: -1, ignore })) {
					const entryPath = entry.uri || entry.path || entry.name
					if (mm.isMatch(entryPath, pattern)) {
						matches.push({ path: entryPath, isDb: pattern.startsWith('@') })
					} else if (mm.isMatch(posixResolve(this.db.cwd || globalThis.process?.cwd?.() || '.', entryPath), pattern)) {
						matches.push({
							path: posixResolve(this.db.cwd || globalThis.process?.cwd?.() || '.', entryPath),
							isDb: pattern.startsWith('@'),
						})
					}
				}
				return matches
			}

			const { readdir } = await import('node:fs/promises')
			const globPattern = relativePath.replace(/\\/g, '/')
			const walk = async (dir) => {
				const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
				for (const entry of entries) {
					const fullPath = posixJoin(dir, entry.name)
					if (entry.isDirectory()) {
						if (entry.name !== 'node_modules' && entry.name !== '.git') await walk(fullPath)
					} else if (mm.isMatch(fullPath, globPattern)) {
						matches.push({ path: fullPath, isDb: false })
					}
				}
			}
			await walk(baseDir)
			return matches
		} catch {
			return []
		}
	}

	/**
	 * Reads a single entry from DB or OS port.
	 * @param {{ path: string, isDb: boolean }} entry
	 * @returns {Promise<string | null>}
	 */
	async readEntry(entry) {
		try {
			if (entry.isDb && this.db) {
				const content = await this.db.loadDocumentAs('.txt', entry.path)
				return typeof content === 'string' ? content : null
			}
			if (!entry.isDb && this.os && (await this.os.exists(entry.path))) {
				return await this.os.readFile(entry.path)
			}
		} catch {}
		return null
	}

	/**
	 * Resolves user input, loading referenced files and positional arguments.
	 * @param {string} input
	 * @returns {Promise<string>}
	 */
	async packInput(input) {
		this.injectedFiles.clear()
		let text = input

		if (input && !input.includes('\n')) {
			const resolved = await this.resolvePaths(input)
			if (resolved.length === 1) {
				const content = await this.readEntry(resolved[0])
				if (content !== null) {
					text = content
					this.injectedFiles.set(resolved[0].path, Buffer.byteLength(content, 'utf8'))
				}
			}
		}

		const injected = new Set()
		const outputLines = []
		for (const line of text.split('\n')) {
			const block = await this.expandChecklistLine(line, injected)
			outputLines.push(...block)
		}
		text = outputLines.join('\n')

		if (Array.isArray(this.positionals)) {
			for (const file of this.positionals) {
				if (typeof file !== 'string') continue
				for (const entry of await this.resolvePaths(file)) {
					if (injected.has(entry.path)) continue
					injected.add(entry.path)
					const content = await this.readEntry(entry)
					if (content === null) continue
					this.injectedFiles.set(entry.path, Buffer.byteLength(content, 'utf8'))
					text += `\n\n---boundary:${entry.path}---\n${content}\n---boundary---`
				}
			}
		}

		return text
	}

	/**
	 * Strictly resolves file/glob positional arguments, reporting missing paths instead of ignoring them.
	 * Supports filenames with spaces.
	 * @param {string[]} paths
	 * @returns {Promise<{ text: string, missing: string[] }>}
	 */
	async packStrictFiles(paths = []) {
		this.injectedFiles.clear()
		const missing = []
		const blocks = []
		const injected = new Set()

		for (const raw of paths) {
			const target = String(raw || '').trim()
			if (!target) continue
			const resolved = await this.resolvePaths(target)
			if (resolved.length === 0) {
				missing.push(target)
				continue
			}
			for (const entry of resolved) {
				if (injected.has(entry.path)) continue
				injected.add(entry.path)
				const content = await this.readEntry(entry)
				if (content === null) {
					missing.push(entry.path)
					continue
				}
				this.injectedFiles.set(entry.path, Buffer.byteLength(content, 'utf8'))
				blocks.push(`---boundary:${entry.path}---\n${content}\n---boundary---`)
			}
		}

		return { text: blocks.join('\n\n'), missing }
	}

	/**
	 * Expands `- [label](path)` checklist lines into fenced code blocks.
	 * @param {string} line
	 * @param {Set<string>} injected
	 * @returns {Promise<string[]>}
	 */
	async expandChecklistLine(line, injected) {
		if (!line.startsWith('- [') || !line.endsWith(')')) return [line]
		const parts = line.slice(3, -1).split('](')
		if (parts.length !== 2 || !parts[1]) return [line]
		const [label, relativePath] = parts
		const resolved = await this.resolvePaths(relativePath)
		const out = []
		for (const entry of resolved) {
			if (injected.has(entry.path)) continue
			injected.add(entry.path)
			const content = await this.readEntry(entry)
			if (content === null) continue
			this.injectedFiles.set(entry.path, Buffer.byteLength(content, 'utf8'))
			out.push(`---boundary:${entry.path}---`, content, '---boundary---')
		}
		return out.length > 0 ? out : [line]
	}
}
