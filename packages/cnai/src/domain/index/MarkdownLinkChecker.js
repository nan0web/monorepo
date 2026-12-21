import { Model } from '@nan0web/types'
import { Markdown, MDLink, MDImage, MDCodeBlock } from '@nan0web/markdown'
import { normalizePath } from '../utils/glob.js'

const INLINE_REF_RE = /(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g

/**
 * MarkdownLinkChecker — validates relative links, images, and frontmatter parent
 * references across Markdown files using @nan0web/markdown and VFS db.statDocument.
 */
export class MarkdownLinkChecker extends Model {
	/**
	 * @param {string} href
	 * @returns {boolean}
	 */
	static isRelativeRef(href) {
		const raw = String(href || '').trim()
		if (!raw || raw.startsWith('#')) return false
		if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) return false
		return true
	}

	/**
	 * Strips hash fragment and query string from a reference URL.
	 * @param {string} href
	 * @returns {string}
	 */
	static stripHashAndQuery(href) {
		return String(href || '')
			.split('#')[0]
			.split('?')[0]
			.trim()
	}

	/**
	 * Resolves a relative href from a source file path using pure segment arithmetic.
	 * @param {string} fromFile
	 * @param {string} targetHref
	 * @returns {string}
	 */
	static resolveRelative(fromFile, targetHref) {
		const clean = MarkdownLinkChecker.stripHashAndQuery(targetHref)
		if (!clean) return ''
		if (clean.startsWith('/')) return normalizePath(clean)
		const baseParts = normalizePath(fromFile).split('/').slice(0, -1)
		const parts = [...baseParts, ...clean.split('/')]
		const out = []
		let overflows = 0
		for (const part of parts) {
			if (!part || part === '.') continue
			if (part === '..') {
				if (out.length > 0) out.pop()
				else overflows++
			} else {
				out.push(part)
			}
		}
		const prefix = '../'.repeat(overflows)
		return `${prefix}${out.join('/')}`
	}

	/**
	 * Finds 1-based line number of a substring inside raw text.
	 * @param {string} raw
	 * @param {string} needle
	 * @returns {number}
	 */
	_findLine(raw, needle) {
		const idx = raw.indexOf(needle)
		if (idx === -1) return 1
		return raw.slice(0, idx).split('\n').length
	}

	/**
	 * Walks parsed MDElement tree to collect links and images (skipping code blocks).
	 * @param {any[]} elements
	 * @param {string} raw
	 * @param {Array<{ target: string, kind: 'link'|'image', line: number }>} found
	 */
	_walkElements(elements, raw, found) {
		for (const el of elements || []) {
			if (!el || el instanceof MDCodeBlock) continue
			if (el instanceof MDImage && el.src) {
				found.push({ target: el.src, kind: 'image', line: this._findLine(raw, el.src) })
			} else if (el instanceof MDLink && el.href) {
				found.push({ target: el.href, kind: 'link', line: this._findLine(raw, el.href) })
			} else if (el.content && !el.children?.length) {
				const text = String(el.content)
				for (const match of text.matchAll(INLINE_REF_RE)) {
					const kind = match[1] === '!' ? 'image' : 'link'
					const target = match[3]
					found.push({ target, kind, line: this._findLine(raw, match[0]) })
				}
			}
			if (el.children?.length) this._walkElements(el.children, raw, found)
		}
	}

	/**
	 * Extracts all unique relative Markdown references (links, images, frontmatter parent).
	 * @param {string} relPath
	 * @param {string} content
	 * @returns {Array<{ source: string, target: string, resolved: string, kind: string, line: number }>}
	 */
	extractLinks(relPath, content) {
		const raw = String(content || '')
		const source = normalizePath(relPath)
		const md = new Markdown(raw)
		/** @type {Array<{ target: string, kind: 'link'|'image'|'frontmatter:parent', line: number }>} */
		const rawRefs = []

		const parent = md.vars?.parent
		if (typeof parent === 'string' && parent.trim()) {
			rawRefs.push({
				target: parent.trim(),
				kind: 'frontmatter:parent',
				line: this._findLine(raw, 'parent:'),
			})
		}

		this._walkElements(md.document?.children || [], raw, rawRefs)

		const seen = new Set()
		const links = []
		for (const ref of rawRefs) {
			if (!MarkdownLinkChecker.isRelativeRef(ref.target)) continue
			const resolved = MarkdownLinkChecker.resolveRelative(source, ref.target)
			if (!resolved) continue
			const key = `${source}|${ref.target}|${ref.kind}|${ref.line}`
			if (seen.has(key)) continue
			seen.add(key)
			links.push({ source, target: ref.target, resolved, kind: ref.kind, line: ref.line })
		}
		return links
	}

	/**
	 * Checks whether a resolved relative target exists in the injected DB.
	 * @param {any} db
	 * @param {string} resolved
	 * @returns {Promise<boolean>}
	 */
	async _targetExists(db, resolved) {
		if (!resolved || resolved.startsWith('../')) return false
		const st = await db.statDocument(resolved).catch(() => ({ exists: false }))
		if (st?.exists) return true
		const readme = await db.statDocument(`${resolved}/README.md`).catch(() => ({ exists: false }))
		if (readme?.exists) return true
		const entries = await db.listDir(resolved).catch(() => [])
		return Array.isArray(entries) && entries.length > 0
	}

	/**
	 * Checks link integrity across given Markdown files via injected VFS db.
	 * @param {any} db
	 * @param {string[]} mdFiles
	 * @param {{ targetFile?: string }} [opts]
	 */
	async checkIntegrity(db, mdFiles, opts = {}) {
		const targetFile = opts.targetFile ? normalizePath(opts.targetFile) : ''
		/** @type {Array<{ source: string, target: string, resolved: string, kind: string, line: number }>} */
		const links = []
		/** @type {Array<{ source: string, target: string, resolved: string, kind: string, line: number, reason: string }>} */
		const broken = []
		/** @type {Array<{ source: string, target: string, resolved: string, kind: string, line: number }>} */
		const inbound = []

		for (const file of mdFiles) {
			const rel = normalizePath(typeof db.relative === 'function' ? db.relative(file) : file)
			const raw = await db.loadDocumentAs('.txt', rel).catch(() => '')
			if (!raw || typeof raw !== 'string') continue
			for (const ref of this.extractLinks(rel, raw)) {
				links.push(ref)
				const exists = await this._targetExists(db, ref.resolved)
				if (!exists) broken.push({ ...ref, reason: 'not_found' })
				if (targetFile && ref.resolved === targetFile && ref.source !== targetFile) {
					inbound.push(ref)
				}
			}
		}

		return {
			totalFiles: mdFiles.length,
			totalLinks: links.length,
			links,
			broken,
			inbound,
			valid: broken.length === 0,
		}
	}
}
