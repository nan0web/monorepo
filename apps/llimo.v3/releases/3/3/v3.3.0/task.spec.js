import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import DB from '@nan0web/db'
import { Model } from '@nan0web/types'

const __dirname = dirname(fileURLToPath(import.meta.url))
const APP_ROOT = resolve(__dirname, '../../../..')
const REPO_ROOT = resolve(APP_ROOT, '../..')

/**
 * Counts lines in a file relative to repo root.
 * @param {string} relPath
 * @returns {Promise<number>}
 */
async function countLines(relPath) {
	const content = await readFile(resolve(REPO_ROOT, relPath), 'utf8')
	return content.split('\n').length
}

/**
 * Checks if a path exists.
 * @param {string} relPath
 * @returns {Promise<boolean>}
 */
async function exists(relPath) {
	try {
		await stat(resolve(REPO_ROOT, relPath))
		return true
	} catch {
		return false
	}
}

describe('v3.3.0 Contract: Phase 1 — ChatSessionModel Decomposition & @provider Fallback', () => {
	const modules = [
		'apps/llimo.v3/src/domain/app/ChatSessionModel.js',
		'apps/llimo.v3/src/domain/app/chat/PromptBuilder.js',
		'apps/llimo.v3/src/domain/app/chat/InputPacker.js',
		'apps/llimo.v3/src/domain/app/chat/TestRunner.js',
		'apps/llimo.v3/src/domain/app/chat/FileChangeProcessor.js',
		'apps/llimo.v3/src/domain/app/chat/SessionStreamLoop.js',
	]

	for (const modPath of modules) {
		it(`${modPath} exists and has <= 300 LOC`, async () => {
			assert.equal(await exists(modPath), true, `Missing module: ${modPath}`)
			const loc = await countLines(modPath)
			assert.ok(loc <= 300, `Expected <= 300 LOC in ${modPath}, got ${loc}`)
		})
	}

	it('resolveModelInfo parses <modelId>@<provider> before falling back to openrouter', async () => {
		const { resolveModelInfo } = await import(
			'../../../../src/domain/app/chat/SessionStreamLoop.js'
		)
		const emptyAi = { findModel: () => null }

		assert.deepEqual(resolveModelInfo(emptyAi, 'openai/gpt-4o@hetzner'), {
			id: 'openai/gpt-4o',
			provider: 'hetzner',
		})
		assert.deepEqual(resolveModelInfo(emptyAi, 'llama-3.3-70b@cerebras'), {
			id: 'llama-3.3-70b',
			provider: 'cerebras',
		})
		assert.deepEqual(resolveModelInfo(emptyAi, 'unknown-model'), {
			id: 'unknown-model',
			provider: 'openrouter',
		})

		const known = { id: 'openai/gpt-4o', provider: 'openai' }
		assert.deepEqual(resolveModelInfo({ findModel: () => known }, 'openai/gpt-4o'), known)
	})
})

describe('v3.3.0 Contract: Phase 2 — Reuse @nan0web/cnai (no duplicate agents/)', () => {
	it('package.json defines @nan0web/cnai, bin.llimo, and scripts.inspect', async () => {
		const raw = await readFile(resolve(APP_ROOT, 'package.json'), 'utf8')
		const pkg = JSON.parse(raw)

		assert.equal(pkg.dependencies?.['@nan0web/cnai'], 'workspace:*')
		assert.equal(pkg.bin?.llimo, 'bin/llimo.js')
		assert.equal(pkg.bin?.llimo3, 'bin/llimo.js')
		assert.equal(pkg.scripts?.inspect, 'nan0inspect domain')
	})

	it('does NOT duplicate AgentsDocument/AgentsRule in apps/llimo.v3/src/domain/agents/', async () => {
		assert.equal(await exists('apps/llimo.v3/src/domain/agents'), false)
	})

	it('LlimoApp registers ModelsModel and AgentsDocument from @nan0web/cnai', async () => {
		const { LlimoApp } = await import('../../../../src/domain/app/LlimoApp.js')
		const { ModelsModel, AgentsDocument } = await import('@nan0web/cnai')

		const options = LlimoApp.command.options
		assert.ok(options.includes(ModelsModel), 'ModelsModel must be in LlimoApp.command.options')
		assert.ok(options.includes(AgentsDocument), 'AgentsDocument must be in LlimoApp.command.options')

		const db = new DB()
		await db.connect()

		const modelsApp = new LlimoApp({ command: 'models --filter hetzner/*' }, { db, t: (k) => k })
		assert.ok(modelsApp.command instanceof ModelsModel)

		const agentsApp = new LlimoApp({ command: 'agents AGENTS.md' }, { db, t: (k) => k })
		assert.ok(agentsApp.command instanceof AgentsDocument)
	})

	it('PromptBuilder loads cascading AGENTS.md via @nan0web/cnai AgentsDocument on In-Memory DB', async () => {
		const { PromptBuilder } = await import('../../../../src/domain/app/chat/PromptBuilder.js')

		const db = new DB({
			predefined: [
				['AGENTS.md', '---\nlayer: L0\n---\n# Root\n\n## Tone #tone\nBe precise.\n'],
				[
					'app/AGENTS.md',
					'---\nlayer: L1\nparent: ../AGENTS.md\n---\n# App\n\n## Rules #rules\nKeep <= 300 LOC.\n',
				],
			],
		})
		await db.connect()

		const builder = new PromptBuilder({ db, t: (k) => k })
		const composed = await builder.loadAgentsCascade('app/AGENTS.md')

		assert.ok(composed.system.includes('Be precise.'), 'Root rule must be inherited')
		assert.ok(composed.system.includes('Keep <= 300 LOC.'), 'Child rule must be included')
	})
})

describe('v3.3.0 Contract: Phase 3 — VerboseMetric, CliStyle & Universal Template Rendering', () => {
	it('VerboseToken and VerboseMetric are Model-as-Schema classes', async () => {
		const { VerboseToken, VerboseMetric } = await import(
			'../../../../src/domain/stats/VerboseMetric.js'
		)

		const token = new VerboseToken({ text: '12.4kT', tone: 'value' })
		const metric = new VerboseMetric({
			template: '[{label}] {tokens}',
			tokens: {
				label: new VerboseToken({ text: 'input', tone: 'accent' }),
				tokens: token,
			},
		})

		assert.ok(token instanceof Model)
		assert.ok(metric instanceof Model)
		assert.equal(token.text, '12.4kT')
		assert.equal(token.tone, 'value')
		assert.equal(metric.template, '[{label}] {tokens}')
		assert.equal(metric.tokens.label.text, 'input')
	})

	it('CliStyle.formatTemplate formats placeholders and strips ANSI when noColor is true', async () => {
		const { CliStyle } = await import(
			'../../../../../../packages/ui-cli/src/ui/impl/CliStyle.js'
		)
		const { VerboseToken, VerboseMetric } = await import(
			'../../../../src/domain/stats/VerboseMetric.js'
		)

		const metric = new VerboseMetric({
			template: '[{label}] {tokens} | {cost}',
			tokens: {
				label: new VerboseToken({ text: 'input', tone: 'accent' }),
				tokens: new VerboseToken({ text: '1.2kT', tone: 'value' }),
				cost: new VerboseToken({ text: '$0.0031', tone: 'cost' }),
			},
		})

		const plain = CliStyle.formatTemplate(metric, { noColor: true })
		assert.equal(plain, '[input] 1.2kT | $0.0031')
	})

	it('IntentDispatcher.showIntent renders { template, tokens } for ALL levels (info and debug)', async () => {
		const { default: IntentDispatcher } = await import(
			'../../../../../../packages/ui-cli/src/ui/core/IntentDispatcher.js'
		)
		const { VerboseToken, VerboseMetric } = await import(
			'../../../../src/domain/stats/VerboseMetric.js'
		)

		const infoLines = []
		const dispatcher = new IntentDispatcher({
			t: (k) => k,
			console: {
				level: 'info',
				info: (s) => infoLines.push(String(s)),
				warn: () => {},
				error: () => {},
			},
			render: async () => {},
		})

		const metric = new VerboseMetric({
			template: '[{label}] {tokens}',
			tokens: {
				label: new VerboseToken({ text: 'summary', tone: 'success' }),
				tokens: new VerboseToken({ text: '42T', tone: 'value' }),
			},
		})

		await dispatcher.showIntent({ type: 'show', level: 'info', format: 'text', message: metric })
		assert.equal(infoLines.length, 1)
		assert.ok(infoLines[0].includes('summary'), 'info level must format template')
		assert.ok(infoLines[0].includes('42T'), 'info level must substitute tokens')
	})

	it('IntentDispatcher.showIntent writes debug template to stderr and keeps stdout clean', async () => {
		const { default: IntentDispatcher } = await import(
			'../../../../../../packages/ui-cli/src/ui/core/IntentDispatcher.js'
		)
		const { VerboseToken, VerboseMetric } = await import(
			'../../../../src/domain/stats/VerboseMetric.js'
		)

		const metric = new VerboseMetric({
			template: '[{label}] {tokens}',
			tokens: {
				label: new VerboseToken({ text: 'input', tone: 'accent' }),
				tokens: new VerboseToken({ text: '12.4kT', tone: 'value' }),
			},
		})

		const origStderr = process.stderr.write
		const origStdout = process.stdout.write
		const stderrChunks = []
		const stdoutChunks = []

		process.stderr.write = (chunk) => {
			stderrChunks.push(String(chunk))
			return true
		}
		process.stdout.write = (chunk) => {
			stdoutChunks.push(String(chunk))
			return true
		}

		try {
			const quiet = new IntentDispatcher({
				t: (k) => k,
				console: { level: 'info', info: () => {}, warn: () => {}, error: () => {} },
				render: async () => {},
			})
			await quiet.showIntent({ type: 'show', level: 'debug', message: metric })
			assert.equal(stderrChunks.length, 0, 'debug must be suppressed when console.level !== debug')

			const verbose = new IntentDispatcher({
				t: (k) => k,
				console: { level: 'debug', info: () => {}, warn: () => {}, error: () => {} },
				render: async () => {},
			})
			await verbose.showIntent({ type: 'show', level: 'debug', message: metric })
			assert.equal(stderrChunks.length, 1)
			assert.ok(stderrChunks[0].includes('input'))
			assert.ok(stderrChunks[0].includes('12.4kT'))
			assert.equal(stdoutChunks.length, 0, 'stdout must remain clean')
		} finally {
			process.stderr.write = origStderr
			process.stdout.write = origStdout
		}
	})
})

describe('v3.3.0 Contract: Phase 4 — StrategyListModel --verbose', () => {
	it('reports local .agent/strategy.json source and extension guide when --verbose is true', async () => {
		const { StrategyListModel, AiStrategyModel } = await import(
			'../../../../src/domain/strategy/AiStrategyModel.js'
		)
		const db = new DB({
			predefined: [
				['.agent/strategy.json', { cascadeQueue: ['model1@cerebras'], budgetLimitUsd: 1.0 }],
			],
		})
		await db.connect()

		const t = (key, params = {}) =>
			String(key).replace(/\{\$(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{$${k}}`))
		const app = new StrategyListModel({ verbose: true }, { db, t })
		const events = []
		const gen = app.run()
		while (true) {
			const { value, done } = await gen.next()
			if (value) events.push(value)
			if (done) break
		}

		const messages = events.filter((e) => e.type === 'show').map((e) => String(e.message))
		const res = events.find((e) => e.type === 'result')

		assert.ok(messages.some((m) => m.includes(AiStrategyModel.UI.loaded) || m.includes('.agent/strategy.json')))
		assert.ok(messages.some((m) => m.includes('strategy add')))
		assert.ok(
			messages.some((m) => m.includes('cascadeQueue')),
			`Expected guide fields in messages: ${JSON.stringify(messages)}`
		)
		assert.equal(res.data.isLocal, true)
		assert.equal(res.data.source, '.agent/strategy.json')
	})

	it('reports global defaults when no local .agent/strategy.json exists and --verbose is true', async () => {
		const { StrategyListModel, AiStrategyModel } = await import(
			'../../../../src/domain/strategy/AiStrategyModel.js'
		)
		const db = new DB()
		await db.connect()

		const t = (key, params = {}) =>
			String(key).replace(/\{\$(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{$${k}}`))
		const app = new StrategyListModel({ verbose: true }, { db, t })
		const events = []
		const gen = app.run()
		while (true) {
			const { value, done } = await gen.next()
			if (value) events.push(value)
			if (done) break
		}

		const messages = events.filter((e) => e.type === 'show').map((e) => String(e.message))
		const res = events.find((e) => e.type === 'result')

		assert.ok(messages.some((m) => m.includes(AiStrategyModel.UI.loadedGlobal)))
		assert.equal(res.data.isLocal, false)
		assert.equal(res.data.source, 'defaults')
	})
})

describe('v3.3.0 Contract: Lazy ai.refreshModels() (No Network on CLI Startup)', () => {
	it('bin/llimo.js does not call ai.refreshModels() eagerly on startup', async () => {
		const binContent = await readFile(resolve(APP_ROOT, 'bin/llimo.js'), 'utf8')
		assert.equal(
			binContent.includes('refreshModels'),
			false,
			'bin/llimo.js must not call ai.refreshModels() on startup'
		)
	})

	it('SessionStreamLoop lazily calls ai.refreshModels() once during processInput', async () => {
		const { processInput } = await import('../../../../src/domain/app/chat/SessionStreamLoop.js')

		let refreshCalls = 0
		const ai = {
			refreshModels: async () => {
				refreshCalls++
			},
			findModel: () => ({ id: 'm1', provider: 'cerebras' }),
			streamText: async () => ({
				textStream: (async function* () {
					yield 'ok'
				})(),
				usage: Promise.resolve({ promptTokens: 1, completionTokens: 1 }),
			}),
		}

		const db = new DB({
			predefined: [
				['.agent/strategy.json', { cascadeQueue: ['m1@cerebras'], retryCount: 0, failoverLimit: 0 }],
			],
		})
		await db.connect()

		const session = {
			input: 'hello',
			injectedFiles: new Map(),
			_currentDb: db,
			_: { db, ai, t: (k) => k },
			logTrace: async () => {},
			packInput: async (x) => x,
		}
		const ctx = { messages: [], agentIterations: 0 }
		const UI = {
			injected_files_summary: 'injected',
			session_logs_saved: 'saved',
			no_strategic_cascade: 'empty',
		}

		const gen = processInput(session, ctx, UI, {})
		// Advance until first network/stream yield or completion
		for await (const _ of gen) {
			if (refreshCalls > 0) break
		}

		assert.equal(refreshCalls, 1, 'ai.refreshModels() must be called lazily during processInput')
		assert.equal(ai._modelsRefreshed, true)
	})
})
