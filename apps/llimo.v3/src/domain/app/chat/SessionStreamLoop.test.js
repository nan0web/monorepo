import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { computeHallucinationRate, normalizeTargetName, evaluateValidation, formatValidationSummary, buildValidationCorrectionPrompt } from '../commands/ValidateCommand.js'
import { processInput } from './SessionStreamLoop.js'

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

	it('formats concise UI summary without LLM instructions and instructs full re-emit for LLM', () => {
		const report = { hallucinationRate: 1, missing: [], unexpected: ['bin/check-package.sh'] }
		const summary = formatValidationSummary(report)
		assert.equal(summary, 'Hallucination rate 100%\n- unexpected: bin/check-package.sh')
		assert.ok(!summary.includes('Re-emit'))

		const prompt = buildValidationCorrectionPrompt(report)
		assert.ok(prompt.includes('ENTIRE response'))
		assert.ok(prompt.includes('ALL file/command boundary blocks'))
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
