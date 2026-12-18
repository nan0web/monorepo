import { progress } from '@nan0web/ui'
import { ImageOcrPort } from '../../ports/ImageOcrPort.js'

/**
 * @typedef {import('@nan0web/ui').Intent} Intent
 * @typedef {import('@nan0web/db').DB} DB
 * @typedef {'tiny' | 'fast' | 'turbo' | 'high'} QualityLevel
 *
 * @typedef {Object} OcrServiceOptions
 * @property {string} url - Path to image file.
 * @property {string} [language='auto'] - Language code or 'auto'.
 * @property {QualityLevel} [quality='turbo'] - Quality level.
 * @property {string} [provider] - OCR provider name.
 * @property {string} [apiKey] - Optional API key.
 * @property {DB} db - Injected DB instance.
 * @property {typeof ImageOcrPort} [ocrPort] - Injected OCR port.
 * @property {object} [strategy] - Optional AiStrategy from @nan0web/cnai.
 */

/**
 * Domain service for Image OCR using injected ImageOcrPort and DB.
 */
export class ImageOcrService {
	/**
	 * Recognizes text from an image and yields OLMUI progress Intents.
	 * @param {OcrServiceOptions} options
	 * @returns {AsyncGenerator<Intent, { data: { text: string, markdown?: string, language: string, segments?: Array<object> } }, any>}
	 */
	static async *transcribe(options) {
		const {
			url,
			language = 'auto',
			quality = 'turbo',
			provider,
			apiKey,
			ocrPort = ImageOcrPort,
			strategy,
		} = options

		yield progress(`🔍 Running OCR on ${url}...`, 0, { id: 'ocr', total: 100 })

		const data = await ocrPort.recognize(url, {
			language,
			quality,
			provider,
			apiKey,
			strategy,
		})

		yield progress('✅ OCR completed', 100, { id: 'ocr', total: 100 })
		return { data }
	}
}
