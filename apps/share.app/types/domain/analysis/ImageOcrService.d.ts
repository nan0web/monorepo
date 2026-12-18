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
    static transcribe(options: OcrServiceOptions): AsyncGenerator<Intent, {
        data: {
            text: string;
            markdown?: string;
            language: string;
            segments?: Array<object>;
        };
    }, any>;
}
export type Intent = import("@nan0web/ui").Intent;
export type DB = import("@nan0web/db").DB;
export type QualityLevel = "tiny" | "fast" | "turbo" | "high";
export type OcrServiceOptions = {
    /**
     * - Path to image file.
     */
    url: string;
    /**
     * - Language code or 'auto'.
     */
    language?: string;
    /**
     * - Quality level.
     */
    quality?: QualityLevel;
    /**
     * - OCR provider name.
     */
    provider?: string;
    /**
     * - Optional API key.
     */
    apiKey?: string;
    /**
     * - Injected DB instance.
     */
    db: DB;
    /**
     * - Injected OCR port.
     */
    ocrPort?: typeof ImageOcrPort;
    /**
     * - Optional AiStrategy from
     */
    strategy?: object;
};
import { ImageOcrPort } from '../../ports/ImageOcrPort.js';
