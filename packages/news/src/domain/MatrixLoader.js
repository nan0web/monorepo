import Markdown from '@nan0web/markdown'
import { MatrixNodeModel } from './MatrixNodeModel.js'

/**
 * Computes a SHA-256 hex digest using Web Crypto API for collision-resistant cache keys.
 * @param {string} text
 * @returns {Promise<string>}
 */
export async function hashText(text) {
	const data = new TextEncoder().encode(text)
	const digest = await globalThis.crypto.subtle.digest('SHA-256', data)
	return Array.from(new Uint8Array(digest))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('')
}

/**
 * MatrixLoader — loads semantic matrix nodes (`.md`, `.nan0`, `.yaml`, `.json`, etc.)
 * from `@nan0web/db`, parses frontmatter & prototypes via `@nan0web/markdown`,
 * and caches vectors by `sha256(content) + provider.id`.
 */
export class MatrixLoader {
	/**
	 * @param {{ db: import('@nan0web/db').DB, provider: import('@nan0web/ai').EmbeddingProviderModel, matrixRoot?: string, cacheRoot?: string }} opts
	 */
	constructor({ db, provider, matrixRoot = 'matrix', cacheRoot = 'matrix-cache' }) {
		/** @type {import('@nan0web/db').DB} */ this.$db = db
		/** @type {import('@nan0web/ai').EmbeddingProviderModel} */ this.$provider = provider
		/** @type {string} */ this.matrixRoot = matrixRoot.replace(/\/$/, '')
		/** @type {string} */ this.cacheRoot = cacheRoot.replace(/\/$/, '')
	}

	/**
	 * Loads all matrix nodes from `@nan0web/db`.
	 * @returns {Promise<MatrixNodeModel[]>}
	 */
	async load() {
		const uris = await this.#collectDocumentUris()
		const nodes = []
		const pending = []

		for (const uri of uris) {
			const parsed = await this.#loadNodeDocument(uri)
			if (!parsed) continue
			const node = new MatrixNodeModel(parsed.meta)
			for (const text of parsed.paragraphs) {
				const hash = await hashText(text)
				const cached = await this.#readCachedVector(hash)
				const proto = { text, hash, vector: cached || [] }
				node.prototypes.push(proto)
				if (!cached) pending.push(proto)
			}
			nodes.push(node)
		}

		if (pending.length > 0) {
			await this.#embedAndCache(pending)
		}
		return nodes
	}

	/**
	 * @returns {Promise<string[]>}
	 */
	async #collectDocumentUris() {
		const uris = new Set()
		for await (const entry of this.$db.browse(this.matrixRoot)) {
			const uri = entry.path || entry.uri || ''
			if (!entry.isDirectory && uri) uris.add(uri)
		}
		if (uris.size === 0 && this.$db.data instanceof Map) {
			const prefix = `${this.matrixRoot}/`
			for (const key of this.$db.data.keys()) {
				const norm = String(key).replace(/^\//, '')
				if (norm.startsWith(prefix)) uris.add(norm)
			}
		}
		return Array.from(uris).sort()
	}

	/**
	 * @param {string} uri
	 * @returns {Promise<{ meta: Record<string, any>, paragraphs: string[] } | null>}
	 */
	async #loadNodeDocument(uri) {
		const relPath = uri.replace(new RegExp(`^${this.matrixRoot}/`), '').replace(/\.[^.]+$/, '')
		const baseMeta = {
			path: relPath,
			polarity: relPath.startsWith('ban/') ? 'exclude' : 'include',
		}
		const raw = await this.$db.get(uri, null)
		if (typeof raw === 'string' && uri.endsWith('.md')) {
			return this.#parseMarkdownNode(baseMeta, raw)
		}
		const doc = await this.$db.loadDocument(uri.replace(/\.[^.]+$/, ''), null)
		if (doc && typeof doc === 'object') {
			const { prototypes = [], ...rest } = doc
			const paragraphs = Array.isArray(prototypes) ? prototypes.map(String).filter(Boolean) : []
			return { meta: { ...baseMeta, ...rest }, paragraphs }
		}
		return null
	}

	/**
	 * @param {Record<string, any>} baseMeta
	 * @param {string} raw
	 * @returns {{ meta: Record<string, any>, paragraphs: string[] }}
	 */
	#parseMarkdownNode(baseMeta, raw) {
		const md = new Markdown()
		const { content, metadata } = md.parseFrontmatter(raw)
		const elements = Markdown.parse(content)
		const paragraphs = elements
			.filter((el) => el.tag === 'p' || el.constructor?.name === 'MDParagraph')
			.map((el) => String(el.content || el.toString?.() || '').trim())
			.filter(Boolean)
		return { meta: { ...baseMeta, ...metadata }, paragraphs }
	}

	/**
	 * @param {string} hash
	 * @returns {Promise<number[] | null>}
	 */
	async #readCachedVector(hash) {
		const key = `${this.cacheRoot}/${this.$provider.id}/${hash}`
		const cached = await this.$db.loadDocument(key, null)
		if (cached && Array.isArray(cached.vector) && cached.vector.length > 0) {
			return cached.vector
		}
		return null
	}

	/**
	 * @param {Array<{ text: string, hash: string, vector: number[] }>} pending
	 */
	async #embedAndCache(pending) {
		const texts = pending.map((p) => p.text)
		const vectors = await this.$provider.embedBatch(texts, { type: 'passage' })
		for (let i = 0; i < pending.length; i++) {
			pending[i].vector = vectors[i] || []
			const key = `${this.cacheRoot}/${this.$provider.id}/${pending[i].hash}`
			await this.$db.saveDocument(key, {
				hash: pending[i].hash,
				providerId: this.$provider.id,
				vector: pending[i].vector,
			})
		}
	}
}
