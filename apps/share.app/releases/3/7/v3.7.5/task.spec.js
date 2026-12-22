import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { AudioSplitterPort } from '../../../../src/ports/AudioSplitterPort.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const TMP = path.join(__dirname, '../../../../tmp-release-375')

describe('Release v3.7.5 — AudioSplitterPort container/codec resolution', () => {
	it.before(() => {
		fs.mkdirSync(TMP, { recursive: true })
	})

	it.after(() => {
		fs.rmSync(TMP, { recursive: true, force: true })
	})

	it('_resolveSegmentExt keeps compatible extension and remaps mismatched ones', () => {
		assert.equal(AudioSplitterPort._resolveSegmentExt('voice.m2a', 'mp3'), '.mp3')
		assert.equal(AudioSplitterPort._resolveSegmentExt('voice.m4a', 'mp3'), '.mp3')
		assert.equal(AudioSplitterPort._resolveSegmentExt('voice.m2a', 'mp2'), '.m2a')
		assert.equal(AudioSplitterPort._resolveSegmentExt('voice.m4a', 'aac'), '.m4a')
		assert.equal(AudioSplitterPort._resolveSegmentExt('voice.aac', 'aac'), '.aac')
		assert.equal(AudioSplitterPort._resolveSegmentExt('voice.ogg', 'opus'), '.ogg')
		assert.equal(AudioSplitterPort._resolveSegmentExt('voice.bin', ''), '.bin')
	})

	it('split() handles Signal-like .m2a file containing mp3 stream without ffmpeg muxer error', async () => {
		const m2aFile = path.join(TMP, 'signal_msg.m2a')
		await new Promise((resolve, reject) => {
			const proc = spawn('ffmpeg', [
				'-y',
				'-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono',
				'-t', '2',
				'-acodec', 'libmp3lame',
				'-f', 'mp3',
				m2aFile,
			], { stdio: 'ignore' })
			proc.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}`))))
			proc.on('error', reject)
		})

		const segments = await AudioSplitterPort.split(m2aFile, {
			segmentDuration: 10,
			outputDir: TMP,
		})

		assert.equal(segments.length, 1)
		assert.equal(path.extname(segments[0]), '.mp3')
		assert.ok(fs.existsSync(segments[0]))
	})
})
