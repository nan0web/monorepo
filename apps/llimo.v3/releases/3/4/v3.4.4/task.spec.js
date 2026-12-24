import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { ChatSessionModel } from '../../../../src/domain/app/ChatSessionModel.js'
import { LlimoApp } from '../../../../src/domain/app/LlimoApp.js'
import { processInput } from '../../../../src/domain/app/chat/SessionStreamLoop.js'
import { StrategyEditModel, AiStrategyModel } from '../../../../src/domain/strategy/AiStrategyModel.js'
import { isReadOnlyDiscovery } from '../../../../src/domain/app/commands/ValidateCommand.js'

describe('Release v3.4.4 Contract', () => {
	it('enables verbose by default on ChatSessionModel', () => {
		const session = new ChatSessionModel({}, {})
		assert.equal(session.verbose, true)
	})

	it('displays tree indentation for model attempts and retries', async () => {
		const db = new DB()
		const localDb = new DB({
			predefined: [['.agent/strategy', { cascadeQueue: ['m1@p1'], skipValidate: false, hallucinationAction: 'retry_then_fallback', hallucinationMaxRetries: 1 }]],
		})
		const chatDb = new DB({ predefined: [] })
		db.mount('', localDb)
		db.mount('@local', localDb)
		db.mount('@chat', chatDb)
		await db.connect()
		await localDb.connect()
		await chatDb.connect()

		let call = 0
		const ai = {
			models: new Map([['m1@p1', { id: 'm1@p1', context_length: 32000 }]]),
			findModel(id) { return this.models.get(id) },
			async refreshModels() {},
			async streamText() {
				call++
				return {
					textStream: (async function* () {
						if (call === 1) yield '---boundary:a.txt---\nhi\n---boundary---'
						else yield '---boundary:a.txt---\nhi\n---boundary---\n---boundary:@validate---\na.txt\n---boundary---'
					})(),
					usage: Promise.resolve({ promptTokens: 10, completionTokens: 5 }),
				}
			},
		}
		const session = {
			id: 's-tree',
			input: 'hello',
			_: { db, ai, t: (k, vars) => (vars ? k.replace(/\{(\w+)\}/g, (_, n) => vars[n] ?? '') : k) },
			_currentDb: chatDb,
			injectedFiles: new Map(),
			async logTrace() {},
			async packInput(v) { return v },
			async buildSystemPrompt() { return 'sys' },
		}
		const events = []
		const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0, singleShot: true }
		for await (const intent of processInput(session, ctx, ChatSessionModel.UI, {})) {
			events.push(intent)
		}

		const modelLines = events.filter((e) => e.type === 'show' && e.message.includes('m1@p1')).map((e) => e.message)
		assert.equal(modelLines[0], '◆ m1@p1')
		assert.equal(modelLines[1], '  ↳ m1@p1')
	})

	it('allows interactive select-based editing in StrategyEditModel', async () => {
		const db = new DB({
			predefined: [['.agent/strategy', { cascadeQueue: ['a@p1', 'b@p2'], skipValidate: false }]],
		})
		await db.connect()

		const ai = { models: new Map([['a@p1', {}], ['b@p2', {}], ['c@p3', {}]]) }
		const editor = new StrategyEditModel({}, {
			db,
			ai,
			t: (k, vars) => (vars ? k.replace(/\{(\w+)\}/g, (_, n) => vars[n] ?? '') : k),
		})

		const answers = [
			{ value: 'item:1', cancelled: false },
			{ value: 'up', cancelled: false },
			{ value: 'add', cancelled: false },
			{ value: 'c@p3', cancelled: false },
			{ value: 'toggleSkip', cancelled: false },
			{ value: 'save', cancelled: false },
		]
		const events = []
		const gen = editor.run()
		let nextVal
		while (true) {
			const { value, done } = await gen.next(nextVal)
			if (value) {
				events.push(value)
				if (value.type === 'ask') nextVal = answers.shift()
			}
			if (done) break
		}

		assert.ok(events.some((e) => e.type === 'show' && e.message.startsWith('Config file:')))
		const saved = await db.fetch('.agent/strategy')
		assert.deepEqual(saved.cascadeQueue, ['b@p2', 'a@p1', 'c@p3'])
		assert.equal(saved.skipValidate, true)
	})

	it('wires ai models into ModelsModel via modelProvider in LlimoApp', async () => {
		const db = new DB()
		await db.connect()
		const ai = {
			models: new Map([
				['openai/gpt-5.4-nano@openrouter', { id: 'openai/gpt-5.4-nano', provider: 'openrouter', context_length: 128000 }],
			]),
			async refreshModels() {},
		}
		const app = new LlimoApp({ command: 'models' }, { db, ai, t: (k) => k })
		// @ts-ignore — simulate subcommand instantiation
		app.command = new (LlimoApp.command.options[1])({ filter: '*nano*', format: 'json' }, { db, ai, t: (k) => k })
		const events = []
		for await (const intent of app.run()) {
			events.push(intent)
		}
		const res = events.find((e) => e.type === 'result')
		assert.ok(res)
		assert.equal(res.data.length, 1)
		assert.equal(res.data[0].id, 'openai/gpt-5.4-nano')
	})

	it('wires AI instances that expose getModelsMap() (without .models) into ModelsModel', async () => {
		const db = new DB()
		await db.connect()
		const modelMap = new Map([
			['openai/gpt-5.4-nano@openrouter', { id: 'openai/gpt-5.4-nano', provider: 'openrouter', context_length: 128000 }],
		])
		const ai = {
			getModelsMap() { return modelMap },
			async refreshModels() {},
		}
		const app = new LlimoApp({ command: 'models' }, { db, ai, t: (k) => k })
		// @ts-ignore — simulate subcommand instantiation
		app.command = new (LlimoApp.command.options[1])({ format: 'json' }, { db, ai, t: (k) => k })
		const events = []
		for await (const intent of app.run()) {
			events.push(intent)
		}
		const res = events.find((e) => e.type === 'result')
		assert.ok(res)
		assert.equal(res.data.length, 1)
		assert.equal(res.data[0].id, 'openai/gpt-5.4-nano')
	})

	it('refreshes models when ai.getModelsMap() is empty even if models-refresh timestamp is fresh', async () => {
		const db = new DB()
		const localDb = new DB({
			predefined: [
				['.agent/strategy', { cascadeQueue: ['m1@p1'], skipValidate: false }],
				['models-refresh', { updatedAt: Date.now() }],
			],
		})
		const chatDb = new DB({ predefined: [] })
		db.mount('', localDb)
		db.mount('~', localDb)
		db.mount('@chat', chatDb)
		await db.connect()
		await localDb.connect()
		await chatDb.connect()

		let refreshed = 0
		const modelMap = new Map()
		const ai = {
			getModelsMap() { return modelMap },
			findModel(id) { return modelMap.get(id) },
			async refreshModels() {
				refreshed++
				modelMap.set('m1@p1', {
					id: 'm1@p1',
					provider: 'p1',
					context_length: 32000,
					pricing: { calc: () => 0.001234 },
				})
			},
			async streamText() {
				return {
					textStream: (async function* () {
						yield '---boundary:a.txt---\nhi\n---boundary---\n---boundary:@validate---\na.txt\n---boundary---'
					})(),
					usage: Promise.resolve({ promptTokens: 100, completionTokens: 20 }),
				}
			},
		}
		const session = {
			id: 's-refresh',
			input: 'hi',
			_: { db, ai, t: (k, vars) => (vars ? k.replace(/\{(\w+)\}/g, (_, n) => vars[n] ?? '') : k) },
			_currentDb: chatDb,
			injectedFiles: new Map(),
			async logTrace() {},
			async packInput(v) { return v },
			async buildSystemPrompt() { return 'sys' },
		}
		const events = []
		const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0, singleShot: true }
		for await (const intent of processInput(session, ctx, ChatSessionModel.UI, {})) {
			events.push(intent)
		}
		assert.equal(refreshed, 1)
		assert.ok(events.some((e) => e.type === 'show' && String(e.message).includes('0.001234')))
	})

	it('allows read-only discovery commands without blocking on @validate mismatch', async () => {
		assert.equal(isReadOnlyDiscovery([{ filename: '@get', content: 'a.js' }]), true)
		assert.equal(isReadOnlyDiscovery([{ filename: '@ls', content: 'bin' }, { filename: '@validate', content: 'bin/' }]), true)
		assert.equal(isReadOnlyDiscovery([{ filename: '@get', content: 'a.js' }, { filename: 'a.js', content: 'x' }]), false)

		const db = new DB()
		const localDb = new DB({
			predefined: [['.agent/strategy', { cascadeQueue: ['m1@p1'], skipValidate: false, hallucinationAction: 'retry_then_fallback', hallucinationMaxRetries: 1 }]],
		})
		const chatDb = new DB({ predefined: [] })
		db.mount('', localDb)
		db.mount('@chat', chatDb)
		await db.connect()
		await localDb.connect()
		await chatDb.connect()

		let calls = 0
		const ai = {
			getModelsMap() { return new Map([['m1@p1', { id: 'm1@p1', provider: 'p1', context_length: 32000 }]]) },
			findModel(id) { return this.getModelsMap().get(id) },
			async refreshModels() {},
			async streamText() {
				calls++
				return {
					textStream: (async function* () {
						yield '---boundary:@get---\nbin/check-package.sh\n---boundary---'
					})(),
					usage: Promise.resolve({ promptTokens: 50, completionTokens: 10 }),
				}
			},
		}
		const session = {
			id: 's-ro',
			input: 'check',
			_: { db, ai, t: (k, vars) => (vars ? k.replace(/\{(\w+)\}/g, (_, n) => vars[n] ?? '') : k) },
			_currentDb: chatDb,
			injectedFiles: new Map(),
			async logTrace() {},
			async packInput(v) { return v },
			async buildSystemPrompt() { return 'sys' },
		}
		const events = []
		const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0, singleShot: true }
		for await (const intent of processInput(session, ctx, ChatSessionModel.UI, {})) {
			events.push(intent)
		}
		assert.equal(calls, 1)
		assert.ok(!events.some((e) => e.type === 'show' && String(e.message).includes('All models')))
	})

	it('provides updated default cascadeQueue and cheap/private strategy presets', () => {
		const def = AiStrategyModel.cascadeQueue.default
		assert.ok(def.includes('zai-glm-4.7@cerebras'))
		assert.ok(!def.includes('glm-4.7@cerebras'))
		assert.ok(!def.includes('llama3.1-8b@cerebras'))
		assert.deepEqual(AiStrategyModel.presets.private, [
			'Qwen/Qwen4-35B-A3B@hetzner',
			'zai-org/GLM-5.3@hetzner',
		])
		assert.deepEqual(AiStrategyModel.presets.cheap, [
			'deepseek/deepseek-v4.1-flash-1214@openrouter',
			'Qwen/Qwen4-35B-A3B@hetzner',
			'openai/gpt-6-luna@openrouter',
			'zai-org/GLM-5.3@hetzner',
		])
	})
})
