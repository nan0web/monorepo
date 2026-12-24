import { ModelAsApp, show, ask, result } from '@nan0web/ui'
import { MESSAGE_SLICE_HELP, parseMessageSlice } from './MessageSlice.js'
import { StrictBoundaryInterpreter } from '../../../utils/StrictBoundaryInterpreter.js'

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

const ANSI_CSI_RE = /\u001b\[[0-9;?]*[ -/]*[@-~]/g
const ANSI_OSC_RE = /\u001b\][^\u0007]*(?:\u0007|\u001b\\)/g

/**
 * Removes ANSI CSI and OSC escape sequences from text.
 * @param {any} value
 * @returns {string}
 */
export function stripAnsi(value) {
	return String(value ?? '').replace(ANSI_OSC_RE, '').replace(ANSI_CSI_RE, '')
}

function getTerminalColumns(options) {
	const explicit = Number(options?.columns)
	if (explicit > 0) return explicit
	return Number(globalThis.process?.stdout?.columns) || 80
}

function truncateToWidth(text, maxWidth) {
	if (text.length <= maxWidth) return text
	if (maxWidth <= 1) return '…'
	return `${text.slice(0, maxWidth - 1).trimEnd()}…`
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
	const cleaned = stripAnsi(firstUser.content)
		.replace(/---boundary(?::[^\n]*)?---/g, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/^[#>*\-\s]+/gm, '')
		.replace(/\s+/g, ' ')
		.trim()
	if (!cleaned) return ''
	const words = cleaned.split(' ')
	return words.length > maxWords ? `${words.slice(0, maxWords).join(' ')}…` : words.join(' ')
}

export function formatCompactTokens(tokens) {
	const n = Number(tokens) || 0
	if (n <= 0) return ''.padStart(5)
	if (n < 1000) return `${Math.ceil(n)}T`.padStart(5)
	if (n < 1_000_000) return `${Math.ceil(n / 1000)}KT`.padStart(5)
	return `${Math.ceil(n / 1_000_000)}MT`.padStart(5)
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
 * @param {number} [nowMs=Date.now()]
 * @returns {string}
 */
export function formatSessionOptionLabel(summary, nowMs = Date.now()) {
	const shortId = summary.id.length > 12 ? summary.id.slice(0, 8) : summary.id
	const age = formatRelativeAge(summary.updatedAt, nowMs)
	const tok = formatCompactTokens(summary.tokens)
	const cost = summary.cost > 0 ? `$${summary.cost.toFixed(4)}` : '       '
	const title = summary.title ? ` · ${summary.title}` : ''
	return `${age} · ${shortId} · ${tok} · ${cost}${title}`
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
 * @param {{ includeSystem?: boolean }} [options]
 * @returns {Promise<Array<{ role: string, content: string, ts?: string }>>}
 */
async function loadMessages(chatDb, sessionId, { includeSystem = false } = {}) {
	const messages = []
	try {
		const list = parseJsonlRows(await chatDb.loadDocument(`${sessionId}/messages.jsonl`))
		for (const msg of list) {
			if (msg?.role && msg.content !== undefined) {
				const ts = String(msg.ts || msg.timestamp || msg.date || msg.createdAt || msg.at || '')
				const entry = { role: String(msg.role), content: String(msg.content) }
				if (ts) entry.ts = ts
				messages.push(entry)
			}
		}
	} catch {}
	if (!includeSystem && messages.length > 0 && messages[0].role === 'system') messages.shift()
	return messages
}

function getMessageDisplayNumber(messages, idx) {
	return messages[0]?.role === 'system' ? idx : idx + 1
}

function selectShowIndices(messages, sliceSpec) {
	const hasSystem = messages[0]?.role === 'system'
	const spec = String(sliceSpec || '').trim()
	if (!spec) return messages.map((_, i) => i)
	if (spec === '0' && hasSystem) return [0]
	const sliceable = hasSystem ? messages.slice(1) : messages
	return parseMessageSlice(spec, sliceable.length).map((i) => (hasSystem ? i + 1 : i))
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
		const num = getMessageDisplayNumber(messages, idx)
		return `## #${num} — ${msg.role}\n\n${StrictBoundaryInterpreter.normalizeBoundaries(stripAnsi(msg.content))}`
	})
	return [header, ...sections].join('\n\n')
}

/**
 * Formats selected messages as clean plain text without ANSI escapes.
 * @param {Array<{ role: string, content: string }>} messages
 * @param {number[]} indices
 * @returns {string}
 */
function formatMessagesPlainText(messages, indices) {
	return indices.map((idx) => {
		const msg = messages[idx]
		const num = getMessageDisplayNumber(messages, idx)
		return `#${num} ${formatRoleMarker(msg.role)} (${msg.role})\n${StrictBoundaryInterpreter.normalizeBoundaries(stripAnsi(msg.content))}`
	}).join('\n\n')
}

function resolveOutputFormat(format, out) {
	const fmt = String(format || '').trim().toLowerCase()
	if (fmt === 'md' || fmt === 'markdown') return 'md'
	if (fmt === 'txt' || fmt === 'text') return 'txt'
	const file = String(out || '').trim().toLowerCase()
	if (file.endsWith('.md') || file.endsWith('.markdown')) return 'md'
	if (file.endsWith('.txt')) return 'txt'
	return ''
}

function isInteractiveTTY(options) {
	return typeof options?.isTTY === 'boolean' ? options.isTTY : globalThis.process?.stdout?.isTTY !== false
}

async function writeExportOutput(db, os, filePath, content) {
	if (typeof db?.saveFile === 'function') await db.saveFile(filePath, content)
	else if (typeof os?.writeFile === 'function') await os.writeFile(filePath, content)
}

/**
 * Formats a compact arrow/symbol marker for a message role.
 * @param {string} role
 * @returns {string}
 */
export function formatRoleMarker(role) {
	if (role === 'user') return '→'
	if (role === 'assistant') return '←'
	if (role === 'system') return '⚙'
	return '·'
}

function formatMessageSize(content) {
	const len = String(content || '').length
	if (len < 1024) return `${len}B`.padStart(7)
	if (len < 1024 * 1024) return `${(len / 1024).toFixed(1)}KB`.padStart(7)
	return `${(len / (1024 * 1024)).toFixed(1)}MB`.padStart(7)
}

/**
 * Formats a timestamp as a colorized 4-character right-aligned relative age.
 * @param {string | number | Date | null | undefined} value
 * @param {number} [nowMs=Date.now()]
 * @returns {string}
 */
export function formatRelativeAge(value, nowMs = Date.now()) {
	if (value === null || value === undefined || value === '') return '    '
	let ms = NaN
	if (value instanceof Date) ms = value.getTime()
	else if (typeof value === 'number') ms = value
	else {
		const s = String(value).trim()
		if (!s) return '    '
		ms = /^\d+$/.test(s) ? Number(s) : Date.parse(s)
	}
	if (!Number.isFinite(ms)) return '    '
	const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000))
	let label = ''
	let color = ''
	if (diffSec < 60) { label = `${diffSec}s`; color = '\u001b[31m' }
	else if (diffSec < 3600) { label = `${Math.floor(diffSec / 60)}m`; color = '\u001b[38;5;208m' }
	else if (diffSec < 86400) { label = `${Math.floor(diffSec / 3600)}h`; color = '\u001b[33m' }
	else if (diffSec < 86400 * 30) { label = `${Math.floor(diffSec / 86400)}d`; color = '\u001b[32m' }
	else if (diffSec < 86400 * 365) { label = `${Math.min(11, Math.floor(diffSec / (86400 * 30)))}mo`; color = '\u001b[34m' }
	else { label = `${Math.floor(diffSec / (86400 * 365))}y`; color = '\u001b[35m' }
	return `${color}${label.padStart(4)}\u001b[39m`
}

/**
 * Formats a compact message preview line fitted to terminal width.
 * @param {{ role: string, content: string, ts?: string | number | Date }} msg
 * @param {number} displayIdx
 * @param {number} [maxWidth=80]
 * @param {number} [indexWidth=2]
 * @param {number} [nowMs=Date.now()]
 * @returns {string}
 */
export function formatMessagePreview(msg, displayIdx, maxWidth = 80, indexWidth = 2, nowMs = Date.now()) {
	const cleaned = stripAnsi(msg?.content || '')
		.replace(/---boundary(?::[^\n]*)?---/g, ' ')
		.replace(/<[^>]+>/g, ' ')
		.replace(/^[#>*\-\s]+/gm, '')
		.replace(/\s+/g, ' ')
		.trim()
	const num = String(displayIdx).padStart(indexWidth)
	const role = formatRoleMarker(msg.role)
	const age = formatRelativeAge(msg?.ts, nowMs)
	const size = formatMessageSize(msg?.content)
	const prefix = `#${num} ${role} ${age} ${size}`
	const available = Math.max(12, maxWidth - stripAnsi(prefix).length - 8)
	const snippet = cleaned ? truncateToWidth(cleaned, available) : ''
	return snippet ? `${prefix} · \u001b[90m${snippet}\u001b[39m` : prefix
}

function generateMathChallenge(challenge) {
	if (challenge && Number.isInteger(challenge.a) && Number.isInteger(challenge.b)) {
		return { a: challenge.a, b: challenge.b }
	}
	return {
		a: Math.floor(Math.random() * 9) + 1,
		b: Math.floor(Math.random() * 9) + 1,
	}
}

async function deleteChatEntry(chatDb, uri) {
	if (typeof chatDb.dropDocument === 'function') {
		try {
			const ok = await chatDb.dropDocument(uri, { recursive: true })
			if (ok) return true
		} catch {}
	}
	for (const method of ['drop', 'delete', 'remove', 'rm']) {
		if (typeof chatDb[method] === 'function') {
			try {
				await chatDb[method](uri)
				return true
			} catch {}
		}
	}
	return false
}

async function emptyChatDb(chatDb, ids) {
	const targets = new Set(ids)
	if (typeof chatDb.readDir === 'function') {
		try {
			for await (const entry of chatDb.readDir('')) {
				const raw = String(entry?.path || entry?.uri || entry?.name || entry || '').trim()
				const cleaned = raw.replace(/^@chat\/?/, '').replace(/^\/+/, '').replace(/\/+$/, '')
				if (cleaned) targets.add(cleaned.split('/')[0])
			}
		} catch {}
	}
	for (const target of targets) {
		await deleteChatEntry(chatDb, target)
	}
	return ids.length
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

	/**
	 * @param {Partial<ChatSelectModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Partial session ID to match */ this.partialId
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
			const nowMs = Date.now()
			const options = matches.map((s) => ({ title: formatSessionOptionLabel(s, nowMs), value: s.id }))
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
 * ChatShowModel — `llimo3 chat show [sessionId] [--msg <spec>] [--format md|txt] [--out file]`
 */
export class ChatShowModel extends ModelAsApp {
	static alias = 'show'
	static UI = {
		noChatDb: 'Chat DB not injected',
		noSession: 'No chat session specified or currently selected.',
		noMessages: 'No messages found in session: {id}',
		exported: 'Exported {count} message(s) to {out}',
		selectPrompt: 'Select message to expand:',
		doneOption: 'Done / Close',
		afterShowPrompt: 'Message view:',
		collapseOption: 'Collapse (back to list)',
		closeOption: 'Close',
	}
	static sessionId = { help: 'Session ID (defaults to current)', default: '', type: 'string', positional: true }
	static msg = { help: MESSAGE_SLICE_HELP, default: '', type: 'string' }
	static format = { help: 'Output format: md or txt', default: '', type: 'string' }
	static out = { help: 'Output file path (.md or .txt)', default: '', type: 'string' }

	/**
	 * @param {Partial<ChatShowModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Session ID (defaults to current) */ this.sessionId
		/** @type {string} Message slice specification */ this.msg
		/** @type {string} Output format (md or txt) */ this.format
		/** @type {string} Output file path (.md or .txt) */ this.out
	}

	async *runInteractive(sessionId, messages, indices, t) {
		const selected = indices.map((idx) => ({
			index: getMessageDisplayNumber(messages, idx),
			role: messages[idx].role,
			content: messages[idx].content,
		}))
		const maxWidth = getTerminalColumns(this._)
		const indexWidth = Math.max(1, String(Math.max(0, messages.length - 1)).length)
		const nowMs = Date.now()
		const options = [
			...indices.map((idx) => ({
				title: formatMessagePreview(messages[idx], getMessageDisplayNumber(messages, idx), maxWidth, indexWidth, nowMs),
				value: String(idx),
			})),
			{ title: t(ChatShowModel.UI.doneOption), value: '__done__' },
		]
		const afterOptions = [
			{ title: t(ChatShowModel.UI.collapseOption), value: '__collapse__' },
			{ title: t(ChatShowModel.UI.closeOption), value: '__close__' },
		]
		while (true) {
			const pick = yield ask('select', { help: t(ChatShowModel.UI.selectPrompt), options })
			if (pick?.cancelled || !pick?.value || pick.value === '__done__') break
			const idx = Number(pick.value)
			const msg = messages[idx]
			if (!msg) continue
			const displayNum = getMessageDisplayNumber(messages, idx)
			yield show(`#${displayNum} ${formatRoleMarker(msg.role)} (${msg.role})\n${StrictBoundaryInterpreter.normalizeBoundaries(msg.content)}`)
			const next = yield ask('select', { help: t(ChatShowModel.UI.afterShowPrompt), options: afterOptions })
			if (next?.cancelled || next?.value === '__close__') break
		}
		return result({ status: 'ok', id: sessionId, count: indices.length, messages: selected })
	}

	async *run() {
		const { t, db, os } = /** @type {any} */ (this._)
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
		const messages = await loadMessages(chatDb, sessionId, { includeSystem: true })
		const indices = selectShowIndices(messages, this.msg)
		if (indices.length === 0) {
			yield show(t(ChatShowModel.UI.noMessages, { id: sessionId }), 'warn')
			return result({ status: 'ok', id: sessionId, count: 0, messages: [] })
		}
		const isTTY = isInteractiveTTY(this._)
		const resolvedFmt = resolveOutputFormat(this.format, this.out)
		if (this.out || resolvedFmt || !isTTY) {
			const fmt = resolvedFmt || 'txt'
			const content = fmt === 'md'
				? formatMessagesMarkdown(sessionId, messages, indices)
				: formatMessagesPlainText(messages, indices)
			const selected = indices.map((idx) => ({
				index: getMessageDisplayNumber(messages, idx),
				role: messages[idx].role,
				content: stripAnsi(messages[idx].content),
			}))
			if (this.out) {
				await writeExportOutput(db, os, this.out, content)
				yield show(t(ChatShowModel.UI.exported, { count: selected.length, out: this.out }), 'success')
				return result({ status: 'ok', id: sessionId, out: this.out, format: fmt, count: selected.length, messages: selected })
			}
			yield show(content)
			return result({ status: 'ok', id: sessionId, format: fmt, count: selected.length, messages: selected })
		}
		const sessionPath = typeof chatDb.location === 'function' ? chatDb.location(sessionId) : sessionId
		const meta = await chatDb.loadDocument(`${sessionId}/meta`).catch(() => null)
		const title = String(meta?.title || '').trim()
		if (sessionPath) yield show(`Session logs: ${sessionPath}`)
		if (title) yield show(`🏷️ ${title}`)
		if (!String(this.msg || '').trim() && indices.length > 1) {
			return yield* this.runInteractive(sessionId, messages, indices, t)
		}
		const selected = []
		for (const idx of indices) {
			const msg = messages[idx]
			const displayNum = getMessageDisplayNumber(messages, idx)
			selected.push({ index: displayNum, role: msg.role, content: msg.content })
			yield show(`#${displayNum} ${formatRoleMarker(msg.role)} (${msg.role})\n${StrictBoundaryInterpreter.normalizeBoundaries(msg.content)}`)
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

	/**
	 * @param {Partial<ChatExportModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Session ID (defaults to current) */ this.sessionId
		/** @type {string} Message slice specification */ this.msg
		/** @type {string} Output Markdown file path */ this.out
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
			await writeExportOutput(db, os, this.out, markdown)
			yield show(t(ChatExportModel.UI.exported, { count: indices.length, out: this.out }), 'success')
			return result({ status: 'ok', id: sessionId, out: this.out, count: indices.length, markdown })
		}
		yield show(markdown)
		return result({ status: 'ok', id: sessionId, count: indices.length, markdown })
	}
}

/**
 * ChatDeleteModel — `llimo3 chat delete [ID] [--all]`
 */
export class ChatDeleteModel extends ModelAsApp {
	static alias = 'delete'
	static UI = {
		noChatDb: 'Chat DB not injected',
		noSession: 'No chat session specified or currently selected.',
		noMatch: 'No chat session matches: {query}',
		ambiguous: 'Multiple chat sessions match "{query}". Please specify a more exact ID.',
		alreadyEmpty: 'Chat history is already empty.',
		confirmOne: 'Delete chat session "{id}"?',
		confirmAll: 'Delete {count} chat session(s)? Solve {a} + {b} to confirm:',
		cancelled: 'Cancelled. No chat sessions were deleted.',
		wrongAnswer: 'Wrong confirmation answer. No chat sessions were deleted.',
		deletedOne: 'Deleted chat session: {id}',
		deletedAll: 'Deleted {count} chat session(s) and cleared current session.',
	}
	static sessionId = { help: 'Session ID or partial match (defaults to current)', default: '', type: 'string', positional: true }
	static all = { help: 'Delete all chat sessions', type: 'boolean', default: false }
	static confirm = { help: 'Confirmation answer to the math challenge', default: '', type: 'string' }

	/**
	 * @param {Partial<ChatDeleteModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Session ID or partial match (defaults to current) */ this.sessionId
		/** @type {boolean} Delete all chat sessions */ this.all
		/** @type {string} Confirmation answer to the math challenge */ this.confirm
		this._challenge = /** @type {any} */ (options).challenge || null
	}

	async *runDeleteAll(chatDb, db, t) {
		const ids = await listSessionIds(chatDb)
		if (ids.length === 0) {
			yield show(t(ChatDeleteModel.UI.alreadyEmpty), 'info')
			return result({ status: 'ok', deleted: 0 })
		}
		const { a, b } = generateMathChallenge(this._challenge)
		let raw = String(this.confirm || '').trim()
		if (!raw) {
			const answer = yield ask('input', { help: t(ChatDeleteModel.UI.confirmAll, { count: ids.length, a, b }), type: 'text' })
			if (answer?.cancelled) {
				yield show(t(ChatDeleteModel.UI.cancelled), 'warn')
				return result({ status: 'cancelled', deleted: 0 })
			}
			raw = String(answer?.value ?? '').trim()
		}
		if (raw !== String(a + b)) {
			yield show(t(ChatDeleteModel.UI.wrongAnswer), 'error')
			return result({ status: 'cancelled', deleted: 0 })
		}
		const deleted = await emptyChatDb(chatDb, ids)
		await db.saveDocument('@local/current', {})
		yield show(t(ChatDeleteModel.UI.deletedAll, { count: deleted }), 'success')
		return result({ status: 'ok', deleted })
	}

	async *run() {
		const { t, db } = /** @type {any} */ (this._)
		const chatDb = db?.mounts?.get?.('@chat')
		if (!chatDb) {
			const error = t(ChatDeleteModel.UI.noChatDb)
			yield show(error, 'error')
			return result({ status: 'error', error })
		}
		if (this.all) return yield* this.runDeleteAll(chatDb, db, t)

		const current = await db?.loadDocument?.('@local/current').catch(() => null)
		const currentId = current?.id ? String(current.id) : ''
		const query = String(this.sessionId || '').trim()
		let targetId = currentId

		if (query) {
			const ids = await listSessionIds(chatDb)
			const exact = ids.find((id) => id === query)
			const matches = exact ? [exact] : ids.filter((id) => id.includes(query))
			if (matches.length === 0) {
				const error = t(ChatDeleteModel.UI.noMatch, { query })
				yield show(error, 'error')
				return result({ status: 'error', error })
			}
			if (matches.length > 1) {
				const error = t(ChatDeleteModel.UI.ambiguous, { query })
				yield show(error, 'error')
				return result({ status: 'error', error, matches })
			}
			targetId = matches[0]
		}
		if (!targetId) {
			const error = t(ChatDeleteModel.UI.noSession)
			yield show(error, 'error')
			return result({ status: 'error', error })
		}
		const confirmRes = yield ask('confirm', { help: t(ChatDeleteModel.UI.confirmOne, { id: targetId }), type: 'boolean', default: false })
		if (confirmRes?.cancelled || confirmRes?.value !== true) {
			yield show(t(ChatDeleteModel.UI.cancelled), 'warn')
			return result({ status: 'cancelled', deleted: 0 })
		}
		await deleteChatEntry(chatDb, targetId)
		if (currentId === targetId) await db.saveDocument('@local/current', {})
		yield show(t(ChatDeleteModel.UI.deletedOne, { id: targetId }), 'success')
		return result({ status: 'ok', id: targetId, deleted: 1 })
	}
}

export const CHAT_HISTORY_COMMANDS = [ChatSelectModel, ChatShowModel, ChatExportModel, ChatDeleteModel]

/**
 * Parses subcommand name, positional argument, and `--msg` / `--out` / `--format` / `--all` flags from ChatSessionModel input/positionals.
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
	let format = data.format ?? ''
	let all = Boolean(data.all)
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
		} else if (tok === '--format' && i + 1 < tokens.length) {
			format = tokens[++i]
		} else if (tok.startsWith('--format=')) {
			format = tok.slice(9)
		} else if (tok === '--all') {
			all = true
		} else if (!positional) {
			positional = tok
		}
	}
	if (Model === ChatSelectModel) return { Model, subData: { partialId: positional } }
	if (Model === ChatShowModel) return { Model, subData: { sessionId: positional, msg, format, out } }
	if (Model === ChatDeleteModel) return { Model, subData: { sessionId: positional, all, confirm: data.confirm ?? '' } }
	return { Model, subData: { sessionId: positional, msg, out } }
}
