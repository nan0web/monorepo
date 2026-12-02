import { Model } from '@nan0web/types'

/**
 * SemanticRoutingLogModel — Audit log entry for a single article routing decision.
 * Persisted in @nan0web/db under `routing-logs/{itemId}`.
 */
export class SemanticRoutingLogModel extends Model {
	static itemId = { help: 'Unique article identifier', default: '' }
	static providerId = { help: 'Embedding provider identifier', default: '' }
	static decision = {
		help: 'Final routing decision',
		default: 'rejected_low_score',
		options: ['accepted', 'rejected_ban', 'rejected_low_score', 'deduplicated'],
	}
	static matchedNode = { help: 'Matched matrix node path', default: '' }
	static matchedBlockIndex = { help: 'Index of matched block (-1 if N/A)', default: -1 }
	static rawScore = { help: 'Raw cosine similarity score', default: 0 }
	static normalizedScore = { help: 'Normalized score u in [0, 1]', default: 0 }
	static thresholdUsed = { help: 'Threshold applied for decision', default: 0 }
	static topCandidates = { help: 'Top scored candidate nodes', default: [] }
	static duplicateOfItemId = { help: 'Original itemId when deduplicated', default: '' }
	static createdAt = { help: 'ISO 8601 timestamp of decision', default: '' }

	/**
	 * @param {Partial<SemanticRoutingLogModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(
			{
				topCandidates: [],
				createdAt: new Date().toISOString(),
				...data,
			},
			options
		)
		/** @type {string} Unique article identifier */ this.itemId
		/** @type {string} Embedding provider identifier */ this.providerId
		/** @type {'accepted' | 'rejected_ban' | 'rejected_low_score' | 'deduplicated'} Final decision */
		this.decision
		/** @type {string} Matched matrix node path */ this.matchedNode
		/** @type {number} Index of matched block */ this.matchedBlockIndex
		/** @type {number} Raw cosine similarity score */ this.rawScore
		/** @type {number} Normalized score in [0, 1] */ this.normalizedScore
		/** @type {number} Threshold applied */ this.thresholdUsed
		/** @type {Array<{ node: string, score: number, weightedScore: number }>} Top candidates */
		this.topCandidates
		/** @type {string} Original itemId when deduplicated */ this.duplicateOfItemId
		/** @type {string} ISO 8601 timestamp */ this.createdAt
	}
}
