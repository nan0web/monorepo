import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import {
	ChatSelectModel,
	ChatShowModel,
	ChatExportModel,
	ChatDeleteModel,
	CHAT_HISTORY_COMMANDS,
	extractFirstUserWords,
	formatMessagePreview,
	formatRelativeAge,
	formatSessionOptionLabel,
	stripAnsi,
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
		assert.ok(intents.some((i) => i.type === 'show' && String(i.message || i.content || '').includes('#4 ← (assistant)')))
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
		assert.ok(options[0].title.includes('  3KT'))
		assert.ok(options[0].title.includes('$0.0042'))
		assert.ok(options[1].title.includes('One two three four five six seven eight nine ten eleven twelve…'))
		assert.equal(result.data.id, 'sess-abc')
	})

	it('extracts first 12 words of first user message and formats option label cleanly', () => {
		const now = Date.UTC(2026, 11, 23, 12, 0, 0)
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
		}, now)
		assert.ok(label.includes('\u001b[33m 10h\u001b[39m'))
		assert.ok(label.includes('1c133037'))
		assert.ok(label.includes(' 13KT'))
		assert.ok(label.includes('$0.0123'))
		assert.ok(label.includes('🛜 Інтернет і звʼязок'))
	})

	it('delete --all cancels and deletes nothing on wrong answer or cancel', async () => {
		const deleted = []
		const sessions = { ...SAMPLE_SESSIONS }
		const { db, docs } = createMemoryDb(sessions, { id: 'alpha-1001' })
		const chatDb = db.mounts.get('@chat')
		chatDb.dropDocument = async (uri) => {
			deleted.push(uri)
			return true
		}

		const wrongCmd = new ChatDeleteModel({ all: true }, { db, t, challenge: { a: 3, b: 4 } })
		const wrongRes = await collectIntents(wrongCmd.run(), [{ value: '9' }])
		assert.equal(wrongRes.result.data.status, 'cancelled')
		assert.equal(wrongRes.result.data.deleted, 0)
		assert.deepEqual(deleted, [])
		assert.equal(docs.get('@local/current').id, 'alpha-1001')

		const cancelCmd = new ChatDeleteModel({ all: true }, { db, t, challenge: { a: 2, b: 5 } })
		const cancelRes = await collectIntents(cancelCmd.run(), [{ cancelled: true }])
		assert.equal(cancelRes.result.data.status, 'cancelled')
		assert.equal(cancelRes.result.data.deleted, 0)
		assert.deepEqual(deleted, [])
		assert.equal(docs.get('@local/current').id, 'alpha-1001')
	})

	it('delete --all deletes all sessions and clears @local/current on correct math answer', async () => {
		const deleted = []
		const sessions = { ...SAMPLE_SESSIONS }
		const { db, docs } = createMemoryDb(sessions, { id: 'alpha-1001' })
		const chatDb = db.mounts.get('@chat')
		chatDb.dropDocument = async (uri) => {
			deleted.push(uri)
			delete sessions[uri]
			return true
		}

		const cmd = new ChatDeleteModel({ all: true }, { db, t, challenge: { a: 4, b: 5 } })
		const { intents, result } = await collectIntents(cmd.run(), [{ value: '9' }])
		const askIntent = intents.find((i) => i.type === 'ask')
		assert.ok(askIntent)
		assert.equal(askIntent.schema?.type, 'text')
		assert.ok(String(askIntent.schema?.help || askIntent.help || '').includes('4 + 5'))
		assert.equal(result.data.status, 'ok')
		assert.equal(result.data.deleted, 3)
		assert.deepEqual(deleted.sort(), ['alpha-1001', 'alpha-1002', 'beta-2001'])
		assert.deepEqual(docs.get('@local/current'), {})
	})

	it('delete routes via LlimoApp and empty is removed', async () => {
		assert.ok(!CHAT_HISTORY_COMMANDS.some((C) => C.alias === 'empty'))
		const { db } = createMemoryDb(SAMPLE_SESSIONS, { id: 'alpha-1001' })
		const app = new LlimoApp({ command: 'chat', input: 'delete', _positionals: ['delete'] }, { db, t })
		assert.ok(app.command instanceof ChatSessionModel)
		assert.ok(app.command._historyCommand instanceof ChatDeleteModel)
	})

	it('show without --msg on multi-message session prompts compact select with #0 system, expands, collapses, and closes', async () => {
		const { db } = createMemoryDb(SAMPLE_SESSIONS, { id: 'alpha-1001' })
		const cmd = new ChatShowModel({}, { db, t })
		const { intents, result } = await collectIntents(cmd.run(), [
			{ value: '0' },
			{ value: '__collapse__' },
			{ value: '2' },
			{ value: '__collapse__' },
			{ value: '__done__' },
		])
		const askIntents = intents.filter((i) => i.type === 'ask')
		assert.equal(askIntents.length, 5)
		const listOpts = askIntents[0].schema?.options || askIntents[0].options
		assert.equal(listOpts.length, 6)
		assert.ok(listOpts[0].title.startsWith('#0 ⚙ '))
		assert.ok(listOpts[0].title.includes('System rules'))
		assert.ok(listOpts[2].title.startsWith('#2 ← '))
		assert.ok(listOpts[2].title.includes('First reply'))
		assert.equal(listOpts[5].value, '__done__')
		assert.ok(intents.some((i) => i.type === 'show' && String(i.message || i.content || '').includes('#0 ⚙ (system)\nSystem rules')))
		assert.ok(intents.some((i) => i.type === 'show' && String(i.message || i.content || '').includes('#2 ← (assistant)\nFirst reply')))
		const afterOpts = askIntents[1].schema?.options || askIntents[1].options
		assert.equal(afterOpts[0].value, '__collapse__')
		assert.equal(afterOpts[1].value, '__close__')
		assert.equal(result.data.status, 'ok')
		assert.equal(result.data.id, 'alpha-1001')
		assert.equal(result.data.count, 5)
	})

	it('show with --msg 0 outputs system instruction directly without prompting select', async () => {
		const { db } = createMemoryDb(SAMPLE_SESSIONS, { id: 'alpha-1001' })
		const cmd = new ChatShowModel({ msg: '0' }, { db, t })
		const { intents, result } = await collectIntents(cmd.run())
		assert.ok(!intents.some((i) => i.type === 'ask'))
		assert.equal(result.data.status, 'ok')
		assert.equal(result.data.count, 1)
		assert.equal(result.data.messages[0].index, 0)
		assert.equal(result.data.messages[0].role, 'system')
		assert.ok(intents.some((i) => i.type === 'show' && String(i.message || i.content || '').includes('#0 ⚙ (system)\nSystem rules')))
	})

	it('show with --msg -1 outputs directly without prompting select', async () => {
		const { db } = createMemoryDb(SAMPLE_SESSIONS, { id: 'alpha-1001' })
		const cmd = new ChatShowModel({ msg: '-1' }, { db, t })
		const { intents, result } = await collectIntents(cmd.run())
		assert.ok(!intents.some((i) => i.type === 'ask'))
		assert.equal(result.data.status, 'ok')
		assert.equal(result.data.count, 1)
		assert.equal(result.data.messages[0].index, 4)
	})

	it('stripAnsi removes CSI and OSC escape sequences cleanly', () => {
		const raw = '\u001b[1;32mGreen\u001b[0m \u001b]8;;https://example.com\u0007Link\u001b]8;;\u001b\\ \u001b[?25hPlain'
		assert.equal(stripAnsi(raw), 'Green Link Plain')
	})

	it('formatRelativeAge formats colorized 4-char right-aligned relative ages', () => {
		const now = Date.UTC(2026, 11, 23, 12, 0, 0)
		const samples = [
			[new Date(now - 30 * 1000).toISOString(), '\u001b[31m 30s\u001b[39m', ' 30s'],
			[now - 5 * 60 * 1000, '\u001b[38;5;208m  5m\u001b[39m', '  5m'],
			[new Date(now - 15 * 3600 * 1000), '\u001b[33m 15h\u001b[39m', ' 15h'],
			[now - 13 * 86400 * 1000, '\u001b[32m 13d\u001b[39m', ' 13d'],
			[now - 10 * 30 * 86400 * 1000, '\u001b[34m10mo\u001b[39m', '10mo'],
			[now - 345 * 86400 * 1000, '\u001b[34m11mo\u001b[39m', '11mo'],
			[now - 30 * 365 * 86400 * 1000, '\u001b[35m 30y\u001b[39m', ' 30y'],
		]
		for (const [input, expected, plain] of samples) {
			const actual = formatRelativeAge(input, now)
			assert.equal(actual, expected)
			assert.equal(stripAnsi(actual), plain)
			assert.equal(stripAnsi(actual).length, 4)
		}
		assert.equal(formatRelativeAge('', now), '    ')
		assert.equal(formatRelativeAge(null, now), '    ')
		assert.equal(formatRelativeAge(undefined, now), '    ')
		assert.equal(formatRelativeAge('invalid-date', now), '    ')
	})

	it('formatMessagePreview uses arrow markers, 4-char age, fixed-width B/KB/MB sizes, fg reset, and truncates long paths', () => {
		const now = Date.UTC(2026, 11, 23, 12, 0, 0)
		const ts15h = new Date(now - 15 * 3600 * 1000).toISOString()
		const ts10mo = new Date(now - 10 * 30 * 86400 * 1000).toISOString()
		const longPath = '/Users/example/very/deep/nested/directory/structure/with/a/really/long/filename.js'
		const content = `\u001b[31mError:\u001b[0m ${longPath}`
		const preview = formatMessagePreview({ role: 'assistant', content, ts: ts15h }, 3, 50, 2, now)
		assert.ok(preview.startsWith('# 3 ← \u001b[33m 15h\u001b[39m '))
		const match = stripAnsi(preview).match(/^(# 3 ← .{4} .{7}) · (.+)$/)
		assert.ok(match, `unexpected preview format: ${JSON.stringify(preview)}`)
		const snippet = match[2]
		assert.ok(!snippet.includes('\u001b['))
		assert.ok(snippet.endsWith('…'))
		const prefixLen = match[1].length
		const available = Math.max(12, 50 - prefixLen - 8)
		assert.ok(snippet.length <= available)
		assert.equal(formatMessagePreview({ role: 'user', content: '\u001b[36m\u001b[0m' }, 1, 80, 2, now), '# 1 →           9B')
		assert.ok(formatMessagePreview({ role: 'system', content: 'x'.repeat(2048) }, 0, 80, 2, now).startsWith('# 0 ⚙        2.0KB · \u001b[90m'))
		assert.ok(formatMessagePreview({ role: 'assistant', content: 'y'.repeat(1024 * 1024 + 200 * 1024), ts: ts10mo }, 12, 80, 2, now).startsWith('#12 ← \u001b[34m10mo\u001b[39m   1.2MB · \u001b[90m'))
	})
})
