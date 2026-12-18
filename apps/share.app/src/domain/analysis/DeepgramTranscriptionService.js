import { progress } from '@nan0web/ui'

/**
 * @typedef {import('@nan0web/ui').Intent} Intent
 * @typedef {import('@nan0web/db').DB} DB
 * @typedef {'tiny' | 'fast' | 'turbo' | 'high'} QualityLevel
 *
 * @typedef {Object} DeepgramServiceOptions
 * @property {string} url - Path to audio file in DB.
 * @property {string} [language='auto'] - Language code or 'auto'.
 * @property {QualityLevel | string} [quality='turbo'] - Quality scale (tiny|fast|turbo|high).
 * @property {string} [apiKey] - Deepgram API key.
 * @property {boolean} [diarize=false] - Enable speaker diarization.
 * @property {number} [durationSec=0] - Audio duration in seconds.
 * @property {string} [transcriptPath] - Target path in DB to save transcript JSON.
 * @property {DB} db - Injected DB instance.
 * @property {typeof globalThis.fetch} [fetch] - Injected fetch implementation.
 * @property {object} [strategy] - Optional AiStrategy from @nan0web/cnai.
 */

const QUALITY_MODEL_MAP = {
	tiny: 'base',
	base: 'base',
	fast: 'nova-2',
	small: 'nova-2',
	turbo: 'nova-3',
	medium: 'nova-3',
	large: 'nova-3',
	high: 'nova-3',
}

/**
 * Maps Deepgram API JSON response into normalized ExtractedData.
 * @param {object} json
 * @param {string} fallbackLanguage
 * @returns {{ text: string, language: string, segments: Array<{ start: number, end: number, text: string, speaker?: string | number, language?: string }> }}
 */
function normalizeDeepgramResponse(json, fallbackLanguage) {
	const channel = json?.results?.channels?.[0]
	const alt = channel?.alternatives?.[0] || {}
	const language = channel?.detected_language || fallbackLanguage || 'auto'
	const text = String(alt.transcript || '').trim()
	const paragraphs = alt?.paragraphs?.paragraphs || []
	const utterances = json?.results?.utterances || []

	let segments = []
	if (paragraphs.length > 0) {
		segments = paragraphs.map((p) => ({
			start: Number(p.start ?? 0),
			end: Number(p.end ?? 0),
			text: (p.sentences || []).map((s) => s.text).join(' ').trim(),
			...(p.speaker !== undefined ? { speaker: p.speaker } : {}),
			...(p.language ? { language: p.language } : {}),
		}))
	} else if (utterances.length > 0) {
		segments = utterances.map((u) => ({
			start: Number(u.start ?? 0),
			end: Number(u.end ?? 0),
			text: String(u.transcript || '').trim(),
			...(u.speaker !== undefined ? { speaker: u.speaker } : {}),
			...(u.language ? { language: u.language } : {}),
		}))
	}

	return { text, language, segments }
}

/**
 * Domain service for Deepgram speech-to-text transcription.
 */
export class DeepgramTranscriptionService {
	/**
	 * Maps QualityLevel to Deepgram model name.
	 * @param {string} [quality='turbo']
	 * @returns {string}
	 */
	static resolveModel(quality = 'turbo') {
		return QUALITY_MODEL_MAP[String(quality).toLowerCase()] || 'nova-3'
	}

	/**
	 * Transcribes an audio file via Deepgram API and emits OLMUI progress Intents.
	 * @param {DeepgramServiceOptions} options
	 * @returns {AsyncGenerator<Intent, { data: object, transcriptPath?: string }, any>}
	 */
	static async *transcribe(options) {
		const {
			url,
			language = 'auto',
			quality = 'turbo',
			diarize = false,
			transcriptPath,
			db,
			fetch: fetchFn = globalThis.fetch,
			strategy,
		} = options

		const apiKey = options.apiKey || strategy?.apiKey || process.env.DEEPGRAM_API_KEY
		if (!apiKey) {
			throw new Error('Deepgram API key is missing. Pass --api-key or set DEEPGRAM_API_KEY.')
		}

		const model = DeepgramTranscriptionService.resolveModel(quality)
		const params = new URLSearchParams({ model, smart_format: 'true', paragraphs: 'true' })
		if (diarize) params.set('diarize', 'true')
		if (!language || language === 'auto') {
			params.set('detect_language', 'true')
		} else {
			params.set('language', language)
		}

		yield progress(`🧠 Transcribing via Deepgram (${model})...`, 10, { id: 'deepgram', total: 100 })

		const doc = db && typeof db.loadDocument === 'function' ? await db.loadDocument(url) : null
		const rawBody = doc && typeof doc === 'object' ? doc.content ?? doc.value ?? doc : doc
		const body = typeof rawBody === 'string' || rawBody instanceof Uint8Array ? rawBody : JSON.stringify(rawBody || '')

		const res = await fetchFn(`https://api.deepgram.com/v1/listen?${params.toString()}`, {
			method: 'POST',
			headers: { Authorization: `Token ${apiKey}`, 'Content-Type': 'application/octet-stream' },
			body,
		})
		if (!res?.ok) {
			throw new Error(`Deepgram API error: ${res?.status || 'unknown'}`)
		}

		const json = await res.json()
		const data = normalizeDeepgramResponse(json, language)

		if (transcriptPath && db && typeof db.saveDocument === 'function') {
			await db.saveDocument(transcriptPath, JSON.stringify(data, null, 2))
		}

		yield progress('✅ Deepgram transcription completed', 100, { id: 'deepgram', total: 100 })
		return { data, transcriptPath }
	}
}
