import { ModelAsApp, show, ask, result } from '@nan0web/ui'
import { MESSAGE_SLICE_HELP, parseMessageSlice } from './MessageSlice.js'

function normalizeSessionName(entry) {
	const raw = String(entry?.path || entry?.uri || entry?.name || entry || '').trim()
	const cleaned = raw.replace(/^@chat\/?/, '').replace(/^\/+/, '').replace(/\/+$/, '')
	if (!cleaned) return ''
	const parts = cleaned.split('/').filter(Boolean)
	if (parts.length > 1) return parts[0]
	if (entry?.isDirectory) return parts[0]
	// Plain string entry or top-level entry without extension (avoid index.csv, error.log, etc.)
	if (typeof entry === 'string' && !parts[0].includes('.')) return parts[0]
	return ''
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

function parseJsonlRows(raw) {
	if (Array.isArray(raw)) return raw
	if (typeof raw !== 'string') return []
	return raw.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
		try { return JSON.parse(l) } catch { return null }
	}).filter(Boolean)
}

/**
 * Extracts the first `maxWords` words from the first user message (excluding system/instructions).
 * @param {Array<{ role: string, content: string }>} messages
 * @param {number} [maxWords=12]
 * @returns {string}
 */
export function extractFirstUserWords(messages = [], maxWords = 12) {
	const firstUser = messages.find((m) => m?.role === 'user' && String(m.content || '').trim())
	if (!firstUser) return ''
	const cleaned = String(firstUser.content)
		.replace(/---boundary(?::[^\n]*)?---/g, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/^[#>*\-\s]+/gm, '')
		.replace(/\s+/g, ' ')
		.trim()
	if (!cleaned) return ''
	const words = cleaned.split(' ')
	return words.length > maxWords ? `${words.slice(0, maxWords).join(' ')}…` : words.join(' ')
}

function formatCompactTokens(tokens) {
	const n = Number(tokens) || 0
	if (n <= 0) return ''
	if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}kT`
	return `${n}T`
}

function formatCompactDate(iso) {
	const d = iso ? new Date(iso) : null
	if (!d || Number.isNaN(d.getTime())) return ''
	const pad = (v) => String(v).padStart(2, '0')
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

async function loadSessionTraceStats(chatDb, sessionId) {
	const stats = { tokens: 0, cost: 0, updatedAt: '', title: '' }
	try {
		const rows = parseJsonlRows(await chatDb.loadDocument(`${sessionId}/session_trace.jsonl`))
		for (const row of rows) {
			if (row?.ts && (!stats.updatedAt || String(row.ts) > stats.updatedAt)) stats.updatedAt = String(row.ts)
			if (row?.type === 'title' && row.title) stats.title = String(row.title)
			if (row?.type === 'llm_call') {
				stats.tokens += (Number(row.usage?.promptTokens) || 0) + (Number(row.usage?.completionTokens) || 0)
				stats.cost += Number(row.cost) || 0
			}
		}
	} catch {}
	return stats
}

/**
 * Loads summary metadata for a session ID. Returns null for empty prefix directories (e.g. `2026`).
 * @param {any} chatDb
 * @param {string} sessionId
 * @returns {Promise<{ id: string, title: string, updatedAt: string, tokens: number, cost: number } | null>}
 */
export async function loadSessionSummary(chatDb, sessionId) {
	const meta = await chatDb.loadDocument(`${sessionId}/meta`).catch(() => null)
	const messages = await loadMessages(chatDb, sessionId)
	const trace = await loadSessionTraceStats(chatDb, sessionId)
	const hasContent = Boolean(meta || messages.length > 0 || trace.updatedAt || trace.tokens > 0)
	if (!hasContent) return null
	const title = String(meta?.title || trace.title || extractFirstUserWords(messages, 12) || '').trim()
	const tokens = Number(meta?.tokens) || trace.tokens || 0
	const cost = Number(meta?.cost) || trace.cost || 0
	const updatedAt = String(meta?.updatedAt || meta?.date || trace.updatedAt || '')
	return { id: sessionId, title, updatedAt, tokens, cost }
}

/**
 * Formats a session summary row for interactive selection.
 * @param {{ id: string, title: string, updatedAt: string, tokens: number, cost: number }} summary
 * @returns {string}
 */
export function formatSessionOptionLabel(summary) {
	const shortId = summary.id.length > 12 ? summary.id.slice(0, 8) : summary.id
	const parts = []
	const date = formatCompactDate(summary.updatedAt)
	if (date) parts.push(date)
	parts.push(shortId)
	const tok = formatCompactTokens(summary.tokens)
	if (tok) parts.push(tok)
	if (summary.cost > 0) parts.push(`$${summary.cost.toFixed(4)}`)
	if (summary.title) parts.push(summary.title)
	return parts.join(' · ')
}

/**
 * Lists valid sessions with summary metadata, sorted newest first.
 * @param {any} chatDb
 * @returns {Promise<Array<{ id: string, title: string, updatedAt: string, tokens: number, cost: number }>>}
 */
async function listSessionSummaries(chatDb) {
	const ids = await listSessionIds(chatDb)
	const summaries = []
	for (const id of ids) {
		const s = await loadSessionSummary(chatDb, id)
		if (s) summaries.push(s)
	}
	return summaries.sort((a, b) => {
		const diff = String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
		return diff !== 0 ? diff : b.id.localeCompare(a.id)
	})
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
		const list = parseJsonlRows(await chatDb.loadDocument(`${sessionId}/messages.jsonl`))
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
		const all = await listSessionSummaries(chatDb)
		const query = String(this.partialId || '').trim()
		const matches = query
			? all.filter((s) => s.id.includes(query) || s.title.toLowerCase().includes(query.toLowerCase()))
			: all
		if (matches.length === 0) {
			const error = t(query ? ChatSelectModel.UI.noMatch : ChatSelectModel.UI.noSessions, { query })
			yield show(error, query ? 'error' : 'warn')
			return result({ status: 'error', error, matches: [] })
		}
		let picked = matches.length === 1 && query ? matches[0].id : ''
		if (!picked) {
			const options = matches.map((s) => ({ title: formatSessionOptionLabel(s), value: s.id }))
			const choice = yield ask('select', { help: t(ChatSelectModel.UI.selectPrompt), options, default: matches[0].id })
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
	const tokens = firstInput
		? (rawPos[0] === firstInput ? [...rawPos] : [...firstInput.split(/\s+/), ...rawPos])
		: [...rawPos]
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
