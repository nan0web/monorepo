import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import DB from '@nan0web/db'
import DBFS from '@nan0web/db-fs'
import IntentDispatcher from '../../../../../../packages/ui-cli/src/ui/core/IntentDispatcher.js'
import InputAdapter, { filterTableChoices } from '../../../../../../packages/ui-cli/src/ui/core/InputAdapter.js'
import { StatsLogger } from '../../../../src/utils/StatsLogger.js'
import { LlimoApp, aggregateLocalStats } from '../../../../src/domain/app/LlimoApp.js'
import { AiStrategyModel, StrategyListModel, StrategyEditModel } from '../../../../src/domain/strategy/AiStrategyModel.js'
import { StrictBoundaryInterpreter } from '../../../../src/utils/StrictBoundaryInterpreter.js'
import { processRequests } from '../../../../src/domain/app/chat/SessionStreamLoop.js'
import { ChatShowModel } from '../../../../src/domain/app/chat/ChatHistoryCommands.js'

async function collectGenerator(gen) {
	const events = []
	let finalResult = null
	while (true) {
		const { value, done } = await gen.next()
		if (value !== undefined) {
			events.push(value)
			if (value?.type === 'result') finalResult = value
		}
		if (done) {
			if (value !== undefined && value?.type === 'result') finalResult = value
			break
		}
	}
	return { events, finalResult }
}

describe('Release v3.6.1 Contract', () => {
	it('logs cachedTokens in StatsLogger.log and aggregates total: { input, output, cached } without totalTokens', async () => {
		const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'llimo-v361-stats-'))
		try {
			await StatsLogger.log({
				modelId: 'qwen-test',
				provider: 'hetzner',
				inputTokens: 120,
				outputTokens: 30,
				cachedTokens: 45,
				speed: 50,
				taskDuration: 3,
				cost: 0.001,
			}, tmpDir)

			const records = await StatsLogger.readAll(tmpDir)
			assert.equal(records.length, 1)
			assert.equal(records[0].cachedTokens, 45)

			const stats = aggregateLocalStats([
				...records,
				{ modelId: 'qwen-test', provider: 'hetzner', inputTokens: 80, outputTokens: 20, cachedTokens: 15, speed: 60, cost: 0.002 },
			])
			const entry = stats.get('qwen-test@hetzner')
			assert.ok(entry)
			assert.equal('totalTokens' in entry, false, 'totalTokens must be removed')
			assert.deepEqual(entry.total, { input: 200, output: 50, cached: 60 })
		} finally {
			await fs.rm(tmpDir, { recursive: true, force: true })
		}
	})

	it('renders Table with model metrics in StrategyListModel.run() and returns queueDetails with total: { input, output, cached }', async () => {
		const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'llimo-v361-strategy-'))
		try {
			await StatsLogger.log({
				modelId: 'qwen-test',
				provider: 'hetzner',
				inputTokens: 100,
				outputTokens: 40,
				cachedTokens: 25,
				speed: 45,
				taskDuration: 2,
				cost: 0.001,
				hallucinationRate: 0.1,
			}, tmpDir)

			const db = new DB({
				predefined: [
					['.agent/strategy', {
						cascadeQueue: ['qwen-test@hetzner', 'unknown-model@openrouter'],
						budgetLimitUsd: 2,
						timeoutMs: 60000,
						failoverLimit: 3,
						retryCount: 1,
						fallbackCodes: ['429'],
						concurrencyLimit: 1,
						cachingMode: 'persist',
					}],
				],
			})
			await db.connect()

			const ai = {
				getModelsMap() {
					return new Map([
						['qwen-test@hetzner', {
							id: 'qwen-test',
							provider: 'hetzner',
							context_length: 32768,
							pricing: { prompt: 0, completion: 0, input_cache_read: 0, speed: 54 },
						}],
					])
				},
			}

			const listModel = new StrategyListModel({}, { db, ai, t: (k) => k, statsBaseDir: tmpDir })
			const { events, finalResult } = await collectGenerator(listModel.run())

			const table = events.find((e) => e?.type === 'render' && e?.component === 'Table')
			assert.ok(table, 'expected Table render intent in StrategyListModel.run()')
			assert.deepEqual(table.props.columns, [
				'#',
				'PROVIDER',
				'MODEL',
				'CONTEXT',
				'IN $1/M',
				'OUT $1/M',
				'CACHE $1/M',
				'SPEED T/s',
				'LOCAL',
				'PRIV',
			])
			assert.equal(table.props.data.length, 2)
			assert.equal(table.props.data[0]['#'], '1')
			assert.equal(table.props.data[0].PROVIDER, 'hetzner')
			assert.equal(table.props.data[0].MODEL, 'qwen-test')
			assert.equal(table.props.data[0].CONTEXT, '32,768')
			assert.equal(table.props.data[0]['IN $1/M'], 'free')
			assert.equal(table.props.data[0]['SPEED T/s'], '54')
			assert.equal(table.props.data[0].LOCAL, '1c/10%')
			assert.equal(table.props.data[0].PRIV, '9')

			assert.ok(Array.isArray(finalResult?.data?.queueDetails), 'expected queueDetails array in result')
			assert.deepEqual(finalResult.data.queueDetails[0].local.total, { input: 100, output: 40, cached: 25 })
		} finally {
			await fs.rm(tmpDir, { recursive: true, force: true })
		}
	})

	it('returns targetDb from AiStrategyModel.loadWithSource and persists strategy in .nan0 format on disk', async () => {
		const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'llimo-v361-save-'))
		try {
			const subDir = path.join(tmpRoot, 'nested', 'app')
			await fs.mkdir(path.join(tmpRoot, '.agent'), { recursive: true })
			await fs.mkdir(subDir, { recursive: true })
			await fs.writeFile(
				path.join(tmpRoot, '.agent', 'strategy.nan0'),
				'cascadeQueue:\n  - old-model@openrouter\nbudgetLimitUsd: 2\n',
				'utf8'
			)

			const db = new DBFS({ cwd: subDir, root: '' })
			await db.connect()

			const loaded = await AiStrategyModel.loadWithSource(db)
			assert.ok(loaded.targetDb, 'loadWithSource must return targetDb')
			assert.equal(loaded.isLocal, true)

			loaded.strategy.cascadeQueue = ['new-model@hetzner']
			await loaded.strategy.saveToDb(loaded.targetDb)

			const rawSaved = await fs.readFile(path.join(tmpRoot, '.agent', 'strategy.nan0'), 'utf8')
			assert.ok(!rawSaved.trim().startsWith('{'), 'strategy.nan0 must be saved in .nan0 format, not JSON')
			assert.ok(rawSaved.includes('new-model@hetzner'), 'strategy.nan0 on disk must contain updated queue')
		} finally {
			await fs.rm(tmpRoot, { recursive: true, force: true })
		}
	})

	it('refreshes models when empty in StrategyEditModel.pickModel and asks via table-select', async () => {
		let refreshed = false
		const modelsMap = new Map()
		const ai = {
			getModelsMap: () => modelsMap,
			async refreshModels() {
				refreshed = true
				modelsMap.set('qwen-test@hetzner', {
					id: 'qwen-test',
					provider: 'hetzner',
					context_length: 32768,
					pricing: { prompt: 0, completion: 0, input_cache_read: 0, speed: 54 },
				})
			},
		}

		const editModel = new StrategyEditModel({}, { t: (k) => k })
		const gen = editModel.pickModel(ai, [])
		const first = await gen.next()
		assert.equal(refreshed, true, 'pickModel should call ai.refreshModels() when map is empty')
		assert.equal(first.value?.type, 'ask')
		assert.equal(first.value?.schema?.hint, 'table-select')
		assert.ok(Array.isArray(first.value?.schema?.columns), 'table-select schema must include columns')
		assert.ok(Array.isArray(first.value?.schema?.options), 'table-select schema must include options')

		const done = await gen.next({ value: 'qwen-test@hetzner', cancelled: false })
		assert.equal(done.done, true)
		assert.equal(done.value, 'qwen-test@hetzner')
	})

	it('dispatches hint: table-select in IntentDispatcher to adapter.requestTableSelect', async () => {
		let calledWith = null
		const adapter = {
			t: (k) => k,
			activeProgresses: new Map(),
			async requestTableSelect(cfg) {
				calledWith = cfg
				return { value: 'qwen-test@hetzner', cancelled: false }
			},
		}
		const dispatcher = new IntentDispatcher(/** @type {any} */ (adapter))
		const res = await dispatcher.askIntent({
			type: 'ask',
			field: 'model',
			schema: {
				help: 'Select model@provider:',
				hint: 'table-select',
				columns: [{ key: 'MODEL', label: 'MODEL' }],
				options: [{ MODEL: 'qwen-test', value: 'qwen-test@hetzner' }],
			},
		})
		assert.ok(calledWith, 'requestTableSelect should be invoked')
		assert.equal(calledWith.hint, undefined, 'structural hint table-select should be stripped')
		assert.deepEqual(res, { value: 'qwen-test@hetzner', cancelled: false })
	})

	it('StrategyEditModel.run() displays model metrics, boolean checkboxes, and all strategy fields', async () => {
		const db = new DB({
			predefined: [
				['.agent/strategy', {
					cascadeQueue: ['qwen-test@hetzner'],
					budgetLimitUsd: 2,
					timeoutMs: 60000,
					failoverLimit: 3,
					retryCount: 1,
					fallbackCodes: ['429'],
					concurrencyLimit: 1,
					cachingMode: 'persist',
					maxHallucinationRate: 0.05,
					hallucinationMaxRetries: 1,
					hallucinationAction: 'defer',
					skipValidate: false,
				}],
			],
		})
		await db.connect()
		const ai = {
			getModelsMap: () => new Map([
				['qwen-test@hetzner', {
					id: 'qwen-test',
					provider: 'hetzner',
					context_length: 32768,
					pricing: { prompt: 0, completion: 0, input_cache_read: 0, speed: 54 },
				}],
			]),
		}
		const editModel = new StrategyEditModel({}, { db, ai, t: (k) => k })
		const gen = editModel.run()
		await gen.next() // show configFile
		const menuAsk = await gen.next()
		const titles = (menuAsk.value?.schema?.options || []).map((o) => o.title)
		assert.ok(titles.some((t) => t.includes('qwen-test') && t.includes('32,768') && t.includes('free')), 'model option should include metrics')
		assert.ok(titles.some((t) => t.includes('☐ skipValidate')), 'boolean field should use checkbox icon')
		assert.ok(titles.some((t) => t.includes('budgetLimitUsd')), 'budgetLimitUsd should be editable')
		assert.ok(titles.some((t) => t.includes('timeoutMs')), 'timeoutMs should be editable')
		assert.ok(titles.some((t) => t.includes('cachingMode')), 'cachingMode should be editable')
		await gen.next({ value: 'cancel', cancelled: false })
	})

	it('StrategyEditModel.editItem() supports moving model directly to a target position', async () => {
		const editModel = new StrategyEditModel({}, { t: (k) => k })
		const strategy = new AiStrategyModel({ cascadeQueue: ['a@p', 'b@p', 'c@p'] })
		const gen = editModel.editItem(2, strategy, null)
		const actAsk = await gen.next()
		const moveOpt = actAsk.value?.schema?.options?.find((o) => o.value === 'move')
		assert.ok(moveOpt, 'editItem should offer move to position option')
		const posAsk = await gen.next({ value: 'move', cancelled: false })
		assert.equal(posAsk.value?.type, 'ask')
		const done = await gen.next({ value: '1', cancelled: false })
		assert.equal(done.done, true)
		assert.deepEqual(strategy.cascadeQueue, ['c@p', 'a@p', 'b@p'])
	})

	it('StrictBoundaryInterpreter.normalizeBoundaries converts em-dash and en-dash closing tags to ---boundary---', () => {
		const raw = [
			'---boundary:@ls---',
			'scripts',
			'---boundary—',
			'---boundary:@search---',
			'olx',
			'---boundary–',
		].join('\n')
		const parsed = StrictBoundaryInterpreter.parse(raw)
		assert.equal(parsed.isValid, true)
		assert.equal(parsed.files.length, 2)
		assert.deepEqual(parsed.files[0], { filename: '@ls', content: 'scripts', startLine: undefined, lineCount: undefined })
		assert.deepEqual(parsed.files[1], { filename: '@search', content: 'olx', startLine: undefined, lineCount: undefined })
	})

	it('processRequests does not silently finish when model returns only @validate after agent commands', async () => {
		const session = {
			id: 's1',
			input: '',
			savedFiles: [],
			commandsRegistry: new Map(),
			_: { t: (k) => k, os: {} },
			_currentDb: { saveDocument: async () => {}, saveFile: async () => {} },
			logTrace: async () => {},
		}
		const parsed = {
			isValid: true,
			files: [{ filename: '@validate', content: 'scripts/olx-scrape.js' }],
		}
		const ctx = { agentIterations: 1, singleShot: true, extraSystemMessages: [], seenCommands: new Set() }
		const UI = { executing_command: 'exec', command_succeeded: 'ok', confirm_execute_command: 'confirm', skipped_command: 'skip', command_failed: 'fail' }
		const gen = processRequests(session, parsed, [], ctx, UI)
		let step = await gen.next()
		while (!step.done) step = await gen.next()
		assert.equal(step.value, false, 'should continue dialog loop to request @answer instead of exiting silently')
		assert.ok(session.input.includes('@answer'), 'should prompt model for @answer')
	})

	it('ChatShowModel displays Session logs path and title from meta.nan0 before messages', async () => {
		const chatDb = new DB({
			predefined: [
				['sess-1/meta', { title: 'Test Session Title' }],
				['sess-1/messages.jsonl', [
					{ role: 'user', content: 'Hello', ts: '2026-12-24T10:00:00.000Z' },
					{ role: 'assistant', content: 'World', ts: '2026-12-24T10:01:00.000Z' },
				]],
			],
		})
		chatDb.location = (p) => `/tmp/chats/${p}`
		await chatDb.connect()
		const db = new DB()
		await db.connect()
		db.mount('@chat', chatDb)

		const showModel = new ChatShowModel({ sessionId: 'sess-1', msg: '1' }, {
			db,
			t: (k) => k,
			os: { isTTY: true },
		})
		const { events } = await collectGenerator(showModel.run())
		const shownText = events.filter((e) => e?.type === 'show').map((e) => String(e.value || e.message || '')).join('\n')
		assert.ok(shownText.includes('Session logs: /tmp/chats/sess-1'), `expected Session logs path, got: ${shownText}`)
		assert.ok(shownText.includes('🏷️ Test Session Title'), `expected title from meta.nan0, got: ${shownText}`)
	})

	it('AiStrategyModel.loadWithSource loads global ~/.agent/strategy.nan0 when no local strategy exists', async () => {
		const tmpHome = await fs.mkdtemp(path.join(os.tmpdir(), 'llimo-v361-home-'))
		const prevHome = process.env.HOME
		const prevNodeEnv = process.env.NODE_ENV
		try {
			await fs.mkdir(path.join(tmpHome, '.agent'), { recursive: true })
			await fs.writeFile(path.join(tmpHome, '.agent', 'strategy.nan0'), 'cascadeQueue:\n  - custom-global@openrouter\n', 'utf8')
			process.env.HOME = tmpHome
			delete process.env.NODE_ENV

			const emptyDb = new DB()
			await emptyDb.connect()
			const loaded = await AiStrategyModel.loadWithSource(emptyDb)
			assert.equal(loaded.isLocal, false)
			assert.deepEqual(loaded.strategy.cascadeQueue, ['custom-global@openrouter'])
		} finally {
			if (prevHome === undefined) delete process.env.HOME
			else process.env.HOME = prevHome
			if (prevNodeEnv !== undefined) process.env.NODE_ENV = prevNodeEnv
			await fs.rm(tmpHome, { recursive: true, force: true })
		}
	})

	it('filterTableChoices supports glob (*gpt*), single-char substring, and multi-token search across all columns', () => {
		const choices = [
			{ title: 'cerebras │ gpt-oss-120b', value: 'gpt-oss-120b@cerebras', searchText: 'cerebras gpt-oss-120b gpt-oss-120b@cerebras' },
			{ title: 'huggingface │ openai/gpt-oss-20b', value: 'openai/gpt-oss-20b@huggingface', searchText: 'huggingface openai/gpt-oss-20b' },
			{ title: 'hetzner │ zai-org/GLM-5.3', value: 'zai-org/GLM-5.3@hetzner', searchText: 'hetzner zai-org/GLM-5.3' },
			{ title: '← Back', value: '', isAction: true },
		]
		const globMatches = filterTableChoices('*gpt*', choices)
		assert.equal(globMatches.filter((c) => !c.isAction).length, 2)
		assert.ok(globMatches.some((c) => c.value === 'gpt-oss-120b@cerebras'))
		assert.ok(globMatches.some((c) => c.value === 'openai/gpt-oss-20b@huggingface'))

		const charMatches = filterTableChoices('g', choices)
		assert.equal(charMatches.filter((c) => !c.isAction).length, 3)

		const multiMatches = filterTableChoices('hetzner glm', choices)
		assert.deepEqual(multiMatches.filter((c) => !c.isAction).map((c) => c.value), ['zai-org/GLM-5.3@hetzner'])
		assert.ok(multiMatches.some((c) => c.isAction), 'action options remain accessible at the bottom')
	})

	it('StrategyEditModel.pickModel marks Custom model and Back options with isAction: true without table dashes', async () => {
		const editModel = new StrategyEditModel({}, { t: (k) => k })
		const ai = {
			getModelsMap: () => new Map([
				['qwen-test@hetzner', { id: 'qwen-test', provider: 'hetzner', context_length: 32768, pricing: { prompt: 0, completion: 0 } }],
			]),
		}
		const gen = editModel.pickModel(ai, [])
		const askEvent = await gen.next()
		const options = askEvent.value?.schema?.options || []
		const manualOpt = options.find((o) => o.value === '__manual__')
		const backOpt = options.find((o) => o.value === '')
		assert.equal(manualOpt?.isAction, true)
		assert.equal(backOpt?.isAction, true)
		assert.equal('PROVIDER' in manualOpt, false)
		assert.equal('PROVIDER' in backOpt, false)
		await gen.next({ value: '', cancelled: false })
	})
})
