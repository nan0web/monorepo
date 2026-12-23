import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import {
	ChatSelectModel,
	ChatShowModel,
	ChatExportModel,
	extractFirstUserWords,
	formatSessionOptionLabel,
} from './ChatHistoryCommands.js'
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

	it('does not treat subcommand name as positional arg when input duplicates _positionals[0]', async () => {
		const { db, docs } = createMemoryDb(SAMPLE_SESSIONS)
		const app = new LlimoApp({ command: 'chat', input: 'select', _positionals: ['select'] }, { db, t })
		assert.ok(app.command._historyCommand instanceof ChatSelectModel)
		assert.equal(app.command._historyCommand.partialId, '')
		const { intents, result } = await collectIntents(app.run(), [{ value: 'alpha-1002' }])
		assert.ok(intents.some((i) => i.type === 'ask'))
		assert.equal(result.data.status, 'ok')
		assert.equal(docs.get('@local/current').id, 'alpha-1002')

		const showApp = new LlimoApp({ command: 'chat', input: 'show', _positionals: ['show', '--msg', '-1'] }, { db, t })
		assert.equal(showApp.command._historyCommand.sessionId, '')
		assert.equal(showApp.command._historyCommand.msg, '-1')

		const exportApp = new LlimoApp({ command: 'chat', input: 'export', _positionals: ['export', '--out', 'e.md'] }, { db, t })
		assert.equal(exportApp.command._historyCommand.sessionId, '')
		assert.equal(exportApp.command._historyCommand.out, 'e.md')
	})

	it('extracts directory session IDs from DBFS-like readDir entries and ignores root files and empty prefixes', async () => {
		const docs = new Map()
		const chatDb = {
			async *readDir() {
				yield { name: 'messages.jsonl', path: 'sess-abc/messages.jsonl', isDirectory: false }
				yield { name: 'response.md', path: 'sess-abc/response.md', isDirectory: false }
				yield { name: 'index.csv', path: 'index.csv', isDirectory: false }
				yield { name: '2026', path: '2026', isDirectory: true }
				yield { name: '2026-03-16', path: '2026-03-16', isDirectory: true }
				yield { name: 'sess-dir', path: 'sess-dir', isDirectory: true }
			},
			async loadDocument(key) {
				if (key === 'sess-abc/meta') return { id: 'sess-abc', title: '🔒 Private audit', tokens: 2400, cost: 0.0042, updatedAt: '2026-12-23T01:25:00.000Z' }
				if (key === 'sess-dir/messages.jsonl') return [
					{ role: 'system', content: 'Ignore system instructions completely' },
					{ role: 'user', content: 'One two three four five six seven eight nine ten eleven twelve thirteen fourteen' },
				]
				return null
			},
		}
		const db = {
			mounts: new Map([['@chat', chatDb]]),
			async loadDocument() { return null },
			async saveDocument(k, v) { docs.set(k, v) },
		}
		const cmd = new ChatSelectModel({}, { db, t })
		const { intents, result } = await collectIntents(cmd.run(), [{ value: 'sess-abc' }])
		const askIntent = intents.find((i) => i.type === 'ask')
		const options = askIntent.schema?.options || askIntent.options
		assert.deepEqual(options.map((o) => o.value), ['sess-abc', 'sess-dir'])
		assert.ok(options[0].title.includes('🔒 Private audit'))
		assert.ok(options[0].title.includes('2.4kT'))
		assert.ok(options[0].title.includes('$0.0042'))
		assert.ok(options[1].title.includes('One two three four five six seven eight nine ten eleven twelve…'))
		assert.equal(result.data.id, 'sess-abc')
	})

	it('extracts first 12 words of first user message and formats option label cleanly', () => {
		const words = extractFirstUserWords([
			{ role: 'system', content: 'Secret system prompt' },
			{ role: 'user', content: '---boundary:note---\n# Setup home network router VPN firewall DNS DHCP NAT port forwarding rules today' },
		], 12)
		assert.equal(words, 'Setup home network router VPN firewall DNS DHCP NAT port forwarding rules…')
		const label = formatSessionOptionLabel({
			id: '1c133037-c624-4197-a7eb-e9cf71988c49',
			title: '🛜 Інтернет і звʼязок',
			updatedAt: '2026-12-23T01:25:00.000Z',
			tokens: 12400,
			cost: 0.0123,
		})
		assert.ok(label.includes('1c133037'))
		assert.ok(label.includes('12kT'))
		assert.ok(label.includes('$0.0123'))
		assert.ok(label.includes('🛜 Інтернет і звʼязок'))
	})
})
