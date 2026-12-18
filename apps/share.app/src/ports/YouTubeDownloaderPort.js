import { YouTubeDownloader } from '../domain/YouTubeDownloader.js'
import { spawn, exec } from 'node:child_process'
import { promisify } from 'node:util'
import path from 'node:path'
import fs from 'node:fs'

const execAsync = promisify(exec)

/**
 * Node.js Port extending YouTubeDownloader domain ModelAsApp.
 */
export class YouTubeDownloaderPort extends YouTubeDownloader {
	/**
	 * Downloads audio from a URL with real-time progress output.
	 * @param {string} url - Video URL.
	 * @param {string} [outputDir='/tmp'] - Directory to save the audio file.
	 * @param {function} [onProgress] - Callback({ percent: number, speed: string, eta: string })
	 * @param {object} [options]
	 * @returns {Promise<{ filePath: string, title: string }>}
	 */
	static async downloadAudio(url, outputDir = '/tmp', onProgress, options = {}) {
		return YouTubeDownloaderPort._download(url, outputDir, onProgress, options, false)
	}

	/**
	 * Downloads video (with audio) from a URL as MP4 with real-time progress output.
	 * @param {string} url - Video URL.
	 * @param {string} [outputDir='/tmp'] - Directory to save the video file.
	 * @param {function} [onProgress] - Callback({ percent: number, speed: string, eta: string })
	 * @param {object} [options] - Optional { cookies, filename }
	 * @returns {Promise<{ filePath: string, title: string }>}
	 */
	static async downloadVideo(url, outputDir = '/tmp', onProgress, options = {}) {
		return YouTubeDownloaderPort._download(url, outputDir, onProgress, options, true)
	}

	/**
	 * Detects original video language via yt-dlp metadata.
	 * @param {string} normalizedUrl
	 * @param {string[]} cookieArgs
	 * @param {string[]} impersonateArgs
	 * @returns {Promise<string | null>}
	 */
	static async _detectOriginalLanguage(normalizedUrl, cookieArgs, impersonateArgs) {
		try {
			const args = [...impersonateArgs, '--no-warnings', '--print', '%(language)s', ...cookieArgs, normalizedUrl]
			const { stdout } = await execAsync(`yt-dlp ${args.map((a) => `"${a}"`).join(' ')}`)
			const lang = String(stdout || '').trim().split('\n')[0]?.trim()
			if (lang && lang !== 'NA' && lang !== 'None') return lang
		} catch {
			// Ignore metadata detection failures
		}
		return null
	}

	/**
	 * Spawns yt-dlp to download subtitles for a specific language selector.
	 * @param {string} normalizedUrl
	 * @param {string} outputDir
	 * @param {string} prefix
	 * @param {string} lang
	 * @param {string[]} cookieArgs
	 * @param {string[]} impersonateArgs
	 * @returns {Promise<{ subFile: string | undefined, stderr: string }>}
	 */
	static async _runSubtitlesDownload(normalizedUrl, outputDir, prefix, lang, cookieArgs, impersonateArgs) {
		const outputTemplate = path.join(outputDir, `${prefix}.%(ext)s`)
		const args = [
			...impersonateArgs,
			'--no-warnings',
			'--skip-download',
			'--write-subs',
			'--write-auto-subs',
			'--sleep-subtitles',
			'1',
			'--sub-langs',
			lang,
			'--sub-format',
			'vtt/srt/best',
			'-o',
			outputTemplate,
			...cookieArgs,
			normalizedUrl,
		]
		const { stderr } = await new Promise((resolve) => {
			let errBuf = ''
			const proc = spawn('yt-dlp', args, { stdio: ['ignore', 'ignore', 'pipe'] })
			proc.stderr.on('data', (chunk) => {
				errBuf += chunk.toString()
				if (errBuf.length > 2000) errBuf = errBuf.slice(-1000)
			})
			proc.on('close', (code) => resolve({ ok: code === 0, stderr: errBuf.trim() }))
			proc.on('error', (err) => resolve({ ok: false, stderr: err.message }))
		})
		const files = fs.readdirSync(outputDir)
		const subFile = files.find((f) => f.startsWith(`${prefix}.`) && (f.endsWith('.vtt') || f.endsWith('.srt')))
		return { subFile, stderr }
	}

	/**
	 * Downloads available subtitles (VTT/SRT) without downloading media.
	 * @param {string} url
	 * @param {string} [outputDir='/tmp']
	 * @param {object} [options]
	 * @returns {Promise<{ content: string, format: string, language: string, filePath: string } | null>}
	 */
	static async downloadSubtitles(url, outputDir = '/tmp', options = {}) {
		const normalizedUrl = /^https?:\/\//.test(url) ? url : `https://${url}`
		const cookieArgs = YouTubeDownloaderPort._getCookiesArgs(options)
		const impersonateArgs = cookieArgs.length > 0 ? [] : ['--impersonate', 'Chrome-133:Macos-15']
		const videoId = url.match(/(?:v=|\/|video\/)([\w-]{11,19})/)?.[1] || Date.now().toString(36)
		const prefix = `sub_${videoId}_${Date.now()}`
		fs.mkdirSync(outputDir, { recursive: true })

		const requested = options.language && options.language !== 'auto' ? options.language : null
		let lang = requested || (await YouTubeDownloaderPort._detectOriginalLanguage(normalizedUrl, cookieArgs, impersonateArgs)) || 'uk,en'
		let { subFile, stderr } = await YouTubeDownloaderPort._runSubtitlesDownload(normalizedUrl, outputDir, prefix, lang, cookieArgs, impersonateArgs)

		if (!subFile && requested) {
			const origLang = await YouTubeDownloaderPort._detectOriginalLanguage(normalizedUrl, cookieArgs, impersonateArgs)
			if (origLang && origLang !== requested) {
				lang = origLang
				;({ subFile, stderr } = await YouTubeDownloaderPort._runSubtitlesDownload(normalizedUrl, outputDir, prefix, lang, cookieArgs, impersonateArgs))
			}
		}

		if (!subFile) {
			if (stderr) options.onWarning?.(stderr)
			return null
		}
		const filePath = path.join(outputDir, subFile)
		const content = fs.readFileSync(filePath, 'utf-8')
		const parts = subFile.split('.')
		const format = parts.pop() || 'vtt'
		const detectedLang = parts.length > 1 ? parts.pop() : lang.split(',')[0]
		return { content, format, language: detectedLang || 'auto', filePath }
	}

	/**
	 * Shared yt-dlp runner for audio or video downloads.
	 * @param {string} url
	 * @param {string} outputDir
	 * @param {function} [onProgress]
	 * @param {object} [options]
	 * @param {boolean} isVideo
	 * @returns {Promise<{ filePath: string, title: string }>}
	 */
	static async _download(url, outputDir = '/tmp', onProgress, options = {}, isVideo = false) {
		const normalizedUrl = /^https?:\/\//.test(url) ? url : `https://${url}`
		const cookieArgs = YouTubeDownloaderPort._getCookiesArgs(options)
		const rawTitle = await YouTubeDownloaderPort._fetchTitle(normalizedUrl, cookieArgs)
		const videoId = (url.match(/(?:v=|\/|video\/)([\w-]{11,19})/)?.[1] || Date.now().toString(36))
		const safeName = (rawTitle.replace(/[^\p{L}\p{N}_\s-]/gu, '').replace(/\s+/g, '_') || 'media').slice(0, 50)
		const filePrefix = options.filename || `${videoId}_${safeName}`
		const outputPathTemplate = path.join(outputDir, `${filePrefix}.%(ext)s`)
		const modeArgs = isVideo
			? ['--merge-output-format', 'mp4']
			: ['-x', '--audio-quality', '0']
		const impersonateArgs = cookieArgs.length > 0 ? [] : ['--impersonate', 'Chrome-133:Macos-15']
		const args = [...impersonateArgs, '--no-warnings', ...modeArgs, '-o', outputPathTemplate, ...cookieArgs, normalizedUrl]
		return YouTubeDownloaderPort._spawnDownload(args, outputDir, filePrefix, rawTitle, onProgress)
	}

	/**
	 * @param {string} normalizedUrl
	 * @param {string[]} cookieArgs
	 * @returns {Promise<string>}
	 */
	static async _fetchTitle(normalizedUrl, cookieArgs) {
		try {
			const impersonateArgs = cookieArgs.length > 0 ? [] : ['--impersonate', 'Chrome-133:Macos-15']
			const argsTitle = [...impersonateArgs, '--no-warnings', '--get-title', ...cookieArgs, `"${normalizedUrl}"`]
			const { stdout } = await execAsync(`yt-dlp ${argsTitle.join(' ')}`)
			if (stdout && stdout.trim()) return stdout.trim()
		} catch {
			// Title fetch can fail on social platforms due to warnings or anti-bot checks
		}
		return 'media'
	}

	/**
	 * @param {string[]} args
	 * @param {string} outputDir
	 * @param {string} filePrefix
	 * @param {string} rawTitle
	 * @param {function} [onProgress]
	 * @returns {Promise<{ filePath: string, title: string }>}
	 */
	static _spawnDownload(args, outputDir, filePrefix, rawTitle, onProgress) {
		return new Promise((resolve, reject) => {
			const proc = spawn('yt-dlp', args, { stdio: ['ignore', 'pipe', 'pipe'] })
			let stderrBuf = ''
			let fullOutputBuf = ''
			const handleData = (chunk) => {
				const text = chunk.toString()
				fullOutputBuf += text
				if (fullOutputBuf.length > 2000) fullOutputBuf = fullOutputBuf.slice(-1000)
				stderrBuf += text
				const lines = stderrBuf.split(/\r?\n|\r/)
				stderrBuf = lines.pop() || ''
				if (!onProgress) return
				for (const line of lines) {
					const parsed = YouTubeDownloaderPort._parseProgress(line)
					if (parsed) onProgress(parsed)
				}
			}
			proc.stdout.on('data', handleData)
			proc.stderr.on('data', handleData)
			proc.on('close', (code) => {
				if (code !== 0) return reject(new Error(`yt-dlp exited with code ${code}\n${fullOutputBuf.trim()}`))
				const files = fs.readdirSync(outputDir)
				const downloaded = files.find(f => f.startsWith(`${filePrefix}.`) && !f.endsWith('.part') && !f.endsWith('.ytdl'))
				if (!downloaded) return reject(new Error(`Could not find downloaded file starting with ${filePrefix} in ${outputDir}\n${fullOutputBuf.trim()}`))
				resolve({ filePath: path.join(outputDir, downloaded), title: rawTitle })
			})
			proc.on('error', reject)
		})
	}

	/**
	 * Resolves cookie flags for yt-dlp.
	 * Supports browser names ('chrome', 'safari'), local file paths ('./cookies.txt'), or Netscape string content.
	 * @param {object} [options]
	 * @returns {string[]}
	 */
	static _getCookiesArgs(options = {}) {
		let cookies = options.cookies || process.env.COOKIES_FILE || process.env.COOKIES
		if (!cookies) return []
		if (cookies === true || cookies === 'true') {
			cookies = process.env.COOKIES_FILE || process.env.COOKIES || 'chrome'
		}

		if (typeof cookies === 'string' && fs.existsSync(cookies)) {
			return ['--cookies', path.resolve(cookies)]
		}

		if (typeof cookies === 'string' && cookies.includes('\t') && cookies.includes('TRUE')) {
			const tempCookiesPath = path.join(process.cwd(), 'tmp', 'temp_cookies.txt')
			fs.mkdirSync(path.dirname(tempCookiesPath), { recursive: true })
			fs.writeFileSync(tempCookiesPath, cookies)
			return ['--cookies', tempCookiesPath]
		}

		return ['--cookies-from-browser', cookies]
	}
}
