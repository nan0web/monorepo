/**
 * @typedef {'tiny' | 'fast' | 'turbo' | 'high'} QualityLevel
 * @typedef {Object} OcrPortOptions
 * @property {string} [language='auto'] - Language code or 'auto'.
 * @property {QualityLevel} [quality='turbo'] - Quality scale: tiny | fast | turbo | high.
 * @property {string} [provider] - Specific OCR engine ('vision' | 'tesseract' | cloud).
 * @property {string} [apiKey] - Optional API key for cloud VLM providers.
 * @property {object} [strategy] - Optional AiStrategy from @nan0web/cnai.
 */
/**
 * Node.js Port for Image OCR (OS homedir resolution, Tesseract, macOS Vision).
 */
export class ImageOcrPort {
    /**
     * Returns the current user's home directory without exposing node:os to domain layer.
     * @returns {string}
     */
    static getHomeDir(): string;
    /**
     * Recognizes text from an image file using local OCR CLI tools (tesseract / vision).
     * @param {string} filePath - Path to image file.
     * @param {OcrPortOptions} [options={}] - OCR options.
     * @returns {Promise<{ text: string, markdown?: string, language: string, segments?: Array<object> }>}
     */
    static recognize(filePath: string, options?: OcrPortOptions): Promise<{
        text: string;
        markdown?: string;
        language: string;
        segments?: Array<object>;
    }>;
    /**
     * Resolves and caches the compiled macOS Vision OCR binary.
     * @param {object} [deps]
     * @param {string} [deps.cacheDir]
     * @param {Function} [deps.execFile]
     * @returns {Promise<string>} Path to compiled binary.
     */
    static _ensureMacVisionBinary(deps?: {
        cacheDir?: string;
        execFile?: Function;
    }): Promise<string>;
    /**
     * Runs macOS Vision framework via cached compiled Swift binary (fallback to swift -e).
     * @param {string} filePath
     * @param {string} language
     * @param {object} [deps]
     * @returns {Promise<{ text: string, markdown: string, language: string }>}
     */
    static _runMacVision(filePath: string, language: string, deps?: object): Promise<{
        text: string;
        markdown: string;
        language: string;
    }>;
    /**
     * Runs tesseract CLI on the image file.
     * @param {string} filePath
     * @param {string} language
     * @returns {Promise<{ text: string, markdown: string, language: string }>}
     */
    static _runTesseract(filePath: string, language: string): Promise<{
        text: string;
        markdown: string;
        language: string;
    }>;
}
export type QualityLevel = "tiny" | "fast" | "turbo" | "high";
export type OcrPortOptions = {
    /**
     * - Language code or 'auto'.
     */
    language?: string;
    /**
     * - Quality scale: tiny | fast | turbo | high.
     */
    quality?: QualityLevel;
    /**
     * - Specific OCR engine ('vision' | 'tesseract' | cloud).
     */
    provider?: string;
    /**
     * - Optional API key for cloud VLM providers.
     */
    apiKey?: string;
    /**
     * - Optional AiStrategy from
     */
    strategy?: object;
};
