/**
 * @typedef {'url' | 'video' | 'audio' | 'subtitles' | 'transcript' | 'image' | 'pdf' | 'docx' | 'doc' | 'xlsx' | 'pptx' | 'svg' | 'document' | 'unknown'} ArtifactKind
 * @typedef {import('@nan0web/ui').Intent} Intent
 * @typedef {import('@nan0web/db').DB} DB
 *
 * @typedef {Object} Artifact
 * @property {ArtifactKind} kind - Artifact type.
 * @property {*} value - Artifact payload or path/URL.
 * @property {Record<string, string | number | boolean>} [meta] - Optional metadata.
 *
 * @typedef {Object} PipelineContext
 * @property {DB} db - Injected DB instance.
 * @property {(key: string, params?: Record<string, string | number>) => string} t - Localization helper.
 * @property {object} [strategy] - Optional AiStrategy from @nan0web/cnai.
 *
 * @typedef {Object} TransformerRoute
 * @property {Array<object>} steps - Ordered list of transformers.
 * @property {number} totalCost - Sum of estimated costs for this route.
 *
 * @typedef {Object} TransformPipelineOptions
 * @property {string | Artifact} input - Initial input string or Artifact.
 * @property {ArtifactKind} targetType - Desired target artifact kind.
 * @property {Array<object>} transformers - Available transformers.
 * @property {PipelineContext} [context] - Pipeline execution context.
 */

const EXT_KIND_MAP = {
	'.mp4': 'video', '.mov': 'video', '.mkv': 'video', '.webm': 'video', '.avi': 'video',
	'.mp3': 'audio', '.m4a': 'audio', '.wav': 'audio', '.aac': 'audio', '.ogg': 'audio', '.flac': 'audio',
	'.vtt': 'subtitles', '.srt': 'subtitles', '.sbv': 'subtitles',
	'.json': 'transcript',
	'.jpg': 'image', '.jpeg': 'image', '.png': 'image', '.webp': 'image', '.heic': 'image', '.tiff': 'image', '.bmp': 'image',
	'.svg': 'svg',
	'.pdf': 'pdf',
	'.docx': 'docx',
	'.doc': 'doc',
	'.xlsx': 'xlsx', '.xls': 'xlsx',
	'.pptx': 'pptx', '.ppt': 'pptx',
	'.txt': 'document', '.md': 'document', '.markdown': 'document', '.html': 'document',
	'.epub': 'document', '.odt': 'document', '.rtf': 'document', '.csv': 'document',
}

/**
 * Polymorphic cost-based graph transformation pipeline (Artifact -> Artifact).
 */
export class TransformPipeline {
	/**
	 * Detects artifact kind from URL or file extension.
	 * @param {string} input
	 * @returns {ArtifactKind}
	 */
	static detectArtifactKind(input) {
		const raw = String(input || '').trim()
		if (/^https?:\/\//i.test(raw)) return 'url'
		const clean = raw.split('?')[0].split('#')[0].toLowerCase()
		const dotIdx = clean.lastIndexOf('.')
		if (dotIdx === -1) return 'unknown'
		const ext = clean.slice(dotIdx)
		return EXT_KIND_MAP[ext] || 'unknown'
	}

	/**
	 * @param {TransformPipelineOptions} options
	 */
	constructor(options) {
		this.input =
			typeof options.input === 'string'
				? { kind: TransformPipeline.detectArtifactKind(options.input), value: options.input }
				: options.input
		this.targetType = options.targetType
		this.transformers = Array.isArray(options.transformers) ? options.transformers : []
		this.context = options.context || /** @type {PipelineContext} */ ({})
	}

	/**
	 * Estimates cost of a single transformer step.
	 * @param {object} step
	 * @returns {number}
	 */
	_stepCost(step) {
		if (typeof step.estimateCost === 'function') {
			return Number(step.estimateCost(this.input, this.context))
		}
		return Number(step.cost ?? 1)
	}

	/**
	 * Builds all acyclic transformation routes from fromKind to toKind, sorted by ascending totalCost.
	 * @param {ArtifactKind} fromKind
	 * @param {ArtifactKind} toKind
	 * @returns {TransformerRoute[]}
	 */
	planRoutes(fromKind, toKind) {
		/** @type {TransformerRoute[]} */
		const routes = []
		const dfs = (currentKind, visitedKinds, steps, accCost) => {
			if (currentKind === toKind && steps.length > 0) {
				routes.push({ steps: [...steps], totalCost: accCost })
				return
			}
			for (const tr of this.transformers) {
				if (tr.from !== currentKind || visitedKinds.has(tr.to)) continue
				const cost = this._stepCost(tr)
				if (!Number.isFinite(cost)) continue
				const nextVisited = new Set(visitedKinds)
				nextVisited.add(tr.to)
				dfs(tr.to, nextVisited, [...steps, tr], accCost + cost)
			}
		}
		dfs(fromKind, new Set([fromKind]), [], 0)
		return routes.sort((a, b) => a.totalCost - b.totalCost)
	}

	/**
	 * Executes planned routes in ascending cost order until one succeeds.
	 * @returns {AsyncGenerator<Intent, Artifact | null, any>}
	 */
	async *run() {
		if (!this.input) return null
		if (this.input.kind === this.targetType) return this.input

		const routes = this.planRoutes(this.input.kind, this.targetType)
		for (const route of routes) {
			let current = this.input
			let failed = false
			for (const step of route.steps) {
				current = yield* step.run(current, this.context)
				if (!current) {
					failed = true
					break
				}
			}
			if (!failed && current) return current
		}
		return null
	}
}
