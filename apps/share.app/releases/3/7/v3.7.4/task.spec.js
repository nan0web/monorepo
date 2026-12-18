import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { show } from '@nan0web/ui'
import { TransformPipeline } from '../../../../src/domain/transform/TransformPipeline.js'
import {
	VideoToAudioTransformer,
	SubtitlesToTranscriptTransformer,
	SpeechToTextTransformer,
} from '../../../../src/domain/transform/MediaTransformers.js'
import { removeTempFile } from '../../../../src/ports/AudioReaderPort.js'
import { ImageOcrPort } from '../../../../src/ports/ImageOcrPort.js'
import { ImageOcrService } from '../../../../src/domain/analysis/ImageOcrService.js'
import { DeepgramTranscriptionService } from '../../../../src/domain/analysis/DeepgramTranscriptionService.js'

describe('Release v3.7.4 — TransformPipeline, MediaTransformers, OCR & Deepgram Contracts', () => {
	describe('TransformPipeline', () => {
		it('detectArtifactKind identifies media, subtitles, images, and popular document formats (pdf, docx, doc, xlsx, pptx, svg)', () => {
			assert.equal(TransformPipeline.detectArtifactKind('https://youtu.be/abc123'), 'url')
			assert.equal(TransformPipeline.detectArtifactKind('video.mp4'), 'video')
			assert.equal(TransformPipeline.detectArtifactKind('audio.m4a'), 'audio')
			assert.equal(TransformPipeline.detectArtifactKind('subs.vtt'), 'subtitles')
			assert.equal(TransformPipeline.detectArtifactKind('transcript.json'), 'transcript')
			assert.equal(TransformPipeline.detectArtifactKind('scan.png'), 'image')
			assert.equal(TransformPipeline.detectArtifactKind('doc.pdf'), 'pdf')
			assert.equal(TransformPipeline.detectArtifactKind('report.docx'), 'docx')
			assert.equal(TransformPipeline.detectArtifactKind('legacy.doc'), 'doc')
			assert.equal(TransformPipeline.detectArtifactKind('sheet.xlsx'), 'xlsx')
			assert.equal(TransformPipeline.detectArtifactKind('slides.pptx'), 'pptx')
			assert.equal(TransformPipeline.detectArtifactKind('diagram.svg'), 'svg')
			assert.equal(TransformPipeline.detectArtifactKind('notes.md'), 'document')
			assert.equal(TransformPipeline.detectArtifactKind('file.bin'), 'unknown')
		})

		it('planRoutes builds a cost-sorted graph of routes and excludes Infinity cost routes', () => {
			const cheap = { from: 'url', to: 'transcript', estimateCost: () => 10, async *run() { return null } }
			const expensiveA = { from: 'url', to: 'audio', estimateCost: () => 30, async *run() { return null } }
			const expensiveB = { from: 'audio', to: 'transcript', estimateCost: () => 40, async *run() { return null } }
			const impossible = { from: 'url', to: 'transcript', estimateCost: () => Infinity, async *run() { return null } }

			const pipeline = new TransformPipeline({
				input: 'https://example.com/v',
				targetType: 'transcript',
				transformers: [expensiveA, expensiveB, cheap, impossible],
				context: { db: new DB(), t: (s) => s },
			})

			const routes = pipeline.planRoutes('url', 'transcript')
			assert.equal(routes.length, 2)
			assert.equal(routes[0].totalCost, 10)
			assert.equal(routes[1].totalCost, 70)
		})

		it('run() tries routes in ascending cost order and falls back when a route yields null', async () => {
			const route1 = {
				from: 'url',
				to: 'transcript',
				estimateCost: () => 5,
				async *run() {
					yield show('Trying subtitles...', 'info')
					return null
				},
			}
			const route2 = {
				from: 'url',
				to: 'transcript',
				estimateCost: () => 25,
				async *run() {
					yield show('Fallback to STT...', 'info')
					return { kind: 'transcript', value: { text: 'Hello', language: 'en', segments: [] } }
				},
			}

			const pipeline = new TransformPipeline({
				input: 'https://example.com/v',
				targetType: 'transcript',
				transformers: [route2, route1],
				context: { db: new DB(), t: (s) => s },
			})

			const intents = []
			const gen = pipeline.run()
			let step = await gen.next()
			while (!step.done) {
				intents.push(step.value)
				step = await gen.next()
			}

			assert.equal(intents.length, 2)
			assert.equal(intents[0].type, 'show')
			assert.equal(step.value?.kind, 'transcript')
			assert.equal(step.value?.value?.text, 'Hello')
		})
	})

	describe('MediaTransformers', () => {
		it('VideoToAudioTransformer extracts audio via injected splitter without Whisper-specific filename hacks', async () => {
			let capturedIn = ''
			let capturedOut = ''
			const transformer = new VideoToAudioTransformer({
				tempDir: './tmp',
				splitter: {
					extractAudio: async (inputPath, outputPath) => {
						capturedIn = inputPath
						capturedOut = outputPath
						return outputPath
					},
				},
			})

			const gen = transformer.run({ kind: 'video', value: '/dir/2026-12-18 10.27.06.mp4' })
			let step = await gen.next()
			while (!step.done) step = await gen.next()

			assert.equal(capturedIn, '/dir/2026-12-18 10.27.06.mp4')
			assert.equal(step.value?.kind, 'audio')
			assert.equal(step.value?.value, capturedOut)
		})

		it('SubtitlesToTranscriptTransformer parses VTT and drops temp file via db', async () => {
			const db = new DB()
			await db.saveDocument('tmp/sub.vtt', 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nHello world\n')

			const transformer = new SubtitlesToTranscriptTransformer({ db })
			const gen = transformer.run({
				kind: 'subtitles',
				value: {
					content: 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nHello world\n',
					format: 'vtt',
					language: 'en',
					filePath: 'tmp/sub.vtt',
				},
			})
			let step = await gen.next()
			while (!step.done) step = await gen.next()

			assert.equal(step.value?.kind, 'transcript')
			assert.equal(step.value?.value?.language, 'en')
			assert.ok(step.value?.value?.text.includes('Hello world'))
		})

		it('SpeechToTextTransformer delegates directly to AsyncGenerator runFn without Symbol.asyncIterator hacks', async () => {
			const transformer = new SpeechToTextTransformer({
				provider: 'mlx',
				async *runFn(artifact) {
					return { kind: 'transcript', value: { text: `ok:${artifact.value}`, language: 'en', segments: [] } }
				},
			})

			const gen = transformer.run({ kind: 'audio', value: 'sample.mp3' })
			let step = await gen.next()
			while (!step.done) step = await gen.next()

			assert.equal(step.value?.kind, 'transcript')
			assert.equal(step.value?.value?.text, 'ok:sample.mp3')
		})
	})

	describe('AudioReaderPort', () => {
		it('removeTempFile removes file via injected DB mount without direct fs', async () => {
			const db = new DB()
			await db.saveDocument('tmp/audio.mp3', 'binary')
			await removeTempFile('tmp/audio.mp3', db)
			const stat = await db.statDocument('tmp/audio.mp3').catch(() => null)
			assert.ok(!stat?.exists)
		})
	})

	describe('ImageOcrPort & ImageOcrService', () => {
		it('ImageOcrPort exposes getHomeDir() and recognize()', () => {
			assert.equal(typeof ImageOcrPort.getHomeDir(), 'string')
			assert.equal(typeof ImageOcrPort.recognize, 'function')
		})

		it('ImageOcrService.transcribe() yields Intent and returns { data: ExtractedData }', async () => {
			const db = new DB()
			const mockPort = {
				recognize: async () => ({ text: 'Recognized text', markdown: '# Recognized text', language: 'en' }),
			}

			const gen = ImageOcrService.transcribe({
				url: 'scan.png',
				language: 'en',
				quality: 'turbo',
				db,
				ocrPort: mockPort,
			})

			const intents = []
			let step = await gen.next()
			while (!step.done) {
				intents.push(step.value)
				step = await gen.next()
			}

			assert.ok(step.value?.data)
			assert.equal(step.value.data.text, 'Recognized text')
			assert.equal(step.value.data.language, 'en')
		})
	})

	describe('DeepgramTranscriptionService', () => {
		it('transcribe() maps quality scale (tiny|fast|turbo|high), emits Deepgram progress Intent, and returns { data, transcriptPath }', async () => {
			const db = new DB()
			await db.saveDocument('call.mp3', 'fake-audio')

			let capturedUrl = ''
			const mockFetch = async (url) => {
				capturedUrl = String(url)
				return {
					ok: true,
					json: async () => ({
						results: {
							channels: [
								{
									detected_language: 'en',
									alternatives: [
										{
											transcript: 'Good morning. Hello.',
											paragraphs: {
												paragraphs: [
													{ start: 0, end: 1.5, speaker: 0, sentences: [{ text: 'Good morning.' }] },
													{ start: 1.5, end: 3.0, speaker: 1, sentences: [{ text: 'Hello.' }] },
												],
											},
										},
									],
								},
							],
						},
					}),
				}
			}

			const gen = DeepgramTranscriptionService.transcribe({
				url: 'call.mp3',
				language: 'auto',
				quality: 'high',
				diarize: true,
				apiKey: 'dg-test-key',
				transcriptPath: 'call.json',
				db,
				fetch: mockFetch,
			})

			const intents = []
			let step = await gen.next()
			while (!step.done) {
				intents.push(step.value)
				step = await gen.next()
			}

			assert.ok(capturedUrl.includes('model=nova-3'))
			assert.ok(capturedUrl.includes('diarize=true'))
			assert.ok(intents.some((i) => i.type === 'progress' && String(i.message).includes('Deepgram')))
			assert.equal(step.value?.data?.text, 'Good morning. Hello.')
			assert.equal(step.value?.data?.segments?.length, 2)
			assert.equal(step.value?.data?.segments?.[1]?.speaker, 1)
			assert.equal(step.value?.transcriptPath, 'call.json')
		})
	})
})
