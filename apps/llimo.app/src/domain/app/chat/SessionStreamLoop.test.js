import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { computeHallucinationRate, normalizeTargetName, evaluateValidation, formatValidationSummary, buildValidationCorrectionPrompt } from '../commands/ValidateCommand.js'
import {
	processInput,
	processRequests,
	createSessionStats,
	recordSessionCall,
	formatSessionSummary,
	extractTitleText,
	saveSessionMeta,
} from './SessionStreamLoop.js'

describe('SessionStreamLoop @validate & Jaccard H_r', () => {
	it('normalizes target names by trimming, stripping ./ and line ranges', () => {
		assert.equal(normalizeTargetName('  ./src/a.js:10:5  '), 'src/a.js')
		assert.equal(normalizeTargetName('# comment'), '')
		assert.equal(normalizeTargetName(''), '')
	})

	it('computes H_r for all canonical examples', () => {
		// Perfect match -> 0%
		const ok = computeHallucinationRate(['a.js', 'b.test.js'], ['a.js', 'b.test.js'])
		assert.equal(ok.hallucinationRate, 0)
		assert.deepEqual(ok.missing, [])
		assert.deepEqual(ok.unexpected, [])

		// Missing 1 of 4 -> 25%
		const missing1 = computeHallucinationRate(['a', 'b', 'c', 'd'], ['a', 'b', 'c'])
		assert.equal(missing1.hallucinationRate, 0.25)
		assert.deepEqual(missing1.missing, ['d'])

		// Unexpected 1 -> 33.3%
		const extra1 = computeHallucinationRate(['a', 'b'], ['a', 'b', 'c'])
		assert.ok(Math.abs(extra1.hallucinationRate - 1 / 3) < 0.001)
		assert.deepEqual(extra1.unexpected, ['c'])

		// Complete substitution -> 100%
		const swap = computeHallucinationRate(['a.js'], ['b.js'])
		assert.equal(swap.hallucinationRate, 1)

		// Missing @validate block -> 100% by default, 0% with skipValidate
		assert.equal(computeHallucinationRate([], ['a.js', 'b.js'], false).hallucinationRate, 1)
		assert.equal(computeHallucinationRate([], ['a.js', 'b.js'], true).hallucinationRate, 0)

		// Both empty -> 0%
		assert.equal(computeHallucinationRate([], []).hallucinationRate, 0)
	})

	it('evaluates parsed boundary blocks excluding @validate itself', () => {
		const files = [
			{ filename: 'src/a.js', content: 'export const a = 1' },
			{ filename: '@get', content: 'src/b.js' },
			{ filename: '@validate', content: './src/a.js\n@get\n# note' },
		]
		const report = evaluateValidation(files, false)
		assert.equal(report.hallucinationRate, 0)
		assert.deepEqual(report.missing, [])
		assert.deepEqual(report.unexpected, [])
	})

	it('formats concise UI summary and plain-language @validate correction without H_r or full re-emit', () => {
		const report = { hallucinationRate: 1, missing: ['src/a.js'], unexpected: ['bin/check-package.sh'] }
		const summary = formatValidationSummary(report)
		assert.equal(summary, 'Hallucination rate 100%\n- missing: src/a.js\n- unexpected: bin/check-package.sh')
		assert.ok(!summary.includes('Re-emit'))

		const prompt = buildValidationCorrectionPrompt(report)
		assert.ok(!prompt.includes('H_r'))
		assert.ok(!prompt.includes('ENTIRE response'))
		assert.ok(!prompt.includes('ONLY the corrected ---boundary:@validate--- block'))
		assert.ok(prompt.includes('src/a.js'))
		assert.ok(prompt.includes('bin/check-package.sh'))
		assert.ok(prompt.includes('---boundary:@validate---'))
	})
})

describe('SessionStreamLoop progress feedback before prompt', () => {
	it('emits progress intents while packing messages, refreshing models info, and packing system instructions', async () => {
		const events = []
		const saved = new Map()
		const db = {
			mounts: new Map(),
			async loadDocument(key) { return saved.get(key) ?? null },
			async saveDocument(key, val) { saved.set(key, val) },
		}
		const currentDb = {
			location: () => '/tmp/chat',
			async saveDocument() {},
			async saveFile() {},
		}
		let refreshCalls = 0
		const ai = {
			_modelsRefreshed: false,
			async refreshModels() { refreshCalls++ },
			async streamText() {
				return {
					textStream: (async function* () {
						yield '---boundary:@validate---\n\n---boundary---'
					})(),
					usage: Promise.resolve({ promptTokens: 1, completionTokens: 1 }),
				}
			},
		}
		const session = {
			input: 'test task',
			model: 'test-model',
			injectedFiles: new Map(),
			_currentModelIndex: 0,
			_currentDb: currentDb,
			_: { db, ai, t: (k) => k },
			async logTrace() {},
			async packInput(v) { return v },
			async buildSystemPrompt() { return 'sys' },
		}
		const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0, singleShot: true }
		const UI = {
			errorNoDb: 'err_db',
			errorNoChatDb: 'err_chat',
			packing_input: 'Packing messages...',
			refreshing_models: 'Refreshing models info...',
			building_prompt: 'Packing system instructions...',
			injected_files_summary: 'injected',
			session_logs_saved: 'saved',
			no_strategic_cascade: 'no_cascade',
			skipping_model_context_overflow: 'skip',
			prompt_details: 'prompt',
			trying_model: 'trying',
			streaming: 'streaming',
			streaming_finished: 'done',
			metrics_summary: 'metrics',
			model_failed: 'failed',
			errorSavingMeta: 'err_meta',
		}
		for await (const intent of processInput(session, ctx, UI, {})) {
			events.push(intent)
		}
		const progressMessages = events.filter((e) => e.type === 'progress').map((e) => e.message)
		assert.ok(progressMessages.includes('Packing messages...'))
		assert.ok(progressMessages.includes('Refreshing models info...'))
		assert.ok(progressMessages.includes('Packing system instructions...'))
		assert.equal(refreshCalls, 1)

		// Second run within 12 hours must skip refreshModels()
		ai._modelsRefreshed = false
		const events2 = []
		for await (const intent of processInput(session, ctx, UI, {})) {
			events2.push(intent)
		}
		assert.equal(refreshCalls, 1)
		const progress2 = events2.filter((e) => e.type === 'progress').map((e) => e.message)
		assert.ok(!progress2.includes('Refreshing models info...'))
	})
})

describe('SessionStreamLoop @error boundary handling', () => {
	it('reports ---boundary:@error--- as an error intent and logs it to trace', async () => {
		const shown = []
		const trace = []
		const session = {
			_: { t: (k) => k, os: { exists: async () => false } },
			commandsRegistry: new Map(),
			logTrace: async (e) => trace.push(e),
		}
		const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0, singleShot: true }
		const gen = processRequests(
			session,
			{ files: [{ filename: '@error', content: 'File bin/check-package.sh not received in context' }] },
			[],
			ctx,
			{}
		)
		let step = await gen.next()
		while (!step.done) {
			shown.push(step.value)
			step = await gen.next()
		}
		assert.ok(shown.some((s) => s.level === 'error' && String(s.message || '').includes('not received')))
		assert.ok(trace.some((e) => e.type === 'model_error'))
	})
})

describe('SessionStreamLoop command deduplication', () => {
	it('executes duplicate (alias, normalizedTargets) commands only once per response', async () => {
		const calls = []
		class FakeLs {
			constructor(_session, file) { this.file = file }
			async *run() {
				calls.push(`ls:${this.file.content.trim()}`)
				return { data: '### Command: ls\nbin:\n- check-package.sh\n' }
			}
		}
		class FakeGet {
			constructor(_session, file) { this.file = file }
			async *run() {
				calls.push(`get:${this.file.content.trim()}`)
				return { data: '### Command: get\nbin/check-package.sh\n```sh\n#!/bin/bash\n```\n' }
			}
		}
		const session = {
			input: '',
			_: { t: (k) => k, os: { exists: async () => false } },
			commandsRegistry: new Map([['ls', FakeLs], ['get', FakeGet]]),
			logTrace: async () => {},
		}
		const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0, singleShot: true }
		const gen = processRequests(
			session,
			{
				files: [
					{ filename: '@ls', content: 'bin' },
					{ filename: '@get', content: 'bin/check-package.sh' },
					{ filename: '@ls', content: './bin\n' },
					{ filename: '@get', content: '  ./bin/check-package.sh  ' },
				],
			},
			[],
			ctx,
			{ executing_command: 'exec', command_succeeded: 'ok' }
		)
		let step = await gen.next()
		while (!step.done) step = await gen.next()

		assert.deepEqual(calls, ['ls:bin', 'get:bin/check-package.sh'])
		assert.equal((session.input.match(/#!\/bin\/bash/g) || []).length, 1)
		assert.equal((session.input.match(/### Command: ls/g) || []).length, 1)
	})

	it('normalizes trailing slashes, groups multiple @ls blocks, subsumes only ** globs, and keeps shallow dirs separate', async () => {
		const calls = []
		class FakeLs {
			constructor(_session, file) { this.file = file }
			async *run() {
				calls.push(this.file.content)
				return { data: `---boundary:@ls---\n${this.file.content}\n---boundary---` }
			}
		}
		const session = {
			input: '',
			_: { t: (k) => k, os: { exists: async () => false } },
			commandsRegistry: new Map([['ls', FakeLs]]),
			logTrace: async () => {},
		}
		const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0, singleShot: true }
		const gen = processRequests(
			session,
			{
				files: [
					{ filename: '@ls', content: '.' },
					{ filename: '@ls', content: 'src' },
					{ filename: '@ls', content: 'src/' },
					{ filename: '@ls', content: './src///' },
					{ filename: '@ls', content: 'src/**' },
					{ filename: '@ls', content: 'src/**/*.*' },
					{ filename: '@ls', content: 'src/app/**' },
					{ filename: '@ls', content: 'src/*.js' },
				],
			},
			[],
			ctx,
			{ executing_command: 'exec', command_succeeded: 'ok' }
		)
		let step = await gen.next()
		while (!step.done) step = await gen.next()

		assert.deepEqual(calls, ['.\nsrc\nsrc/**\nsrc/*.js'])
	})

	it('prevents immediate repeat of read-only commands across turns until files change or @bash runs', async () => {
		let searchCalls = 0
		class FakeSearch {
			constructor(_session, file) { this.file = file }
			async *run() {
				searchCalls++
				return { data: `---boundary:@search---\nmatch ${searchCalls}\n---boundary---` }
			}
		}
		const session = {
			input: '',
			_: { t: (k) => k, os: { exists: async () => false, executeCommand: async () => ({ code: 0, stdout: 'ok', stderr: '' }) } },
			commandsRegistry: new Map([['search', FakeSearch]]),
			logTrace: async () => {},
		}
		const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0, singleShot: true }
		const UI = { executing_command: 'exec', command_succeeded: 'ok', confirm_execute_command: 'confirm', skipped_command: 'skip', command_failed: 'fail' }

		const runTurn = async (files, modifiedFiles = []) => {
			const gen = processRequests(session, { files }, modifiedFiles, ctx, UI)
			let step = await gen.next()
			while (!step.done) step = await gen.next()
		}

		// Turn 1: executes search
		await runTurn([{ filename: '@search', content: 'LLiMo' }])
		assert.equal(searchCalls, 1)

		// Turn 2: immediate repeat without file changes -> skipped with notice
		await runTurn([{ filename: '@search', content: 'LLiMo' }])
		assert.equal(searchCalls, 1)
		assert.ok(session.input.includes('Already executed'))

		// Turn 3: file modified -> cache invalidated -> executes again
		await runTurn([{ filename: '@search', content: 'LLiMo' }], ['src/index.js'])
		assert.equal(searchCalls, 2)

		// Turn 4: @bash runs -> cache invalidated for subsequent turn
		await runTurn([{ filename: '@bash', content: 'pnpm test' }])
		await runTurn([{ filename: '@search', content: 'LLiMo' }])
		assert.equal(searchCalls, 3)
	})
})

describe('SessionStreamLoop session cost summary', () => {
	it('aggregates tokens, cache, cost, and calls and formats a summary line', () => {
		const stats = createSessionStats()
		recordSessionCall(stats, { promptTokens: 1000, completionTokens: 200, cacheTokens: 500 }, 0.0012)
		recordSessionCall(stats, { promptTokens: 500, completionTokens: 100, cacheTokens: null }, 0.0003)

		assert.equal(stats.calls, 2)
		assert.equal(stats.promptTokens, 1500)
		assert.equal(stats.completionTokens, 300)
		assert.equal(stats.cacheTokens, 500)
		assert.ok(Math.abs(stats.cost - 0.0015) < 1e-9)

		const line = formatSessionSummary(stats)
		assert.equal(
			line,
			'Session total (2 calls): Prompt 1,500T | Completion 300T | Cache 500T | Cost $0.001500'
		)
	})
})

describe('SessionStreamLoop @title metadata handling', () => {
	it('ignores @title in @validate hallucination rate calculation', () => {
		const files = [
			{ filename: '@title', content: '🔒 Приватна тема' },
			{ filename: 'src/a.js', content: 'export const a = 1' },
			{ filename: '@validate', content: 'src/a.js' },
		]
		const report = evaluateValidation(files, false)
		assert.equal(report.hallucinationRate, 0)
		assert.deepEqual(report.unexpected, [])
	})

	it('extracts clean title and saves @title into meta without extension', async () => {
		assert.equal(extractTitleText('\n  # 🔒 Приватність чату  \nignored second line'), '🔒 Приватність чату')
		const saved = new Map()
		const trace = []
		const currentDb = {
			async loadDocument(k) { return saved.get(k) ?? null },
			async saveDocument(k, v) { saved.set(k, v) },
		}
		const session = {
			id: 'sess-123',
			_: { t: (k) => k, os: { exists: async () => false } },
			commandsRegistry: new Map(),
			_currentDb: currentDb,
			logTrace: async (e) => trace.push(e),
		}
		const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0, singleShot: true }
		const gen = processRequests(
			session,
			{ files: [{ filename: '@title', content: '🔒 Приватність і налаштування' }] },
			[],
			ctx,
			{}
		)
		let step = await gen.next()
		while (!step.done) step = await gen.next()

		assert.ok(saved.has('meta'))
		assert.equal(saved.get('meta').id, 'sess-123')
		assert.equal(saved.get('meta').title, '🔒 Приватність і налаштування')
		assert.ok(saved.get('meta').updatedAt)
		assert.ok(trace.some((e) => e.type === 'title' && e.title === '🔒 Приватність і налаштування'))

		await saveSessionMeta(currentDb, { tokens: 1200, cost: 0.0025 })
		assert.equal(saved.get('meta').title, '🔒 Приватність і налаштування')
		assert.equal(saved.get('meta').tokens, 1200)
	})
})

describe('SessionStreamLoop message persistence and answer display', () => {
	const makeUI = () => ({
		errorNoDb: 'err_db',
		errorNoChatDb: 'err_chat',
		packing_input: 'Packing...',
		refreshing_models: 'Refreshing...',
		building_prompt: 'Building...',
		injected_files_summary: 'injected',
		session_logs_saved: 'saved',
		no_strategic_cascade: 'no_cascade',
		skipping_model_context_overflow: 'skip',
		prompt_details: 'prompt',
		trying_model: 'trying',
		streaming: 'streaming',
		streaming_finished: 'done',
		metrics_summary: 'metrics',
		model_failed: 'failed',
		errorSavingMeta: 'err_meta',
	})

	it('stamps ts on user/assistant in messages.jsonl, strips ts for streamText, and shows plain-text reply', async () => {
		const savedDocs = new Map()
		let receivedApiMessages = null
		const db = {
			mounts: new Map(),
			async loadDocument() { return null },
			async saveDocument() {},
		}
		const currentDb = {
			async loadDocument(k) { return savedDocs.get(k) ?? null },
			async saveDocument(k, v) { savedDocs.set(k, v) },
			async saveFile() {},
		}
		const replyText = 'The United Nations has 193 member states.'
		const ai = {
			_modelsRefreshed: true,
			async streamText(_modelInfo, messages) {
				receivedApiMessages = messages
				return {
					textStream: (async function* () { yield replyText })(),
					usage: Promise.resolve({ promptTokens: 10, completionTokens: 8 }),
				}
			},
		}
		const session = {
			id: 'sess-answer',
			input: 'How many UN member states?',
			model: 'test-model',
			injectedFiles: new Map(),
			_currentModelIndex: 0,
			_currentDb: currentDb,
			_: { db, ai, t: (k) => k },
			async logTrace() {},
			async packInput(v) { return v },
			async buildSystemPrompt() { return 'sys' },
		}
		const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0, singleShot: true }
		const events = []
		for await (const intent of processInput(session, ctx, makeUI(), {})) {
			events.push(intent)
		}

		assert.ok(Array.isArray(receivedApiMessages))
		for (const m of receivedApiMessages) {
			assert.equal('ts' in m, false)
			assert.deepEqual(Object.keys(m).sort(), ['content', 'role'])
		}

		const savedMessages = savedDocs.get('messages.jsonl')
		assert.ok(Array.isArray(savedMessages))
		const userMsg = savedMessages.find((m) => m.role === 'user')
		const assistantMsg = savedMessages.find((m) => m.role === 'assistant')
		assert.ok(userMsg?.ts)
		assert.equal(assistantMsg?.content, replyText)
		assert.ok(assistantMsg?.ts)
		assert.ok(events.some((e) => e.type === 'show' && e.message === replyText))
	})

	it('emits ---boundary:@answer--- content via show intent in processRequests', async () => {
		const shown = []
		const session = {
			_: { t: (k) => k, os: { exists: async () => false } },
			commandsRegistry: new Map(),
			logTrace: async () => {},
		}
		const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0, singleShot: true }
		const gen = processRequests(
			session,
			{ files: [{ filename: '@answer', content: 'Final verified answer.' }] },
			[],
			ctx,
			{}
		)
		let step = await gen.next()
		while (!step.done) {
			shown.push(step.value)
			step = await gen.next()
		}
		assert.ok(shown.some((e) => e.type === 'show' && e.message === 'Final verified answer.'))
	})

	it('interpolates ModelError placeholders like {provider} and formats injected bytes as KB/B', async () => {
		const { ModelError } = await import('@nan0web/types')
		const db = {
			mounts: new Map(),
			async loadDocument(k) {
				if (k === '.agent/strategy' || k === '~/.agent/strategy') {
					return { cascadeQueue: ['Qwen/Qwen4-35B-A3B@hetzner'] }
				}
				return null
			},
			async saveDocument() {},
		}
		const currentDb = {
			async loadDocument() { return null },
			async saveDocument() {},
			async saveFile() {},
		}
		const ai = {
			_modelsRefreshed: true,
			async streamText() {
				throw new ModelError({
					provider: 'Unsupported provider "{provider}"',
					$provider: 'hetzner',
				})
			},
		}
		const t = (k, p = {}) => k.replace(/\{(\w+)\}/g, (_, x) => (p[x] !== undefined ? String(p[x]) : `{${x}}`))
		const UI = {
			...makeUI(),
			injected_files_summary: 'Injected {count} files into context ({bytes})',
			model_failed: 'Model {modelId} failed: {error}',
		}
		const session = {
			id: 'sess-err',
			input: 'test',
			injectedFiles: new Map([['a.js', 23800]]),
			_currentModelIndex: 0,
			_currentDb: currentDb,
			_: { db, ai, t },
			async logTrace() {},
			async packInput(v) { return v },
			async buildSystemPrompt() { return 'sys' },
		}
		const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0, singleShot: true }
		const events = []
		for await (const intent of processInput(session, ctx, UI, {})) {
			events.push(intent)
		}

		const injectedEv = events.find((e) => e.type === 'show' && String(e.message).includes('Injected 1 files'))
		assert.ok(injectedEv, 'expected injected_files_summary event')
		assert.equal(injectedEv.message, 'Injected 1 files into context (23KB)')

		const failEv = events.find((e) => e.type === 'show' && String(e.message).includes('Model Qwen/Qwen4-35B-A3B@hetzner failed'))
		assert.ok(failEv, 'expected model_failed event')
		assert.equal(failEv.message, 'Model Qwen/Qwen4-35B-A3B@hetzner failed: Unsupported provider "hetzner"')
	})
})
