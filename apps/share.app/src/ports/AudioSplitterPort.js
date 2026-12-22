import { AudioSplitter } from '../domain/AudioSplitter.js'
import { spawn } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs'

const DEFAULT_SEGMENT_DURATION = 300 // 5 min
const DEFAULT_OVERLAP = 2 // seconds of overlap on each side of a segment boundary

const CODEC_EXT_MAP = {
	mp3: ['.mp3'],
	mp2: ['.mp2', '.m2a'],
	aac: ['.aac', '.m4a', '.mp4'],
	alac: ['.m4a', '.mp4'],
	flac: ['.flac'],
	opus: ['.opus', '.ogg', '.webm', '.mka'],
	vorbis: ['.ogg', '.webm', '.mka'],
	pcm_s16le: ['.wav'],
	pcm_s24le: ['.wav'],
	pcm_f32le: ['.wav'],
}

/**
 * Node.js Port extending AudioSplitter domain ModelAsApp.
 */
export class AudioSplitterPort extends AudioSplitter {
	/**
	 * Splits an audio file into fixed-duration segments with overlap using ffmpeg.
	 * @param {string} inputPath
	 * @param {Object} [options]
	 * @returns {Promise<string[]>}
	 */
	static async split(inputPath, options = {}) {
		const { segmentDuration = DEFAULT_SEGMENT_DURATION, overlap = DEFAULT_OVERLAP, outputDir = path.dirname(inputPath), onProgress } = options

		if (!fs.existsSync(inputPath)) {
			throw new Error(`Input file not found: ${inputPath}`)
		}

		const baseName = path.basename(inputPath, path.extname(inputPath)).replace(/\./g, '_')
		const { duration: totalDuration, codecName } = await this.probeAudioInfo(inputPath)
		const ext = this._resolveSegmentExt(inputPath, codecName)

		if (totalDuration !== null && totalDuration <= segmentDuration) {
			const outPath = path.join(outputDir, `${baseName}_part_000${ext}`)
			await this._extractSegment(inputPath, 0, totalDuration, outPath)
			return [outPath]
		}

		if (totalDuration === null) {
			return await this._splitFallback(inputPath, { segmentDuration, outputDir, onProgress, ext })
		}

		const step = segmentDuration
		const segments = []
		let i = 0
		while (true) {
			const nominalStart = i * step
			if (nominalStart >= totalDuration) break
			const start = Math.max(0, nominalStart - (i > 0 ? overlap : 0))
			const end = Math.min(totalDuration, nominalStart + step + overlap)
			segments.push({ start, duration: end - start, index: i })
			i++
			if (end >= totalDuration) break
		}

		const resultFiles = []
		for (const seg of segments) {
			const outPath = path.join(outputDir, `${baseName}_part_${String(seg.index).padStart(3, '0')}${ext}`)
			await this._extractSegment(inputPath, seg.start, seg.duration, outPath)
			if (onProgress) {
				const pct = totalDuration ? Math.min(100, Math.round(((seg.start + seg.duration / 2) / totalDuration) * 100)) : null
				onProgress({ percent: pct, currentTime: seg.start, totalTime: totalDuration })
			}
			resultFiles.push(outPath)
		}

		return resultFiles
	}

	/**
	 * Resolves a container extension compatible with the probed audio codec for stream copy.
	 * @param {string} inputPath
	 * @param {string} [codecName='']
	 * @returns {string}
	 */
	static _resolveSegmentExt(inputPath, codecName = '') {
		const rawExt = (path.extname(inputPath) || '.mp3').toLowerCase()
		const compatible = CODEC_EXT_MAP[String(codecName || '').toLowerCase()]
		if (!compatible || compatible.includes(rawExt)) return rawExt
		return compatible[0]
	}

	static async _splitFallback(inputPath, { segmentDuration, outputDir, onProgress, ext: resolvedExt }) {
		const inputExt = path.extname(inputPath)
		const ext = resolvedExt || inputExt || '.mp3'
		const baseName = path.basename(inputPath, inputExt).replace(/\./g, '_')
		const segmentPattern = path.join(outputDir, `${baseName}_part_%03d${ext}`)

		await new Promise((resolve, reject) => {
			const proc = spawn('ffmpeg', [
				'-i', inputPath,
				'-f', 'segment',
				'-segment_time', String(segmentDuration),
				'-c', 'copy',
				segmentPattern,
			], { stdio: ['ignore', 'pipe', 'pipe'] })

			let stderrBuf = ''
			proc.stderr.on('data', (chunk) => { stderrBuf += chunk.toString() })

			proc.on('close', (code) => {
				if (code === 0) resolve()
				else reject(new Error(`ffmpeg segment fallback exit ${code}\n${stderrBuf.slice(-300)}`))
			})
			proc.on('error', reject)
		})

		const files = fs.readdirSync(outputDir)
			.filter(f => f.startsWith(`${baseName}_part_`) && f.endsWith(ext))
			.map(f => path.join(outputDir, f))
			.sort()

		return files
	}

	static async probeDuration(inputPath) {
		try {
			const { stdout } = await new Promise((resolve, reject) => {
				const proc = spawn('ffprobe', [
					'-v', 'error',
					'-show_entries', 'format=duration',
					'-of', 'default=noprint_wrappers=1:nokey=1',
					inputPath,
				])
				let out = ''
				proc.stdout.on('data', (chunk) => { out += chunk.toString() })
				proc.on('close', (code) => {
					if (code === 0) resolve({ stdout: out.trim() })
					else reject(new Error('ffprobe failed'))
				})
				proc.on('error', reject)
			})
			const dur = parseFloat(stdout)
			return Number.isFinite(dur) ? dur : null
		} catch {
			return null
		}
	}

	static async _extractSegment(inputPath, startSeconds, durationSeconds, outputPath) {
		fs.mkdirSync(path.dirname(outputPath), { recursive: true })
		await new Promise((resolve, reject) => {
			const proc = spawn('ffmpeg', [
				'-y',
				'-ss', String(startSeconds),
				'-i', inputPath,
				'-t', String(durationSeconds),
				'-c', 'copy',
				outputPath,
			], { stdio: ['ignore', 'pipe', 'pipe'] })

			let stderrBuf = ''
			proc.stderr.on('data', (chunk) => { stderrBuf += chunk.toString() })

			proc.on('close', (code) => {
				if (code === 0) resolve()
				else reject(new Error(`ffmpeg extract exit ${code}\n${stderrBuf.slice(-300)}`))
			})
			proc.on('error', reject)
		})
	}

	/**
	 * Extracts audio track from a video file into MP3 format via ffmpeg.
	 * @param {string} inputPath
	 * @param {string} outputPath
	 * @returns {Promise<string>}
	 */
	static async extractAudio(inputPath, outputPath) {
		fs.mkdirSync(path.dirname(outputPath), { recursive: true })
		await new Promise((resolve, reject) => {
			const proc = spawn('ffmpeg', [
				'-y',
				'-i', inputPath,
				'-vn',
				'-acodec', 'libmp3lame',
				'-q:a', '4',
				outputPath,
			], { stdio: ['ignore', 'pipe', 'pipe'] })

			let stderrBuf = ''
			proc.stderr.on('data', (chunk) => { stderrBuf += chunk.toString() })

			proc.on('close', (code) => {
				if (code === 0) resolve()
				else reject(new Error(`ffmpeg extractAudio exit ${code}\n${stderrBuf.slice(-300)}`))
			})
			proc.on('error', reject)
		})
		return outputPath
	}

	/**
	 * Probes audio stream metadata (duration, codecName, bitRate, sampleRate, channels).
	 * @param {string} inputPath
	 * @returns {Promise<{ duration: number|null, codecName: string, bitRate: number, sampleRate: number, channels: number }>}
	 */
	static async probeAudioInfo(inputPath) {
		try {
			const stdout = await new Promise((resolve, reject) => {
				const proc = spawn('ffprobe', [
					'-v', 'error', '-select_streams', 'a:0',
					'-show_entries', 'stream=codec_name,bit_rate,sample_rate,channels:format=duration,bit_rate',
					'-of', 'json', inputPath,
				])
				let out = ''
				proc.stdout.on('data', (c) => { out += c.toString() })
				proc.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error('ffprobe failed'))))
				proc.on('error', reject)
			})
			const data = JSON.parse(stdout || '{}')
			const stream = data.streams?.[0] || {}
			const dur = parseFloat(data.format?.duration)
			return {
				duration: Number.isFinite(dur) ? dur : null,
				codecName: String(stream.codec_name || '').toLowerCase(),
				bitRate: Number(stream.bit_rate || data.format?.bit_rate) || 0,
				sampleRate: Number(stream.sample_rate) || 0,
				channels: Number(stream.channels) || 0,
			}
		} catch {
			return { duration: null, codecName: '', bitRate: 0, sampleRate: 0, channels: 0 }
		}
	}

	/**
	 * Converts audio file to target format (.mp3 or .wav) with real-time ffmpeg progress.
	 * @param {string} inputPath
	 * @param {string} outputPath
	 * @param {{ format?: string, durationSec?: number, onProgress?: Function }} [options={}]
	 * @returns {Promise<string>}
	 */
	static async convertAudio(inputPath, outputPath, options = {}) {
		fs.mkdirSync(path.dirname(outputPath), { recursive: true })
		const format = String(options.format || path.extname(outputPath) || '.mp3').toLowerCase()
		const codecArgs = format === '.wav' || format === 'wav'
			? ['-acodec', 'pcm_s16le', '-ar', '16000', '-ac', '1']
			: ['-acodec', 'libmp3lame', '-q:a', '4']
		const totalTime = Number(options.durationSec) > 0
			? Number(options.durationSec)
			: (await this.probeDuration(inputPath)) || 0

		await new Promise((resolve, reject) => {
			const proc = spawn('ffmpeg', [
				'-y', '-i', inputPath, '-vn', ...codecArgs,
				'-progress', 'pipe:1', '-nostats', outputPath,
			], { stdio: ['ignore', 'pipe', 'pipe'] })
			let stderrBuf = ''
			proc.stdout.on('data', (chunk) => {
				const match = chunk.toString().match(/out_time_us=(\d+)/)
				if (match && totalTime > 0 && options.onProgress) {
					const currentTime = Number(match[1]) / 1_000_000
					const percent = Math.min(99, Math.max(0, Math.round((currentTime / totalTime) * 100)))
					options.onProgress({ percent, currentTime, totalTime })
				}
			})
			proc.stderr.on('data', (c) => { stderrBuf += c.toString() })
			proc.on('close', (code) => {
				if (code === 0) {
					options.onProgress?.({ percent: 100, currentTime: totalTime, totalTime })
					resolve()
				} else {
					reject(new Error(`ffmpeg convertAudio exit ${code}\n${stderrBuf.slice(-300)}`))
				}
			})
			proc.on('error', reject)
		})
		return outputPath
	}
}
