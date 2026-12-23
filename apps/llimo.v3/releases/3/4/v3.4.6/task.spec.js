import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { InputPacker, isGlobPattern } from '../../../../src/domain/app/chat/InputPacker.js'
import { ChatSessionModel } from '../../../../src/domain/app/ChatSessionModel.js'
import {
	CHAT_HISTORY_COMMANDS,
	ChatDeleteModel,
	ChatShowModel,
	formatCompactTokens,
	formatMessagePreview,
	formatRelativeAge,
	resolveChatHistorySubcommand,
	stripAnsi,
} from '../../../../src/domain/app/chat/ChatHistoryCommands.js'
import { buildValidationCorrectionPrompt } from '../../../../src/domain/app/commands/ValidateCommand.js'
import { presentAnswer } from '../../../../src/domain/app/chat/AnswerActions.js'

const t = (tpl, vars = {}) => String(tpl).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))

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

function createMemoryDb(sessions = {}, current = null) {
	const docs = new Map()
	const savedFiles = new Map()
	const dropped = []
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
		async dropDocument(uri) {
			dropped.push(uri)
			delete sessions[uri]
			return true
		},
		location(p = '') {
			return `/mem/chat/${p}`
		},
	}
	const currentDb = {
		location: (p = '') => `/mem/current/${p}`,
		async loadDocument(k) { return docs.get(`@current/${k}`) ?? null },
		async saveDocument(k, v) { docs.set(`@current/${k}`, v); return true },
		async saveFile(k, v) { savedFiles.set(k, v); return true },
		async writeDocument(k, v) { docs.set(`@current/${k}`, v); return true },
	}
	const db = new DB()
	db.mounts.set('@chat', /** @type {any} */ (chatDb))
	db.mounts.set('@current', /** @type {any} */ (currentDb))
	db.mounts.set('@local', /** @type {any} */ ({ async loadDocument(k) { return docs.get(`@local/${k}`) ?? null }, async saveDocument(k, v) { docs.set(`@local/${k}`, v); return true } }))
	const origLoad = db.loadDocument.bind(db)
	db.loadDocument = async (key) => {
		if (docs.has(key)) return docs.get(key)
		if (key.startsWith('@local/') || key.startsWith('@chat/')) return null
		return origLoad(key)
	}
	db.saveDocument = async (key, data) => { docs.set(key, data); return true }
	db.saveFile = async (filePath, content) => { savedFiles.set(filePath, content); return true }
	return { db, docs, savedFiles, dropped }
}

describe('Release v3.4.6 contract specs', () => {
	it('isGlobPattern distinguishes prose, globs, and paths with spaces', () => {
		assert.equal(isGlobPattern('How many countries are in UN?'), false)
		assert.equal(isGlobPattern('*.js'), true)
		assert.equal(isGlobPattern('package.jso?'), true)
		assert.equal(isGlobPattern('docs/my notes/*.md'), true)
		assert.equal(isGlobPattern('file with spaces.md'), false)
	})

	it('strict positional file mode reports File not found and supports spaces in filenames', async () => {
		const files = new Map([['file with spaces.md', 'Hello spaced world']])
		const os = {
			exists: async (p) => files.has(p),
			readFile: async (p) => files.get(p) ?? '',
		}
		const packer = new InputPacker({ os })
		const ok = await packer.packStrictFiles(['file with spaces.md'])
		assert.deepEqual(ok.missing, [])
		assert.ok(ok.text.includes('Hello spaced world'))

		const fail = await packer.packStrictFiles(['nonexistent file.md'])
		assert.deepEqual(fail.missing, ['nonexistent file.md'])

		let aiCalls = 0
		const { db } = createMemoryDb({})
		const ai = {
			_modelsRefreshed: true,
			async streamText() { aiCalls++; return { textStream: (async function* () { yield 'nope' })() } },
		}
		const session = new ChatSessionModel({ input: 'nonexistent file.md' }, { db, ai, os, t })
		const { intents, result } = await collectIntents(session.run())
		assert.equal(aiCalls, 0)
		assert.equal(result.data.status, 'error')
		assert.ok(intents.some((i) => i.type === 'show' && String(i.message).includes('Файл не знайдено')))
	})

	it('explicit -p / --prompt skips strict file check and sends text prompt to LLM', async () => {
		let receivedPrompt = ''
		const { db } = createMemoryDb({})
		const os = { exists: async () => false, readFile: async () => '' }
		const ai = {
			_modelsRefreshed: true,
			async streamText(_model, messages) {
				receivedPrompt = messages.at(-1)?.content || ''
				return {
					textStream: (async function* () { yield '193' })(),
					usage: Promise.resolve({ promptTokens: 5, completionTokens: 2 }),
				}
			},
		}
		const session = new ChatSessionModel({ prompt: 'How many countries are in UN?' }, { db, ai, os, t })
		assert.equal(ChatSessionModel.prompt.alias, 'p')
		const { intents, result } = await collectIntents(session.run())
		assert.equal(receivedPrompt, 'How many countries are in UN?')
		assert.equal(result.data.status, 'ok')
		assert.ok(intents.some((i) => i.type === 'show' && String(i.message).includes('193')))
	})

	it('formats relative age (width 4 + ANSI), compact tokens, and message preview', () => {
		const now = Date.UTC(2026, 11, 23, 12, 0, 0)
		const age = formatRelativeAge(new Date(now - 5 * 60 * 1000).toISOString(), now)
		assert.equal(stripAnsi(age).length, 4)
		assert.ok(age.includes('\u001b['))

		assert.equal(formatCompactTokens(906), ' 906T')
		assert.equal(formatCompactTokens(4500), '  5KT')

		const preview = formatMessagePreview({ role: 'system', content: 'Rule line' }, 0, 60, 1, now)
		assert.ok(preview.startsWith('#0 ⚙ '))
		assert.ok(preview.includes('\u001b[90mRule line\u001b[39m'))
	})

	it('buildValidationCorrectionPrompt requests @validate together with emitted blocks', () => {
		const prompt = buildValidationCorrectionPrompt({
			hallucinationRate: 1,
			missing: ['a.js'],
			unexpected: ['@answer'],
		})
		assert.ok(prompt.includes('---boundary:@validate---'))
		assert.ok(prompt.includes('EVERY emitted block'))
		assert.ok(!prompt.includes('ONLY the corrected ---boundary:@validate--- block'))
	})

	it('removes empty command and registers ChatDeleteModel for delete [ID] [--all]', async () => {
		assert.ok(!CHAT_HISTORY_COMMANDS.some((C) => C.alias === 'empty'))
		assert.ok(CHAT_HISTORY_COMMANDS.includes(ChatDeleteModel))

		const parsedAll = resolveChatHistorySubcommand({ input: 'delete', _positionals: ['delete', '--all'] })
		assert.equal(parsedAll?.Model, ChatDeleteModel)
		assert.equal(parsedAll?.subData.all, true)

		const parsedId = resolveChatHistorySubcommand({ input: 'delete', _positionals: ['delete', 'beta'] })
		assert.equal(parsedId?.subData.sessionId, 'beta')

		const sessions = {
			'alpha-1001': [{ role: 'user', content: 'A' }],
			'beta-2001': [{ role: 'user', content: 'B' }],
		}
		const { db, docs, dropped } = createMemoryDb(sessions, { id: 'alpha-1001' })

		// Delete current
		const delCurrent = new ChatDeleteModel({}, { db, t })
		const resCurrent = await collectIntents(delCurrent.run(), [{ value: true }])
		assert.equal(resCurrent.result.data.status, 'ok')
		assert.deepEqual(dropped, ['alpha-1001'])
		assert.deepEqual(docs.get('@local/current'), {})

		// Delete --all with type: 'text'
		const delAll = new ChatDeleteModel({ all: true }, { db, t, challenge: { a: 2, b: 6 } })
		const resAll = await collectIntents(delAll.run(), [{ value: '8' }])
		const askIntent = resAll.intents.find((i) => i.type === 'ask')
		assert.equal(askIntent?.schema?.type, 'text')
		assert.equal(resAll.result.data.status, 'ok')
		assert.equal(resAll.result.data.deleted, 1)
	})

	it('ChatShowModel supports --format md|txt, --out file, and !isTTY without ANSI/select', async () => {
		const sessions = {
			'alpha-1001': [
				{ role: 'user', content: '\u001b[32mHi\u001b[0m' },
				{ role: 'assistant', content: 'Hello there' },
			],
		}
		const { db, savedFiles } = createMemoryDb(sessions, { id: 'alpha-1001' })

		const ttyFalse = new ChatShowModel({ msg: '1..2', format: 'txt' }, { db, t, isTTY: false })
		const resTxt = await collectIntents(ttyFalse.run())
		assert.ok(!resTxt.intents.some((i) => i.type === 'ask'))
		const outText = resTxt.intents.filter((i) => i.type === 'show').map((i) => i.message).join('\n')
		assert.ok(!outText.includes('\u001b['))
		assert.ok(outText.includes('Hello there'))

		const mdOut = new ChatShowModel({ msg: '1..2', out: 'conversation.md' }, { db, t, isTTY: false })
		await collectIntents(mdOut.run())
		assert.ok(String(savedFiles.get('conversation.md')).includes('# Chat Session: alpha-1001'))
		assert.ok(String(savedFiles.get('conversation.md')).includes('## #2 — assistant'))
	})

	it('AnswerActions displays <= 10 lines directly and shows 5-option menu for > 10 lines', async () => {
		const shortText = Array.from({ length: 10 }, (_, i) => `Line ${i + 1}`).join('\n')
		const shortRes = await collectIntents(presentAnswer(shortText, { t }))
		assert.ok(!shortRes.intents.some((i) => i.type === 'ask'))
		assert.ok(shortRes.intents.some((i) => i.type === 'show' && i.message === shortText))

		const longText = Array.from({ length: 12 }, (_, i) => `Long line ${i + 1}`).join('\n')
		const longRes = await collectIntents(presentAnswer(longText, { t }), [{ value: 'read' }, { value: 'continue' }])
		const askIntent = longRes.intents.find((i) => i.type === 'ask')
		const options = askIntent?.schema?.options || askIntent?.options || []
		assert.equal(options.length, 5)
		assert.deepEqual(options.map((o) => o.value), ['read', 'save', 'open', 'continue', 'exit'])
		assert.equal(longRes.result, 'continue')
	})
})
