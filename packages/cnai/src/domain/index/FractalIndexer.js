import crypto from 'node:crypto'
import { Model, ModelError } from '@nan0web/types'
import { FastApiDiscovery } from '@nan0web/inspect/domain/ast/FastApiDiscovery'
import { CallGraphIndex } from '@nan0web/inspect/domain/ast/CallGraphIndex'
import { VectorDB } from './VectorDB.js'
import { IndexCacheModel } from './IndexCacheModel.js'
import { VaultContext } from '../utils/VaultContext.js'
import { filterByInclude } from '../utils/glob.js'

const IGNORE_DIRS = new Set([
	'node_modules',
	'dist',
	'.git',
	'.datasets',
	'.nan0kb',
	'coverage',
	'playwright-report',
	'test-results',
])

/**
 * FractalIndexer — 3-level fractal RAG indexer (L0 Map -> L1 Contracts -> L2 <=40-line chunks)
 * with incremental SHA-256 invalidation and Zero-Leak Vault support.
 */
export class FractalIndexer extends Model {
	static tier = {
		help: 'Target fractal tier: L0, L1, L2, or all',
		type: 'string',
		default: 'all',
		options: ['L0', 'L1', 'L2', 'all'],
	}

	static maxChunkLines = {
		help: 'Maximum lines per L2 code chunk',
		type: 'number',
		default: 40,
	}

	static include = {
		help: 'Glob pattern to filter files (e.g. "**/AGENTS.md")',
		type: 'string',
		default: '',
	}

	/**
	 * @param {Partial<FractalIndexer> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {'L0' | 'L1' | 'L2' | 'all'} Target fractal tier */ this.tier
		/** @type {number} Maximum lines per L2 code chunk */ this.maxChunkLines =
			Number(this.maxChunkLines) || 40
		/** @type {string} Glob include pattern */ this.include
		/** @type {FastApiDiscovery} API contract extractor from @nan0web/inspect */ this._apiDiscovery =
			new FastApiDiscovery()
		/** @type {CallGraphIndex} Lightweight AST call graph index */ this._callGraph =
			new CallGraphIndex()
	}

	/**
	 * Computes SHA-256 hex digest of content.
	 * @param {string} content
	 * @returns {string}
	 */
	static hashSha256(content) {
		return crypto.createHash('sha256').update(String(content)).digest('hex')
	}

	/**
	 * Scans workspace files via injected DB without node:fs.
	 * @param {any} db
	 * @param {string} [dir='.']
	 * @returns {Promise<string[]>}
	 */
	async _scanFiles(db, dir = '.') {
		const out = []
		const entries = await db.listDir(dir).catch(() => [])
		for (const entry of entries) {
			const name = entry.name || ''
			const full = entry.path || (dir === '.' ? name : `${dir}/${name}`)
			if (entry.isDirectory) {
				if (name.startsWith('.') || IGNORE_DIRS.has(name)) continue
				out.push(...(await this._scanFiles(db, full)))
			} else {
				out.push(full)
			}
		}
		return out
	}

	/**
	 * Extracts YAML frontmatter from AGENTS.md content.
	 * @param {string} content
	 * @returns {string}
	 */
	_extractFrontmatter(content) {
		const match = String(content).match(/^---\r?\n([\s\S]*?)\r?\n---/)
		return match ? match[1].trim() : String(content).slice(0, 400)
	}

	/**
	 * Extracts compact API contract card for L1 via FastApiDiscovery (@nan0web/inspect).
	 * @param {string} relPath
	 * @param {string} content
	 * @returns {string}
	 */
	_extractApiCard(relPath, content) {
		const extracted = this._apiDiscovery.extractFromSource(String(content), {
			fileName: relPath,
			depth: 1,
		})
		const card = this._apiDiscovery.toApiCard(extracted)
		return card ? `// ${relPath}\n${card}` : ''
	}

	/**
	 * Builds lightweight AST import/export/call graph via CallGraphIndex (@nan0web/inspect).
	 * @param {import('@nan0web/inspect/domain/ast/CallGraphIndex').FileInput[] | Record<string, string>} files
	 */
	buildCallGraph(files) {
		return this._callGraph.buildIndex(files)
	}

	/**
	 * Finds indexed import, export, and call references for a symbol name.
	 * @param {string} symbolName
	 */
	findReferences(symbolName) {
		return this._callGraph.findReferences(symbolName)
	}

	/**
	 * Splits content into <= maxChunkLines chunks for L2.
	 * @param {string} relPath
	 * @param {string} content
	 * @returns {string[]}
	 */
	_chunkLines(relPath, content) {
		const lines = String(content).split('\n')
		const limit = this.maxChunkLines || 40
		const chunks = []
		for (let i = 0; i < lines.length; i += limit) {
			const slice = lines
				.slice(i, i + limit)
				.join('\n')
				.trim()
			if (slice) chunks.push(`// ${relPath}:${i + 1}\n${slice}`)
		}
		return chunks
	}

	/**
	 * Checks whether a relative path belongs to a fractal tier.
	 * @param {string} rel
	 * @param {string} base
	 * @param {'L0'|'L1'|'L2'} tier
	 * @returns {boolean}
	 */
	_matchesTier(rel, base, tier) {
		if (tier === 'L0')
			return base === 'AGENTS.md' || base === 'modules.csv' || base === 'package.json'
		if (tier === 'L1')
			return base === 'README.md' || rel.includes('snippets/') || /\.(js|ts)$/.test(base)
		return base === 'task.md' || base === 'tour.nan0' || /\.(js|ts)$/.test(base)
	}

	/**
	 * Extracts raw text chunks from file content for a target tier.
	 * @param {string} rel
	 * @param {string} base
	 * @param {string} raw
	 * @param {'L0'|'L1'|'L2'} tier
	 * @param {boolean} hasInclude
	 * @returns {string[]}
	 */
	_extractTierTexts(rel, base, raw, tier, hasInclude) {
		if (tier === 'L0') {
			const summary =
				base === 'AGENTS.md' || (hasInclude && base.endsWith('.md'))
					? this._extractFrontmatter(raw)
					: raw.slice(0, 600)
			return summary ? [`[${rel}]\n${summary}`] : []
		}
		if (tier === 'L1') {
			if (/\.(js|ts)$/.test(base) && !rel.includes('snippets/')) {
				const card = this._extractApiCard(rel, raw)
				return card ? [card] : []
			}
			return [raw.slice(0, 1200)]
		}
		return this._chunkLines(rel, raw)
	}

	/**
	 * Builds raw text chunks for a specific fractal tier.
	 * @param {any} db
	 * @param {string[]} files
	 * @param {'L0'|'L1'|'L2'} tier
	 * @param {boolean} [hasInclude=false]
	 */
	async _collectTierItems(db, files, tier, hasInclude = false) {
		const items = []
		for (const file of files) {
			const rel = typeof db.relative === 'function' ? db.relative(file) : file
			const base = rel.split('/').pop() || ''
			if (!hasInclude && !this._matchesTier(rel, base, tier)) continue
			const raw = await db.loadDocumentAs('.txt', rel).catch(() => '')
			if (!raw || typeof raw !== 'string') continue
			const texts = this._extractTierTexts(rel, base, raw, tier, hasInclude)
			if (texts.length === 0) continue
			items.push({
				file: rel,
				fileHash: FractalIndexer.hashSha256(raw),
				chunks: texts.map((content) => ({ content, hash: FractalIndexer.hashSha256(content) })),
			})
		}
		return items
	}

	/**
	 * Indexes requested tiers incrementally using SHA-256 hashes.
	 * @param {import('./Embedder.js').Embedder} embedder
	 * @param {{ force?: boolean, include?: string }} [opts]
	 */
	async indexAll(embedder, opts = { force: false }) {
		const db = /** @type {any} */ (this._).db || /** @type {any} */ (this._).workspaceDb
		if (!db) throw new ModelError({ db: 'Database instance is required for FractalIndexer' })

		const vault = await VaultContext.detect(db, '.')
		const kbDir = vault.getKbDir()
		const include = opts.include ?? this.include ?? ''
		let files = await this._scanFiles(db, '.')
		if (include) {
			const relFiles = files.map((f) => (typeof db.relative === 'function' ? db.relative(f) : f))
			files = filterByInclude(relFiles, include)
		}
		const tiers = this.tier === 'all' ? ['L0', 'L1', 'L2'] : [this.tier]
		/** @type {Record<string, { indexed: number, cached: number }>} */
		const summary = {}

		for (const tier of /** @type {Array<'L0'|'L1'|'L2'>} */ (tiers)) {
			summary[tier] = await this._indexTier(
				db,
				kbDir,
				tier,
				files,
				embedder,
				Boolean(opts.force),
				Boolean(include)
			)
		}

		return { kbDir, vault: vault.isActive(), tiers: summary }
	}

	/**
	 * Builds and saves a VectorDB index from collected tier items.
	 * @param {any} db
	 * @param {'L0'|'L1'|'L2'} tier
	 * @param {Array<{ file: string, chunks: Array<{ content: string }> }>} items
	 * @param {import('./Embedder.js').Embedder} embedder
	 * @param {string} indexPath
	 */
	async _buildVectorIndex(db, tier, items, embedder, indexPath) {
		const allTexts = items.flatMap((it) => it.chunks.map((c) => c.content))
		const vectors = await embedder.embedBatch(allTexts, { type: 'passage' })
		const vdb = new VectorDB({ dim: vectors[0]?.length || 1024 }, { db })
		let idx = 0
		for (const item of items) {
			for (const chunk of item.chunks) {
				vdb.addVector(vectors[idx++], { file: item.file, content: chunk.content, tier })
			}
		}
		await vdb.save(indexPath)
	}

	/**
	 * Indexes a single tier and skips unchanged files via SHA-256 cache.
	 * @param {any} db
	 * @param {string} kbDir
	 * @param {'L0'|'L1'|'L2'} tier
	 * @param {string[]} files
	 * @param {import('./Embedder.js').Embedder} embedder
	 * @param {boolean} force
	 * @param {boolean} [hasInclude=false]
	 */
	async _indexTier(db, kbDir, tier, files, embedder, force, hasInclude = false) {
		const items = await this._collectTierItems(db, files, tier, hasInclude)
		if (items.length === 0) return { indexed: 0, cached: 0 }
		const indexPath = `${kbDir}/${tier}/index.bin`
		const cachePath = `${kbDir}/${tier}/index.cache.json`
		const oldCache = await this._loadCache(db, cachePath)
		const newCache = new IndexCacheModel()
		let needsRebuild =
			force || !(await db.statDocument(indexPath).catch(() => ({ exists: false }))).exists
		for (const item of items) {
			newCache.setHashes(item.file, [item.fileHash])
			if (!oldCache.isUnchanged(item.file, [item.fileHash])) needsRebuild = true
		}
		if (!needsRebuild) return { indexed: 0, cached: items.length }
		await this._buildVectorIndex(db, tier, items, embedder, indexPath)
		await db.saveDocument(cachePath, JSON.stringify(newCache.entries, null, 2))
		return { indexed: items.length, cached: 0 }
	}

	/**
	 * @param {any} db
	 * @param {string} cachePath
	 * @returns {Promise<IndexCacheModel>}
	 */
	async _loadCache(db, cachePath) {
		const raw = await db.loadDocument(cachePath).catch(() => null)
		if (!raw) return new IndexCacheModel()
		try {
			const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
			return new IndexCacheModel(parsed?.entries ? parsed : { entries: parsed })
		} catch {
			return new IndexCacheModel()
		}
	}

	/**
	 * Searches a specific tier or cascades across L0 -> L1 -> L2.
	 * @param {string} query
	 * @param {import('./Embedder.js').Embedder} embedder
	 * @param {{ tier?: 'L0'|'L1'|'L2'|'all', limit?: number }} [opts]
	 */
	async search(query, embedder, opts = {}) {
		const db = /** @type {any} */ (this._).db || /** @type {any} */ (this._).workspaceDb
		if (!db) throw new ModelError({ db: 'Database instance is required for FractalIndexer' })

		const vault = await VaultContext.detect(db, '.')
		const kbDir = vault.getKbDir()
		const targetTier = opts.tier || this.tier || 'all'
		const tiers = targetTier === 'all' ? ['L0', 'L1', 'L2'] : [targetTier]
		const queryVec = await embedder.embed(query, { type: 'query' })

		const results = []
		for (const tier of tiers) {
			const vdb = new VectorDB({}, { db })
			const loaded = await vdb.load(`${kbDir}/${tier}/index.bin`).catch(() => false)
			if (!loaded) continue
			for (const hit of vdb.search(/** @type {number[]} */ (queryVec), opts.limit || 10)) {
				results.push({ ...hit, tier })
			}
		}

		return results.sort((a, b) => a.distance - b.distance).slice(0, opts.limit || 10)
	}
}
