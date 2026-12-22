import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { ChatSessionModel } from '../../../../src/domain/app/ChatSessionModel.js'

describe('Release v3.4.3 Contract', () => {
	it('continues from a specific user message index via --continue --from 1', async () => {
		const db = new DB()
		const localDb = new DB({
			predefined: [
				['.agent/strategy', { cascadeQueue: ['working-model'], skipValidate: true }],
				['current', { id: 'sess-1', date: '2026-05-28' }],
			],
		})
		const chatDb = new DB({ predefined: [] })
		const currentDb = new DB({
			predefined: [
				['messages.jsonl', [
					{ role: 'system', content: 'sys' },
					{ role: 'user', content: 'First prompt' },
					{ role: 'assistant', content: '---boundary:a.txt---\nold\n---boundary---' },
					{ role: 'user', content: 'Second prompt' },
					{ role: 'assistant', content: '---boundary:a.txt---\nsecond\n---boundary---' },
				]],
				['response.md', '---boundary:a.txt---\nsecond\n---boundary---'],
			],
		})
		db.mount('', localDb)
		db.mount('@local', localDb)
		db.mount('@chat', chatDb)
		db.mount('@current', currentDb)
		await db.connect()
		await localDb.connect()
		await chatDb.connect()
		await currentDb.connect()

		let capturedMessages = null
		const ai = {
			models: new Map([['working-model', { id: 'working-model', context_length: 32000 }]]),
			findModel(id) { return this.models.get(id) },
			async refreshModels() {},
			async streamText(_model, messages) {
				capturedMessages = messages.map((m) => ({ ...m }))
				return {
					textStream: (async function* () {
						yield '---boundary:a.txt---\nfresh\n---boundary---'
					})(),
					usage: Promise.resolve({ promptTokens: 10, completionTokens: 5 }),
				}
			},
		}

		const session = new ChatSessionModel(
			{ continue: true, from: 1 },
			{
				db,
				ai,
				os: { exists: async () => false },
				t: (k, vars) => (vars ? k.replace(/\{(\w+)\}/g, (_, n) => vars[n] ?? '') : k),
			}
		)

		const events = []
		const gen = session.run()
		let nextVal
		while (true) {
			const { value, done } = await gen.next(nextVal)
			if (value) {
				events.push(value)
				if (value.type === 'ask') {
					if (value.field === 'confirm') nextVal = { value: true, cancelled: false }
					else nextVal = { value: undefined, cancelled: true }
				}
			}
			if (done) break
		}

		assert.ok(events.some((e) => e.type === 'show' && e.message.includes('Continuing from message #1 (user)')))
		assert.ok(Array.isArray(capturedMessages))
		assert.equal(capturedMessages.filter((m) => m.role !== 'system').length, 1)
		assert.equal(capturedMessages.at(-1)?.content, 'First prompt')
		assert.equal(await db.loadDocument('a.txt'), 'fresh')
		assert.ok(!events.some((e) => e.type === 'ask' && e.field === 'select'))
	})

	it('lists messages and allows selecting where to continue via --messages', async () => {
		const db = new DB()
		const localDb = new DB({
			predefined: [
				['.agent/strategy', { cascadeQueue: ['working-model'], skipValidate: true }],
				['current', { id: 'sess-2', date: '2026-05-28' }],
			],
		})
		const chatDb = new DB({ predefined: [] })
		const currentDb = new DB({
			predefined: [
				['messages.jsonl', [
					{ role: 'system', content: 'sys' },
					{ role: 'user', content: 'Msg one' },
					{ role: 'assistant', content: 'Msg two' },
				]],
			],
		})
		db.mount('', localDb)
		db.mount('@local', localDb)
		db.mount('@chat', chatDb)
		db.mount('@current', currentDb)
		await db.connect()
		await localDb.connect()
		await chatDb.connect()
		await currentDb.connect()

		const session = new ChatSessionModel(
			{ continue: true, messages: true },
			{
				db,
				ai: { models: new Map(), async streamText() {} },
				os: { exists: async () => false },
				t: (k, vars) => (vars ? k.replace(/\{(\w+)\}/g, (_, n) => vars[n] ?? '') : k),
			}
		)

		const gen = session.run()
		const events = []
		let nextVal
		while (true) {
			const { value, done } = await gen.next(nextVal)
			if (value) {
				events.push(value)
				if (value.type === 'ask' && value.field === 'select') {
					const options = value.schema?.options || value.options
					assert.equal(options[0].title, '[1] user: Msg one')
					assert.equal(options[1].title, '[2] assistant: Msg two')
					nextVal = { value: 2, cancelled: false }
				} else if (value.type === 'ask') {
					nextVal = { value: undefined, cancelled: true }
				}
			}
			if (done) break
		}

		assert.ok(events.some((e) => e.type === 'show' && e.message.includes('Continuing from message #2 (assistant)')))
	})
})
