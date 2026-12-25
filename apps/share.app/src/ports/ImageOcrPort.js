import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const MAC_VISION_SWIFT = [
	'import Vision',
	'import AppKit',
	'let url = URL(fileURLWithPath: CommandLine.arguments[1])',
	'guard let img = NSImage(contentsOf: url),',
	'  let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { exit(1) }',
	'let req = VNRecognizeTextRequest()',
	'req.recognitionLevel = .accurate',
	'try VNImageRequestHandler(cgImage: cg).perform([req])',
	'let lines = (req.results ?? []).compactMap { $0.topCandidates(1).first?.string }',
	'print(lines.joined(separator: "\\n"))',
].join('\n')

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
	static getHomeDir() {
		return os.homedir()
	}

	/**
	 * Recognizes text from an image file using local OCR CLI tools (tesseract / vision).
	 * @param {string} filePath - Path to image file.
	 * @param {OcrPortOptions} [options={}] - OCR options.
	 * @returns {Promise<{ text: string, markdown?: string, language: string, segments?: Array<object> }>}
	 */
	static async recognize(filePath, options = {}) {
		const language = options.language && options.language !== 'auto' ? options.language : 'eng'
		const provider = String(options.provider || (process.platform === 'darwin' ? 'vision' : 'tesseract')).toLowerCase()

		if (provider === 'vision' && process.platform === 'darwin') {
			try {
				return await ImageOcrPort._runMacVision(filePath, options.language || 'auto')
			} catch {
				// Fallback to tesseract if Swift/Vision fails
			}
		}

		return await ImageOcrPort._runTesseract(filePath, language)
	}

	/**
	 * Resolves and caches the compiled macOS Vision OCR binary.
	 * @param {object} [deps]
	 * @param {string} [deps.cacheDir]
	 * @param {Function} [deps.execFile]
	 * @returns {Promise<string>} Path to compiled binary.
	 */
	static async _ensureMacVisionBinary(deps = {}) {
		const cacheDir = deps.cacheDir || path.join(os.homedir(), '.cache', 'nan0web', 'bin')
		const execFn = deps.execFile || execFileAsync
		const hash = crypto.createHash('sha256').update(MAC_VISION_SWIFT).digest('hex').slice(0, 12)
		const binPath = path.join(cacheDir, `vision-ocr-${hash}`)

		if (fs.existsSync(binPath)) return binPath

		fs.mkdirSync(cacheDir, { recursive: true })
		const id = `${process.pid}-${Date.now()}`
		const srcPath = path.join(cacheDir, `vision-ocr-${hash}-${id}.swift`)
		const tmpBinPath = path.join(cacheDir, `vision-ocr-${hash}-${id}.tmp`)

		try {
			fs.writeFileSync(srcPath, MAC_VISION_SWIFT, 'utf-8')
			await execFn('swiftc', ['-O', srcPath, '-o', tmpBinPath])
			fs.renameSync(tmpBinPath, binPath)
			return binPath
		} finally {
			fs.rmSync(srcPath, { force: true })
			fs.rmSync(tmpBinPath, { force: true })
		}
	}

	/**
	 * Runs macOS Vision framework via cached compiled Swift binary (fallback to swift -e).
	 * @param {string} filePath
	 * @param {string} language
	 * @param {object} [deps]
	 * @returns {Promise<{ text: string, markdown: string, language: string }>}
	 */
	static async _runMacVision(filePath, language, deps = {}) {
		const execFn = deps.execFile || execFileAsync
		let stdout = ''
		try {
			const binPath = await ImageOcrPort._ensureMacVisionBinary(deps)
			;({ stdout } = await execFn(binPath, [filePath]))
		} catch {
			;({ stdout } = await execFn('swift', ['-e', MAC_VISION_SWIFT, filePath]))
		}
		const text = String(stdout || '').trim()
		return { text, markdown: text, language }
	}

	/**
	 * Runs tesseract CLI on the image file.
	 * @param {string} filePath
	 * @param {string} language
	 * @returns {Promise<{ text: string, markdown: string, language: string }>}
	 */
	static async _runTesseract(filePath, language) {
		const { stdout } = await execFileAsync('tesseract', [filePath, 'stdout', '-l', language])
		const text = String(stdout || '').trim()
		return { text, markdown: text, language }
	}
}
