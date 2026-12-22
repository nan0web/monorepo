import { ModelAsApp, show, ask, result } from '@nan0web/ui'
import { MESSAGE_SLICE_HELP, parseMessageSlice } from './MessageSlice.js'

function normalizeSessionName(entry) {
	const raw = String(entry?.name || entry?.path || entry?.uri || entry || '').trim()
	const cleaned = raw.replace(/^@chat\/?/, '').replace(/\/+$/, '')
	if (!cleaned) return ''
	const parts = cleaned.split('/').filter(Boolean)
	return parts[0] || ''
}

/**
 * Lists available session IDs from the `@chat` DB mount.
 * @param {any} chatDb
 * @returns {Promise<string[]>}
 */
async function listSessionIds(chatDb) {
	if (!chatDb) return []
	const ids = new Set()
	if (typeof chatDb.readDir === 'function') {
		for await (const entry of chatDb.readDir('')) {
			const name = normalizeSessionName(entry)
			if (name) ids.add(name)
		}
	}
	return [...ids].sort()
}

/**
 * Loads messages from `<sessionId>/messages.jsonl` via the `@chat` DB mount.
 * @param {any} chatDb
 * @param {string} sessionId
 * @returns {Promise<Array<{ role: string, content: string }>>}
 */
async function loadMessages(chatDb, sessionId) {
	const messages = []
	try {
		const raw = await chatDb.loadDocument(`${sessionId}/messages.jsonl`)
		const list = Array.isArray(raw)
			? raw
			: typeof raw === 'string'
				? raw.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => JSON.parse(l))
				: []
		for (const msg of list) {
			if (msg?.role && msg.content !== undefined) {
				messages.push({ role: String(msg.role), content: String(msg.content) })
			}
		}
	} catch {}
	if (messages.length > 0 && messages[0].role === 'system') messages.shift()
	return messages
}

/**
 * Resolves target session ID from explicit arg or `@local/current`.
 * @param {any} db
 * @param {string} explicitId
 * @returns {Promise<string>}
 */
async function resolveSessionId(db, explicitId) {
	if (explicitId) return String(explicitId).trim()
	const current = await db?.loadDocument?.('@local/current').catch(() => null)
	return current?.id ? String(current.id) : ''
}

/**
 * Formats selected messages as Markdown document.
 * @param {string} sessionId
 * @param {Array<{ role: string, content: string }>} messages
 * @param {number[]} indices
 * @returns {string}
 */
function formatMessagesMarkdown(sessionId, messages, indices) {
	const header = `# Chat Session: ${sessionId}`
	const sections = indices.map((idx) => {
		const msg = messages[idx]
		return `## #${idx + 1} — ${msg.role}\n\n${msg.content}`
	})
	return [header, ...sections].join('\n\n')
}

/**
 * ChatSelectModel — `llimo3 chat select [partialId]`
 */
export class ChatSelectModel extends ModelAsApp {
	static alias = 'select'
	static UI = {
		noChatDb: 'Chat DB not injected',
		noSessions: 'No chat sessions found.',
		noMatch: 'No chat session matches: {query}',
		selectPrompt: 'Select chat session:',
		selected: 'Selected chat session: {id}',
	}
	static partialId = { help: 'Partial session ID to match', default: '', type: 'string', positional: true }

	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} */ this.partialId
	}

	async *run() {
		const { t, db } = /** @type {any} */ (this._)
		const chatDb = db?.mounts?.get?.('@chat')
		if (!chatDb) {
			const error = t(ChatSelectModel.UI.noChatDb)
			yield show(error, 'error')
			return result({ status: 'error', error })
		}
		const all = await listSessionIds(chatDb)
		const query = String(this.partialId || '').trim()
		const matches = query ? all.filter((id) => id.includes(query)) : all
		if (matches.length === 0) {
			const error = t(query ? ChatSelectModel.UI.noMatch : ChatSelectModel.UI.noSessions, { query })
			yield show(error, query ? 'error' : 'warn')
			return result({ status: 'error', error, matches: [] })
		}
		let picked = matches.length === 1 && query ? matches[0] : ''
		if (!picked) {
			const options = matches.map((id) => ({ title: id, value: id }))
			const choice = yield ask('select', { help: t(ChatSelectModel.UI.selectPrompt), options, default: matches[0] })
			if (choice?.cancelled || !choice?.value) return result({ status: 'cancelled' })
			picked = String(choice.value)
		}
		await db.saveDocument('@local/current', { id: picked, date: new Date().toISOString() })
		yield show(t(ChatSelectModel.UI.selected, { id: picked }), 'success')
		return result({ status: 'ok', id: picked })
	}
}

/**
 * ChatShowModel — `llimo3 chat show [sessionId] [--msg <spec>]`
 */
export class ChatShowModel extends ModelAsApp {
	static alias = 'show'
	static UI = {
		noChatDb: 'Chat DB not injected',
		noSession: 'No chat session specified or currently selected.',
		noMessages: 'No messages found in session: {id}',
	}
	static sessionId = { help: 'Session ID (defaults to current)', default: '', type: 'string', positional: true }
	static msg = { help: MESSAGE_SLICE_HELP, default: '', type: 'string' }

	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} */ this.sessionId
		/** @type {string} */ this.msg
	}

	async *run() {
		const { t, db } = /** @type {any} */ (this._)
		const chatDb = db?.mounts?.get?.('@chat')
		if (!chatDb) {
			const error = t(ChatShowModel.UI.noChatDb)
			yield show(error, 'error')
			return result({ status: 'error', error })
		}
		const sessionId = await resolveSessionId(db, this.sessionId)
		if (!sessionId) {
			const error = t(ChatShowModel.UI.noSession)
			yield show(error, 'error')
			return result({ status: 'error', error })
		}
		const messages = await loadMessages(chatDb, sessionId)
		const indices = parseMessageSlice(this.msg, messages.length)
		if (indices.length === 0) {
			yield show(t(ChatShowModel.UI.noMessages, { id: sessionId }), 'warn')
			return result({ status: 'ok', id: sessionId, count: 0, messages: [] })
		}
		const selected = []
		for (const idx of indices) {
			const msg = messages[idx]
			selected.push({ index: idx + 1, role: msg.role, content: msg.content })
			yield show(`#${idx + 1} (${msg.role})\n${msg.content}`)
		}
		return result({ status: 'ok', id: sessionId, count: selected.length, messages: selected })
	}
}

/**
 * ChatExportModel — `llimo3 chat export [sessionId] [--msg <spec>] [--out file.md]`
 */
export class ChatExportModel extends ModelAsApp {
	static alias = 'export'
	static UI = {
		noChatDb: 'Chat DB not injected',
		noSession: 'No chat session specified or currently selected.',
		exported: 'Exported {count} message(s) to {out}',
	}
	static sessionId = { help: 'Session ID (defaults to current)', default: '', type: 'string', positional: true }
	static msg = { help: MESSAGE_SLICE_HELP, default: '', type: 'string' }
	static out = { help: 'Output Markdown file path', default: '', type: 'string' }

	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} */ this.sessionId
		/** @type {string} */ this.msg
		/** @type {string} */ this.out
	}

	async *run() {
		const { t, db, os } = /** @type {any} */ (this._)
		const chatDb = db?.mounts?.get?.('@chat')
		if (!chatDb) {
			const error = t(ChatExportModel.UI.noChatDb)
			yield show(error, 'error')
			return result({ status: 'error', error })
		}
		const sessionId = await resolveSessionId(db, this.sessionId)
		if (!sessionId) {
			const error = t(ChatExportModel.UI.noSession)
			yield show(error, 'error')
			return result({ status: 'error', error })
		}
		const messages = await loadMessages(chatDb, sessionId)
		const indices = parseMessageSlice(this.msg, messages.length)
		const markdown = formatMessagesMarkdown(sessionId, messages, indices)
		if (this.out) {
			if (typeof db.saveFile === 'function') await db.saveFile(this.out, markdown)
			else if (typeof os?.writeFile === 'function') await os.writeFile(this.out, markdown)
			yield show(t(ChatExportModel.UI.exported, { count: indices.length, out: this.out }), 'success')
			return result({ status: 'ok', id: sessionId, out: this.out, count: indices.length, markdown })
		}
		yield show(markdown)
		return result({ status: 'ok', id: sessionId, count: indices.length, markdown })
	}
}

export const CHAT_HISTORY_COMMANDS = [ChatSelectModel, ChatShowModel, ChatExportModel]

/**
 * Parses subcommand name, positional argument, and `--msg` / `--out` flags from ChatSessionModel input/positionals.
 * @param {any} data
 * @returns {{ Model: typeof ModelAsApp, subData: Record<string, any> } | null}
 */
export function resolveChatHistorySubcommand(data = {}) {
	const rawPos = Array.isArray(data._positionals) ? data._positionals.map(String) : []
	const firstInput = typeof data.input === 'string' ? data.input.trim() : ''
	const tokens = firstInput ? [...firstInput.split(/\s+/), ...rawPos] : [...rawPos]
	if (tokens.length === 0) return null
	const cmdName = tokens[0]
	const Model = CHAT_HISTORY_COMMANDS.find((C) => C.alias === cmdName)
	if (!Model) return null

	let positional = ''
	let msg = data.msg ?? ''
	let out = data.out ?? ''
	for (let i = 1; i < tokens.length; i++) {
		const tok = tokens[i]
		if (tok === '--msg' && i + 1 < tokens.length) {
			msg = tokens[++i]
		} else if (tok.startsWith('--msg=')) {
			msg = tok.slice(6)
		} else if (tok === '--out' && i + 1 < tokens.length) {
			out = tokens[++i]
		} else if (tok.startsWith('--out=')) {
			out = tok.slice(6)
		} else if (!positional) {
			positional = tok
		}
	}
	if (Model === ChatSelectModel) return { Model, subData: { partialId: positional } }
	if (Model === ChatShowModel) return { Model, subData: { sessionId: positional, msg } }
	return { Model, subData: { sessionId: positional, msg, out } }
}
