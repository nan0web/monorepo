import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { ChatSessionModel } from '../../../../src/domain/app/ChatSessionModel.js'
import { processInput } from '../../../../src/domain/app/chat/SessionStreamLoop.js'
import { processFileChanges } from '../../../../src/domain/app/chat/FileChangeProcessor.js'

describe('Release v3.4.2 Contract', () => {
	it('emits prompt_details as progress and trying_model as show', async () => {
		const db = new DB()
		const localDb = new DB({
			predefined: [['.agent/strategy', { cascadeQueue: ['gpt-oss-120b@cerebras'], skipValidate: true }]],
		})
		const chatDb = new DB({ predefined: [] })
		db.mount('', localDb)
		db.mount('@local', localDb)
		db.mount('@chat', chatDb)
		await db.connect()
		await localDb.connect()
		await chatDb.connect()

		const ai = {
			models: new Map([
				[
					'gpt-oss-120b@cerebras',
					{
						id: 'gpt-oss-120b@cerebras',
						context_length: 32000,
						pricing: { calc: () => 0.001234 },
					},
				],
			]),
			findModel(id) { return this.models.get(id) },
			async refreshModels() {},
			async streamText() {
				return {
					textStream: (async function* () {
						yield '---boundary:a.txt---\nhi\n---boundary---'
					})(),
					usage: Promise.resolve({ promptTokens: 10, completionTokens: 5 }),
				}
			},
		}
		const session = {
			id: 's1',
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

		assert.ok(events.some((e) => e.type === 'progress' && e.message.startsWith('Prompt:')))
		assert.ok(events.some((e) => e.type === 'show' && e.message.includes('gpt-oss-120b@cerebras ~ $0.001234')))
	})

	it('formats files_to_save items with "- " prefix', async () => {
		const db = new DB()
		await db.connect()
		const session = {
			_: { t: (k) => k, os: { exists: async () => false }, db },
			autoVerify: true,
			async logTrace() {},
		}
		const events = []
		const parsed = { files: [{ filename: 'bin/check-package.sh', content: '#!/bin/sh\necho ok\n' }] }
		for await (const intent of processFileChanges(session, parsed, ChatSessionModel.UI)) {
			events.push(intent)
		}
		assert.ok(events.some((e) => e.type === 'show' && e.message === '- bin/check-package.sh'))
	})

	it('skips verification menu when package.json does not exist', async () => {
		const db = new DB()
		const localDb = new DB({ predefined: [] })
		const chatDb = new DB({ predefined: [] })
		db.mount('', localDb)
		db.mount('@local', localDb)
		db.mount('@chat', chatDb)
		await db.connect()
		await localDb.connect()
		await chatDb.connect()

		const session = new ChatSessionModel(
			{},
			{
				db,
				ai: { models: new Map(), async streamText() {} },
				os: { exists: async () => false },
				t: (k) => k,
			}
		)
		const events = []
		for await (const intent of session.runVerificationMenu()) {
			events.push(intent)
		}
		assert.equal(events.length, 0)
	})

	it('filters verification menu options by scripts present in package.json', async () => {
		const db = new DB()
		const localDb = new DB({ predefined: [] })
		const chatDb = new DB({ predefined: [] })
		db.mount('', localDb)
		db.mount('@local', localDb)
		db.mount('@chat', chatDb)
		await db.connect()
		await localDb.connect()
		await chatDb.connect()

		const session = new ChatSessionModel(
			{},
			{
				db,
				ai: { models: new Map(), async streamText() {} },
				os: {
					exists: async (p) => p === 'package.json',
					readFile: async () => JSON.stringify({ scripts: { test: 'node --test' } }),
				},
				t: (k) => k,
			}
		)
		const gen = session.runVerificationMenu()
		const first = await gen.next()
		assert.equal(first.value?.type, 'ask')
		const values = (first.value.schema?.options || first.value.options).map((o) => o.value)
		assert.deepEqual(values, ['test', 'continue'])
		await gen.next({ value: 'continue', cancelled: false })
	})
})
