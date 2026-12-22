import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { ChatSelectModel, ChatShowModel, ChatExportModel } from './ChatHistoryCommands.js'
import { ChatSessionModel } from '../ChatSessionModel.js'
import { LlimoApp } from '../LlimoApp.js'

/**
 * Runs an async generator, answering `ask` intents from a queue.
 * @param {AsyncGenerator} gen
 * @param {Array<any>} [answers]
 */
async function collectIntents(gen, answers = []) {
	const intents = []
	let nextVal = undefined
	while (true) {
		const step = await gen.next(nextVal)
		if (step.done) return { intents, result: step.value }
		intents.push(step.value)
		nextVal = step.value?.type === 'ask' ? answers.shift() : undefined
	}
}

/**
 * Creates an in-memory DB with `@chat` and `@local` mounts for testing.
 * @param {Record<string, Array<{ role: string, content: string }>>} sessions
 * @param {Record<string, any>} [current]
 */
function createMemoryDb(sessions = {}, current = null) {
	const docs = new Map()
	const savedFiles = new Map()
	if (current) docs.set('@local/current', current)

	const chatDb = {
		async *readDir() {
			for (const id of Object.keys(sessions)) {
				yield { name: id, path: id, isDirectory: true }
			}
		},
		async loadDocument(key) {
			const [id, file] = key.split('/')
			if (file === 'messages.jsonl' && sessions[id]) return sessions[id]
			return null
		},
	}

	const db = new DB()
	db.mounts.set('@chat', /** @type {any} */ (chatDb))
	const origLoad = db.loadDocument.bind(db)
	db.loadDocument = async (key) => {
		if (docs.has(key)) return docs.get(key)
		return origLoad(key)
	}
	db.saveDocument = async (key, data) => {
		docs.set(key, data)
		return true
	}
	db.saveFile = async (filePath, content) => {
		savedFiles.set(filePath, content)
		return true
	}
	return { db, docs, savedFiles }
}

const SAMPLE_SESSIONS = {
	'alpha-1001': [
		{ role: 'system', content: 'System rules' },
		{ role: 'user', content: 'First prompt' },
		{ role: 'assistant', content: 'First reply' },
		{ role: 'user', content: 'Second prompt' },
		{ role: 'assistant', content: 'Second reply' },
	],
	'alpha-1002': [
		{ role: 'user', content: 'Hello from 1002' },
	],
	'beta-2001': [
		{ role: 'user', content: 'Hello from beta' },
	],
}

describe('ChatHistoryCommands', () => {
	const t = (tpl, vars = {}) => String(tpl).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))

	it('select auto-picks single partial match and saves to @local/current', async () => {
		const { db, docs } = createMemoryDb(SAMPLE_SESSIONS)
		const cmd = new ChatSelectModel({ partialId: 'beta' }, { db, t })
		const { result } = await collectIntents(cmd.run())
		assert.equal(result.data.status, 'ok')
		assert.equal(result.data.id, 'beta-2001')
		assert.equal(docs.get('@local/current').id, 'beta-2001')
	})

	it('select asks interactively when multiple sessions match partialId', async () => {
		const { db, docs } = createMemoryDb(SAMPLE_SESSIONS)
		const cmd = new ChatSelectModel({ partialId: 'alpha' }, { db, t })
		const { intents, result } = await collectIntents(cmd.run(), [{ value: 'alpha-1002' }])
		const askIntent = intents.find((i) => i.type === 'ask')
		assert.ok(askIntent)
		assert.equal((askIntent.schema?.options || askIntent.options).length, 2)
		assert.equal(result.data.id, 'alpha-1002')
		assert.equal(docs.get('@local/current').id, 'alpha-1002')
	})

	it('select returns error when 0 sessions match partialId', async () => {
		const { db } = createMemoryDb(SAMPLE_SESSIONS)
		const cmd = new ChatSelectModel({ partialId: 'missing' }, { db, t })
		const { intents, result } = await collectIntents(cmd.run())
		assert.equal(result.data.status, 'error')
		assert.ok(intents.some((i) => i.type === 'show' && i.level === 'error'))
	})

	it('select asks from all sessions when no partialId is passed', async () => {
		const { db, docs } = createMemoryDb(SAMPLE_SESSIONS)
		const cmd = new ChatSelectModel({}, { db, t })
		const { intents, result } = await collectIntents(cmd.run(), [{ value: 'beta-2001' }])
		const askIntent = intents.find((i) => i.type === 'ask')
		assert.equal((askIntent.schema?.options || askIntent.options).length, 3)
		assert.equal(result.data.id, 'beta-2001')
		assert.equal(docs.get('@local/current').id, 'beta-2001')
	})

	it('show uses @local/current and filters messages with --msg slice', async () => {
		const { db } = createMemoryDb(SAMPLE_SESSIONS, { id: 'alpha-1001' })
		const cmd = new ChatShowModel({ msg: '-1' }, { db, t })
		const { intents, result } = await collectIntents(cmd.run())
		assert.equal(result.data.status, 'ok')
		assert.equal(result.data.count, 1)
		assert.equal(result.data.messages[0].index, 4)
		assert.ok(intents.some((i) => i.type === 'show' && String(i.message || i.content || '').includes('#4 (assistant)')))
	})

	it('export writes Markdown to --out file when provided', async () => {
		const { db, savedFiles } = createMemoryDb(SAMPLE_SESSIONS)
		const cmd = new ChatExportModel({ sessionId: 'alpha-1001', msg: '1..2', out: 'out.md' }, { db, t })
		const { result } = await collectIntents(cmd.run())
		assert.equal(result.data.status, 'ok')
		assert.equal(result.data.count, 2)
		const saved = savedFiles.get('out.md')
		assert.ok(saved.includes('## #1 — user'))
		assert.ok(saved.includes('## #2 — assistant'))
		assert.ok(!saved.includes('## #3'))
	})

	it('export prints Markdown via show when --out is omitted', async () => {
		const { db } = createMemoryDb(SAMPLE_SESSIONS, { id: 'alpha-1001' })
		const cmd = new ChatExportModel({ msg: '2' }, { db, t })
		const { intents, result } = await collectIntents(cmd.run())
		assert.equal(result.data.status, 'ok')
		assert.equal(result.data.count, 1)
		assert.ok(intents.some((i) => i.type === 'show' && String(i.message || i.content || '').includes('First reply')))
	})

	it('routes llimo3 chat select|show|export through LlimoApp and ChatSessionModel', async () => {
		const { db, docs, savedFiles } = createMemoryDb(SAMPLE_SESSIONS)
		const selectApp = new LlimoApp({ command: 'chat select beta' }, { db, t })
		assert.ok(selectApp.command instanceof ChatSessionModel)
		assert.ok(selectApp.command._historyCommand instanceof ChatSelectModel)
		await collectIntents(selectApp.run())
		assert.equal(docs.get('@local/current').id, 'beta-2001')

		const showApp = new LlimoApp({ command: 'chat show --msg -1' }, { db, t })
		const showRes = await collectIntents(showApp.run())
		assert.equal(showRes.result.data.id, 'beta-2001')
		assert.equal(showRes.result.data.count, 1)

		const exportApp = new LlimoApp({ command: 'chat export alpha-1001 --msg 2..3 --out chat.md' }, { db, t })
		const exportRes = await collectIntents(exportApp.run())
		assert.equal(exportRes.result.data.count, 2)
		assert.ok(savedFiles.get('chat.md').includes('## #2 — assistant'))
	})
})
