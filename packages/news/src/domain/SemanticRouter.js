import { hashText } from './MatrixLoader.js'
import { SemanticRoutingLogModel } from './SemanticRoutingLogModel.js'

const GAMMA = 1.5
const EPSILON = 0.01

/**
 * Computes cosine similarity between two numeric vectors.
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number}
 */
export function cosineSimilarity(a, b) {
	if (!a?.length || !b?.length || a.length !== b.length) return 0
	let dot = 0
	let normA = 0
	let normB = 0
	for (let i = 0; i < a.length; i++) {
		dot += a[i] * b[i]
		normA += a[i] * a[i]
		normB += b[i] * b[i]
	}
	const denom = Math.sqrt(normA) * Math.sqrt(normB)
	return denom === 0 ? 0 : dot / denom
}

/**
 * Normalizes raw cosine similarity s in [-1, 1] to u in [0, 1].
 * @param {number} s
 * @returns {number}
 */
export function normalizeSimilarity(s) {
	return Math.min(1, Math.max(0, s))
}

/**
 * SemanticRouter — LLM-free embedding-based news router with ban interception,
 * multiplicative multi-vector scoring, 72h spatial-temporal deduplication, and audit logging.
 */
export class SemanticRouter {
	/**
	 * @param {{
	 *   db: import('@nan0web/db').DB,
	 *   provider: import('@nan0web/ai').EmbeddingProviderModel,
	 *   loader: import('./MatrixLoader.js').MatrixLoader,
	 *   dedupWindowHours?: number,
	 *   dedupThreshold?: number,
	 * }} opts
	 */
	constructor({ db, provider, loader, dedupWindowHours = 72, dedupThreshold = 0.9 }) {
		/** @type {import('@nan0web/db').DB} */ this.$db = db
		/** @type {import('@nan0web/ai').EmbeddingProviderModel} */ this.$provider = provider
		/** @type {import('./MatrixLoader.js').MatrixLoader} */ this.$loader = loader
		/** @type {number} */ this.dedupWindowHours = dedupWindowHours
		/** @type {number} */ this.dedupThreshold = dedupThreshold
		/** @type {import('./MatrixNodeModel.js').MatrixNodeModel[] | null} */
		this._nodes = null
	}

	/**
	 * Routes a single NewsArticle through the semantic matrix and persists an audit log.
	 * @param {import('./NewsArticle.js').NewsArticle} article
	 * @returns {Promise<SemanticRoutingLogModel>}
	 */
	async route(article) {
		const nodes = await this.#getNodes()
		const itemId = await this.#resolveItemId(article)
		const blocks = this.#extractBlocks(article)
		const blockVectors = await this.$provider.embedBatch(blocks, { type: 'query' })

		const banHit = this.#evaluateBanNodes(nodes, blockVectors)
		if (banHit) {
			return this.#saveLog(new SemanticRoutingLogModel({
				itemId,
				providerId: this.$provider.id,
				decision: 'rejected_ban',
				matchedNode: banHit.node,
				matchedBlockIndex: banHit.blockIndex,
				rawScore: banHit.rawScore,
				normalizedScore: banHit.normalizedScore,
				thresholdUsed: banHit.threshold,
				topCandidates: [],
			}))
		}

		const candidates = this.#evaluateIncludeNodes(nodes, blockVectors)
		const best = candidates[0]
		if (!best || best.score < best.threshold) {
			return this.#saveLog(new SemanticRoutingLogModel({
				itemId,
				providerId: this.$provider.id,
				decision: 'rejected_low_score',
				matchedNode: best ? best.node : '',
				matchedBlockIndex: best ? best.bestBlockIndex : -1,
				rawScore: best ? best.rawScore : 0,
				normalizedScore: best ? best.score : 0,
				thresholdUsed: best ? best.threshold : 0,
				topCandidates: candidates.slice(0, 5),
			}))
		}

		const dedupHit = await this.#checkAndRecordDedup(itemId, article, blocks)
		if (dedupHit) {
			return this.#saveLog(new SemanticRoutingLogModel({
				itemId,
				providerId: this.$provider.id,
				decision: 'deduplicated',
				matchedNode: best.node,
				matchedBlockIndex: best.bestBlockIndex,
				rawScore: dedupHit.rawScore,
				normalizedScore: dedupHit.normalizedScore,
				thresholdUsed: this.dedupThreshold,
				topCandidates: candidates.slice(0, 5),
				duplicateOfItemId: dedupHit.duplicateOfItemId,
			}))
		}

		return this.#saveLog(new SemanticRoutingLogModel({
			itemId,
			providerId: this.$provider.id,
			decision: 'accepted',
			matchedNode: best.node,
			matchedBlockIndex: best.bestBlockIndex,
			rawScore: best.rawScore,
			normalizedScore: best.score,
			thresholdUsed: best.threshold,
			topCandidates: candidates.slice(0, 5),
		}))
	}

	async #getNodes() {
		if (!this._nodes) {
			const all = await this.$loader.load()
			this._nodes = all.filter((n) => !n.disabled && n.prototypes.length > 0)
		}
		return this._nodes
	}

	/**
	 * @param {import('./NewsArticle.js').NewsArticle} article
	 * @returns {Promise<string>}
	 */
	async #resolveItemId(article) {
		return hashText(`${article.url || ''}|${article.title || ''}|${article.published || ''}`)
	}

	/**
	 * @param {import('./NewsArticle.js').NewsArticle} article
	 * @returns {string[]}
	 */
	#extractBlocks(article) {
		if (Array.isArray(article.blocks) && article.blocks.length > 0) {
			return article.blocks.map(String).filter(Boolean)
		}
		return [article.title || ''].filter(Boolean)
	}

	/**
	 * @param {import('./MatrixNodeModel.js').MatrixNodeModel[]} nodes
	 * @param {number[][]} blockVectors
	 */
	#evaluateBanNodes(nodes, blockVectors) {
		let worst = null
		for (const node of nodes) {
			if (node.polarity !== 'exclude') continue
			for (let k = 0; k < blockVectors.length; k++) {
				for (const proto of node.prototypes) {
					const rawScore = cosineSimilarity(blockVectors[k], proto.vector)
					const normalizedScore = normalizeSimilarity(rawScore)
					if (normalizedScore >= node.threshold) {
						if (!worst || normalizedScore > worst.normalizedScore) {
							worst = {
								node: node.path,
								blockIndex: k,
								rawScore,
								normalizedScore,
								threshold: node.threshold,
							}
						}
					}
				}
			}
		}
		return worst
	}

	/**
	 * @param {import('./MatrixNodeModel.js').MatrixNodeModel[]} nodes
	 * @param {number[][]} blockVectors
	 */
	#evaluateIncludeNodes(nodes, blockVectors) {
		const results = []
		for (const node of nodes) {
			if (node.polarity !== 'include') continue
			const blockScores = blockVectors.map((bv) =>
				this.#maxProtoSimilarity(bv, node.prototypes)
			)
			const uTitle = blockScores[0]?.normalized ?? 0
			const uLead = blockScores.length > 1 ? blockScores[1].normalized : uTitle
			const chunkSlice = blockScores.length > 2 ? blockScores.slice(2) : blockScores
			const bestChunk = chunkSlice.reduce(
				(acc, cur) => (cur.normalized > acc.normalized ? cur : acc),
				{ raw: 0, normalized: 0, index: 0 }
			)
			const base =
				Math.pow(Math.max(uTitle, EPSILON), 0.35) *
				Math.pow(Math.max(uLead, EPSILON), 0.45) *
				Math.pow(Math.max(bestChunk.normalized, EPSILON), 0.2)
			const score = Math.pow(base, GAMMA)
			results.push({
				node: node.path,
				score,
				weightedScore: score * node.weight,
				rawScore: bestChunk.raw,
				threshold: node.threshold,
				bestBlockIndex: bestChunk.index,
			})
		}
		return results.sort((a, b) => b.weightedScore - a.weightedScore)
	}

	/**
	 * @param {number[]} vec
	 * @param {Array<{ vector: number[] }>} prototypes
	 */
	#maxProtoSimilarity(vec, prototypes) {
		let bestRaw = -1
		for (const proto of prototypes) {
			const raw = cosineSimilarity(vec, proto.vector)
			if (raw > bestRaw) bestRaw = raw
		}
		return { raw: bestRaw, normalized: normalizeSimilarity(bestRaw), index: 0 }
	}

	/**
	 * @param {string} itemId
	 * @param {import('./NewsArticle.js').NewsArticle} article
	 * @param {string[]} blocks
	 */
	async #checkAndRecordDedup(itemId, article, blocks) {
		const compositeText = blocks.slice(0, 2).join('\n')
		const [vector] = await this.$provider.embedBatch([compositeText], { type: 'query' })
		const publishedMs = Date.parse(article.published || '') || Date.now()
		const windowMs = this.dedupWindowHours * 3600 * 1000
		const indexKey = `routing-dedup/${this.$provider.id}`
		const stored = await this.$db.loadDocument(indexKey, [])
		const entries = Array.isArray(stored) ? stored : []

		for (const entry of entries) {
			if (Math.abs(publishedMs - entry.publishedMs) > windowMs) continue
			const rawScore = cosineSimilarity(vector, entry.vector)
			const normalizedScore = normalizeSimilarity(rawScore)
			if (normalizedScore >= this.dedupThreshold) {
				return { duplicateOfItemId: entry.itemId, rawScore, normalizedScore }
			}
		}

		entries.push({ itemId, publishedMs, vector })
		await this.$db.saveDocument(indexKey, entries)
		return null
	}

	/**
	 * @param {SemanticRoutingLogModel} log
	 * @returns {Promise<SemanticRoutingLogModel>}
	 */
	async #saveLog(log) {
		await this.$db.saveDocument(`routing-logs/${log.itemId}`, log)
		return log
	}
}
