import { show } from '@nan0web/ui'

/**
 * @typedef {import('./TransformPipeline.js').Artifact} Artifact
 * @typedef {import('./TransformPipeline.js').ArtifactKind} ArtifactKind
 * @typedef {import('./TransformPipeline.js').PipelineContext} PipelineContext
 * @typedef {import('@nan0web/ui').Intent} Intent
 */

/**
 * Extracts sanitized base filename without dots for safe temp audio naming.
 * @param {string} filePath
 * @returns {string}
 */
function sanitizeBaseName(filePath) {
	const raw = String(filePath || 'media').split('/').filter(Boolean).pop() || 'media'
	const dotIdx = raw.lastIndexOf('.')
	const base = dotIdx > 0 ? raw.slice(0, dotIdx) : raw
	return base.replace(/\./g, '_') || 'media'
}

/**
 * Parses VTT/SRT/SBV timestamp string to seconds.
 * @param {string} ts
 * @returns {number}
 */
function parseTimestamp(ts) {
	const parts = String(ts || '').trim().replace(',', '.').split(':')
	if (parts.length === 3) {
		return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2])
	}
	if (parts.length === 2) {
		return Number(parts[0]) * 60 + Number(parts[1])
	}
	return 0
}

/**
 * Parses VTT/SRT subtitle text into ExtractedData.
 * @param {string} content
 * @param {string} [language='auto']
 * @returns {{ text: string, language: string, segments: Array<{ start: number, end: number, text: string }> }}
 */
function parseSubtitlesContent(content, language = 'auto') {
	const lines = String(content || '').replace(/\r\n/g, '\n').split('\n')
	const segments = []
	let i = 0
	while (i < lines.length) {
		const line = lines[i].trim()
		if (line.includes('-->')) {
			const [startRaw, endRaw] = line.split('-->').map((s) => s.trim().split(' ')[0])
			const start = parseTimestamp(startRaw)
			const end = parseTimestamp(endRaw)
			i++
			const textLines = []
			while (i < lines.length && lines[i].trim() !== '') {
				textLines.push(lines[i].trim().replace(/<[^>]+>/g, ''))
				i++
			}
			const segText = textLines.join(' ').trim()
			if (segText) segments.push({ start, end, text: segText })
		}
		i++
	}
	const text = segments.map((s) => s.text).join(' ').trim()
	return { text, language, segments }
}

/**
 * Base contract for all media/content transformers in TransformPipeline.
 */
export class BaseTransformer {
	/** @type {ArtifactKind} */
	from = 'unknown'
	/** @type {ArtifactKind} */
	to = 'unknown'
	/** @type {number} */
	cost = 1

	/**
	 * @param {Record<string, any>} [options={}]
	 */
	constructor(options = {}) {
		Object.assign(this, options)
	}

	/**
	 * Estimates resource cost for running this transformer.
	 * @param {Artifact} _artifact
	 * @param {PipelineContext} [_context]
	 * @returns {number}
	 */
	estimateCost(_artifact, _context) {
		return this.cost
	}

	/**
	 * @param {Artifact} _artifact
	 * @param {PipelineContext} [_context]
	 * @returns {AsyncGenerator<Intent, Artifact | null, any>}
	 */
	async *run(_artifact, _context) {
		return null
	}
}

/**
 * Downloads subtitles for a remote URL.
 */
export class UrlToSubtitlesTransformer extends BaseTransformer {
	from = /** @type {ArtifactKind} */ ('url')
	to = /** @type {ArtifactKind} */ ('subtitles')
	cost = 10

	/**
	 * @param {Artifact} artifact
	 * @param {PipelineContext} [context]
	 * @returns {AsyncGenerator<Intent, Artifact | null, any>}
	 */
	async *run(artifact, context) {
		if (!this.downloader?.downloadSubtitles) return null
		const t = context?.t || ((s) => s)
		yield show(t('🔍 Checking available subtitles...'), 'info')
		const res = await this.downloader.downloadSubtitles(artifact.value, this.tempDir || './tmp', {
			language: this.language,
			cookies: this.cookies,
		})
		if (!res) return null
		return { kind: 'subtitles', value: res }
	}
}

/**
 * Parses downloaded subtitles into a normalized transcript Artifact and cleans up temp file via DB.
 */
export class SubtitlesToTranscriptTransformer extends BaseTransformer {
	from = /** @type {ArtifactKind} */ ('subtitles')
	to = /** @type {ArtifactKind} */ ('transcript')
	cost = 1

	/**
	 * @param {Artifact} artifact
	 * @param {PipelineContext} [context]
	 * @returns {AsyncGenerator<Intent, Artifact | null, any>}
	 */
	async *run(artifact, context) {
		const payload = artifact?.value
		if (!payload) return null
		const content = typeof payload === 'string' ? payload : payload.content || ''
		const language = (typeof payload === 'object' && payload.language) || 'auto'
		const data = parseSubtitlesContent(content, language)
		const filePath = typeof payload === 'object' ? payload.filePath : null
		const db = this.db || context?.db
		if (filePath && db && typeof db.dropDocument === 'function') {
			await db.dropDocument(filePath).catch(() => {})
		} else if (filePath && typeof this.cleanup === 'function') {
			await this.cleanup(filePath, db).catch(() => {})
		}
		return { kind: 'transcript', value: data }
	}
}

/**
 * Downloads audio stream from a URL.
 */
export class UrlToAudioTransformer extends BaseTransformer {
	from = /** @type {ArtifactKind} */ ('url')
	to = /** @type {ArtifactKind} */ ('audio')
	cost = 30

	/**
	 * @param {Artifact} artifact
	 * @returns {AsyncGenerator<Intent, Artifact | null, any>}
	 */
	async *run(artifact) {
		if (!this.downloader?.downloadAudio) return null
		const res = await this.downloader.downloadAudio(artifact.value, this.tempDir || './tmp', undefined, {
			cookies: this.cookies,
		})
		const audioPath = typeof res === 'string' ? res : res?.filePath
		if (!audioPath) return null
		return { kind: 'audio', value: audioPath }
	}
}

/**
 * Downloads video stream from a URL.
 */
export class UrlToVideoTransformer extends BaseTransformer {
	from = /** @type {ArtifactKind} */ ('url')
	to = /** @type {ArtifactKind} */ ('video')
	cost = 50

	/**
	 * @param {Artifact} artifact
	 * @returns {AsyncGenerator<Intent, Artifact | null, any>}
	 */
	async *run(artifact) {
		if (!this.downloader?.downloadVideo) return null
		const res = await this.downloader.downloadVideo(artifact.value, this.tempDir || './tmp', undefined, {
			cookies: this.cookies,
		})
		const videoPath = typeof res === 'string' ? res : res?.filePath
		if (!videoPath) return null
		return { kind: 'video', value: videoPath }
	}
}

/**
 * Extracts audio track from a video artifact via injected splitter.
 */
export class VideoToAudioTransformer extends BaseTransformer {
	from = /** @type {ArtifactKind} */ ('video')
	to = /** @type {ArtifactKind} */ ('audio')
	cost = 15

	/**
	 * @param {Artifact} artifact
	 * @returns {AsyncGenerator<Intent, Artifact | null, any>}
	 */
	async *run(artifact) {
		if (!this.splitter?.extractAudio) return null
		const dir = String(this.tempDir || './tmp').replace(/\/+$/, '')
		const safeName = sanitizeBaseName(artifact.value)
		const targetPath = `${dir}/${safeName}_${Date.now()}.mp3`
		const outPath = await this.splitter.extractAudio(artifact.value, targetPath)
		if (!outPath) return null
		return { kind: 'audio', value: outPath }
	}
}

/**
 * Converts audio artifact into transcript via injected AsyncGenerator STT function.
 */
export class SpeechToTextTransformer extends BaseTransformer {
	from = /** @type {ArtifactKind} */ ('audio')
	to = /** @type {ArtifactKind} */ ('transcript')
	cost = 40

	/**
	 * @param {Artifact} artifact
	 * @param {PipelineContext} [context]
	 * @returns {AsyncGenerator<Intent, Artifact | null, any>}
	 */
	async *run(artifact, context) {
		let targetArtifact = artifact
		let convertedPath = null
		if (this.convertFormat && this.splitter?.convertAudio) {
			const dir = String(this.tempDir || './tmp').replace(/\/+$/, '')
			const outPath = `${dir}/${sanitizeBaseName(artifact.value)}.${this.convertFormat}`
			convertedPath = await this.splitter.convertAudio(artifact.value, outPath)
			targetArtifact = { kind: 'audio', value: convertedPath }
		}
		if (typeof this.runFn !== 'function') return null
		const result = yield* this.runFn(targetArtifact)
		if (convertedPath && typeof this.cleanup === 'function') {
			await this.cleanup(convertedPath, this.db || context?.db).catch(() => {})
		}
		return result || null
	}
}

/**
 * Translates a transcript Artifact to the target language using configured translator or AiStrategy.
 */
export class TranscriptTranslateTransformer extends BaseTransformer {
	from = /** @type {ArtifactKind} */ ('transcript')
	to = /** @type {ArtifactKind} */ ('transcript')
	cost = 20

	/**
	 * @param {Artifact} artifact
	 * @param {PipelineContext} [context]
	 * @returns {AsyncGenerator<Intent, Artifact | null, any>}
	 */
	async *run(artifact, context) {
		if (!artifact?.value || !this.targetLanguage) return artifact
		if (typeof this.translator === 'function') {
			const translated = await this.translator(artifact.value, this.targetLanguage, context)
			return { kind: 'transcript', value: translated }
		}
		const strategy = this.strategy || context?.strategy
		if (!strategy) {
			yield show(`Translation to '${this.targetLanguage}' skipped: no translator/AiStrategy configured.`, 'warning')
			return artifact
		}
		return artifact
	}
}
