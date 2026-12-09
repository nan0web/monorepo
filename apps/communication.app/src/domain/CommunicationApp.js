import { ModelAsApp, show, result, progress } from '@nan0web/ui'
import { FractalContactBookModel } from './FractalContactBookModel.js'
import { ChatRepoModel, parseMessageMarkdown, resolveChatShardUri } from './ChatRepoModel.js'
import { CrystallizeModel } from './CrystallizeModel.js'
import { PeerGitSyncModel } from './PeerGitSyncModel.js'

/**
 * Resolves target repository URI from explicit repo or chatId prefix sharding.
 * @param {string} repo
 * @param {string} chatId
 * @returns {string}
 */
function resolveTargetRepo(repo, chatId) {
	if (repo) return repo
	if (chatId) return resolveChatShardUri(chatId)
	return resolveChatShardUri('default')
}

/**
 * Subcommand: Register a contact in a 7iOS we/ circle.
 */
export class InitCommand extends ModelAsApp {
	static alias = 'init'
	static UI = {
		initialized: 'Initialized contact {soulId} in circle {circle}',
		bootstrapped: 'Day 1 tree: {count} files ({mode})',
	}
	static author = { help: 'Contact soulId', default: '' }
	static circle = {
		help: 'Target we/ circle (configured via circles command or $db)',
		default: '7i',
	}
	static circles = { help: 'Custom comma-separated we/ circles', default: '' }
	static bootstrap = { help: 'Bootstrap Day 1 tree from tour/01', default: false }
	static tourDir = { help: 'Tour template directory', default: 'docs/uk/tour/01' }
	static dryRun = { help: 'Simulate initialization without writing files', default: false }

	/**
	 * @param {Partial<InitCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Contact soulId */ this.author
		/** @type {string} Target we/ circle */ this.circle
		/** @type {string} Custom comma-separated we/ circles */ this.circles
		/** @type {boolean} Bootstrap Day 1 tree */ this.bootstrap
		/** @type {string} Tour template directory */ this.tourDir
		/** @type {boolean} Dry run mode */ this.dryRun
	}

	async *run() {
		const book = new FractalContactBookModel({}, { db: this.$db })
		if (this.circles && !this.dryRun) {
			await book.setCircles(this.circles)
		}
		if (this.bootstrap || !this.author) {
			const summary = await book.bootstrapDayOneTree({
				tourDir: this.tourDir,
				dryRun: Boolean(this.dryRun),
			})
			const mode = summary.dryRun ? 'dry-run' : 'created'
			yield show(this._.t(InitCommand.UI.bootstrapped, { count: summary.created.length, mode }), 'success')
			return result({ ok: true, ...summary })
		}
		const contact = await book.addContact({
			soulId: this.author,
			circle: this.circle,
			name: this.author,
			dryRun: Boolean(this.dryRun),
		})
		yield show(this._.t(InitCommand.UI.initialized, contact), 'success')
		return result({ ok: true, dryRun: Boolean(this.dryRun), contact })
	}
}

/**
 * Subcommand: Send a message to a sharded chat repository.
 */
export class SendCommand extends ModelAsApp {
	static alias = 'send'
	static UI = { sent: 'Message saved: {uri}' }
	static repo = { help: 'Explicit repository URI', default: '' }
	static chatId = { help: 'Chat ID for prefix sharding', default: '' }
	static author = { help: 'Author soulId', default: '' }
	static text = { help: 'Message text', default: '' }
	static timestamp = { help: 'ISO timestamp', default: '' }
	static push = { help: 'Commit and push via Git', default: true }
	static skipIndex = { help: 'Skip updating README.md index', default: true }

	/**
	 * @param {Partial<SendCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	/**
	 * @param {Partial<ViewCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	/**
	 * @param {Partial<SyncCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Explicit repository URI */ this.repo
		/** @type {string} Chat ID for prefix sharding */ this.chatId
		/** @type {string} Author soulId */ this.author
		/** @type {string} Message text */ this.text
		/** @type {string} ISO timestamp */ this.timestamp
		/** @type {boolean} Commit and push via Git */ this.push
		/** @type {boolean} Skip updating README.md index */ this.skipIndex
		/** @type {any} Optional Git transport port */ this.$git = options.git || null
	}

	async *run() {
		const targetRepo = resolveTargetRepo(this.repo, this.chatId)
		const opts = { db: this.$db, git: this.$git }
		const chat = new ChatRepoModel({ repo: targetRepo }, opts)
		const msg = await chat.sendMessage({
			author: this.author,
			text: this.text,
			timestamp: this.timestamp || new Date().toISOString(),
			skipIndex: Boolean(this.skipIndex),
		})
		const sync = new PeerGitSyncModel({ repo: targetRepo }, opts)
		await sync.recordPeerCommit({ soulId: this.author, messageUri: msg.uri })
		if (this.push && this.$git) {
			await sync.pushMessage({ uri: msg.uri, author: this.author })
		}
		yield show(this._.t(SendCommand.UI.sent, { uri: msg.uri }), 'success')
		return result({ ok: true, message: msg })
	}
}

/**
 * Subcommand: View messages for a given date.
 */
export class ViewCommand extends ModelAsApp {
	static alias = 'view'
	static repo = { help: 'Explicit repository URI', default: '' }
	static chatId = { help: 'Chat ID for prefix sharding', default: '' }
	static date = { help: 'Date YYYY-MM-DD', default: '' }

	/**
	 * @param {Partial<ViewCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Explicit repository URI */ this.repo
		/** @type {string} Chat ID for prefix sharding */ this.chatId
		/** @type {string} Date YYYY-MM-DD */ this.date
	}

	async *run() {
		const targetRepo = resolveTargetRepo(this.repo, this.chatId)
		const chat = new ChatRepoModel({ repo: targetRepo }, { db: this.$db })
		const dateStr = this.date || new Date().toISOString().slice(0, 10)
		const messages = await chat.listDay(dateStr)
		if (messages.length === 0) {
			yield show(`No messages for ${dateStr}`, 'info')
		} else {
			for (const msg of messages) {
				yield show(`[${msg.timestamp}] ${msg.author}: ${msg.text}`, 'info')
			}
		}
		return result({ ok: true, date: dateStr, messages })
	}
}

/**
 * Subcommand: Crystallize a chat message into a document or todo.md.
 */
export class CrystallizeCommand extends ModelAsApp {
	static alias = 'crystallize'
	static UI = { crystallized: 'Crystallized into {targetDocUri}' }
	static msgUri = { help: 'Source message URI', default: '' }
	static targetDocUri = { help: 'Target document URI', default: '' }
	static kind = { help: 'Entry kind: todo | note', default: 'todo' }

	/**
	 * @param {Partial<CrystallizeCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Source message URI */ this.msgUri
		/** @type {string} Target document URI */ this.targetDocUri
		/** @type {string} Entry kind */ this.kind
	}

	async *run() {
		const crystallizer = new CrystallizeModel({}, { db: this.$db })
		const entry = await crystallizer.crystallize({
			msgUri: this.msgUri,
			targetDocUri: this.targetDocUri,
			kind: this.kind === 'todo' ? 'todo' : 'note',
		})
		yield show(this._.t(CrystallizeCommand.UI.crystallized, { targetDocUri: this.targetDocUri }), 'success')
		return result({ ok: true, entry })
	}
}

/**
 * Subcommand: Inspect peer branch sync state.
 */
export class SyncCommand extends ModelAsApp {
	static alias = 'sync'
	static UI = { synced: 'Sync state: {count} peer branches' }
	static repo = { help: 'Explicit repository URI', default: '' }
	static chatId = { help: 'Chat ID for prefix sharding', default: '' }

	/**
	 * @param {Partial<SendCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	/**
	 * @param {Partial<ViewCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	/**
	 * @param {Partial<SyncCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Explicit repository URI */ this.repo
		/** @type {string} Chat ID for prefix sharding */ this.chatId
	}

	async *run() {
		const targetRepo = resolveTargetRepo(this.repo, this.chatId)
		const sync = new PeerGitSyncModel({ repo: targetRepo }, { db: this.$db })
		const state = await sync.getSyncState()
		const count = Object.keys(state.branches).length
		yield show(this._.t(SyncCommand.UI.synced, { count }), 'info')
		return result({ ok: true, state })
	}
}

/**
 * Subcommand: Poll remote Git repository for new messages and notify.
 */
export class WatchCommand extends ModelAsApp {
	static alias = 'watch'
	static UI = {
		watching: 'Watching {repo} every {interval}s...',
		fetching: 'Fetching {repo}...',
		waiting: 'Waiting {interval}s (last check {time})...',
		upToDate: 'Up to date ({time})',
		received: '[{time}] {author}: {text}',
		syncWarning: 'Sync warning: {message}',
	}
	static repo = { help: 'Explicit repository URI', default: '.' }
	static chatId = { help: 'Chat ID for prefix sharding', default: '' }
	static interval = { help: 'Polling interval in seconds (10-15 recommended)', default: 12 }
	static once = { help: 'Run a single poll tick and exit', default: false }
	static maxTicks = { help: 'Maximum polling ticks (0 = unlimited)', default: 0 }
	static limit = { help: 'Initial history messages count', default: 10 }
	static author = { help: 'Current user author name for highlighting own messages', default: '' }
	static color = { help: 'Colorize author names in terminal', default: true }

	/**
	 * @param {Partial<WatchCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions> & { git?: any, notify?: any }} [options]
	 */
	/**
	 * @param {Partial<SendCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	/**
	 * @param {Partial<ViewCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	/**
	 * @param {Partial<SyncCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Explicit repository URI */ this.repo
		/** @type {string} Chat ID for prefix sharding */ this.chatId
		/** @type {number} Polling interval in seconds */ this.interval
		/** @type {boolean} Run a single poll tick and exit */ this.once
		/** @type {number} Maximum polling ticks */ this.maxTicks
		/** @type {number} Initial history messages count */ this.limit
		/** @type {string} Current user author name */ this.author
		/** @type {boolean} Colorize author names in terminal */ this.color
		/** @type {any} Optional Git transport port */ this.$git = options.git || null
		/** @type {any} Optional Notifier port */ this.$notify = options.notify || null
	}

	/**
	 * Formats a sync error into a concise, actionable warning message.
	 * @param {any} err
	 * @returns {string}
	 */
	#formatSyncWarning(err) {
		const msg = String(err?.message || 'Sync failed').split('\n')[0]
		if (err?.hint && !msg.includes(err.hint)) {
			return `${msg} (${err.hint})`
		}
		return msg
	}

	/**
	 * Formats ISO timestamp into HH:MM.
	 * @param {string} [timestamp]
	 * @returns {string}
	 */
	#formatTime(timestamp) {
		const match = String(timestamp || '').match(/T(\d{2}:\d{2})/)
		if (match) return match[1]
		return new Date().toTimeString().slice(0, 5)
	}

	/**
	 * Applies a deterministic ANSI color to an author name.
	 * @param {string} author
	 * @returns {string}
	 */
	#colorizeAuthor(author) {
		if (!this.color) return author
		const palette = ['\x1b[36m', '\x1b[32m', '\x1b[33m', '\x1b[35m', '\x1b[34m', '\x1b[96m']
		let hash = 0
		for (let i = 0; i < author.length; i += 1) {
			hash = (hash * 31 + author.charCodeAt(i)) >>> 0
		}
		const code = palette[hash % palette.length]
		return `${code}${author}\x1b[0m`
	}

	/**
	 * Formats a message line with visual separation for own vs peer messages.
	 * @param {{ time: string, author: string, text: string }} msg
	 * @returns {{ line: string, level: 'info' | 'success' }}
	 */
	#formatMessageLine({ time, author, text }) {
		const isOwn = Boolean(this.author && author === this.author)
		const prefix = isOwn ? '  → ' : '◀ '
		const displayAuthor = this.#colorizeAuthor(author)
		const body = this._.t(WatchCommand.UI.received, { time, author: displayAuthor, text })
		return {
			line: `\n${prefix}${body}`,
			level: isOwn ? 'info' : 'success',
		}
	}

	/**
	 * Yields initial history messages for today without triggering OS notifications.
	 * @param {ChatRepoModel} chat
	 * @param {Set<string>} seen
	 */
	async *#showInitialHistory(chat, seen) {
		const today = new Date().toISOString().slice(0, 10)
		const messages = await chat.listDay(today)
		for (const msg of messages) {
			seen.add(msg.uri)
		}
		const maxHistory = Math.max(0, Number(this.limit ?? 10))
		const slice = maxHistory > 0 ? messages.slice(-maxHistory) : []
		for (const msg of slice) {
			const { line, level } = this.#formatMessageLine({
				time: this.#formatTime(msg.timestamp),
				author: msg.author || 'peer',
				text: msg.text || msg.uri,
			})
			yield show(line, level)
		}
	}

	/**
	 * Loads, yields, and notifies newly pulled messages.
	 * @param {string[]} newFiles
	 * @param {any[]} received
	 * @param {Set<string>} seen
	 */
	async *#deliverMessages(newFiles, received, seen) {
		for (const uri of newFiles) {
			if (seen.has(uri)) continue
			seen.add(uri)
			const raw = await this.$db.loadDocument(uri, '')
			const parsed = parseMessageMarkdown(String(raw))
			received.push({ uri, ...parsed })
			const { line, level } = this.#formatMessageLine({
				time: this.#formatTime(parsed.timestamp),
				author: parsed.author || 'peer',
				text: parsed.text || uri,
			})
			yield show(line, level)
			if (this.$notify) {
				await this.$notify.notify({
					title: parsed.author || 'New message',
					body: parsed.text || uri,
				})
			}
		}
	}

	/**
	 * Yields any new local messages not yet seen in the stream.
	 * @param {ChatRepoModel} chat
	 * @param {any[]} received
	 * @param {Set<string>} seen
	 */
	async *#deliverLocalMessages(chat, received, seen) {
		const today = new Date().toISOString().slice(0, 10)
		const messages = await chat.listDay(today)
		for (const msg of messages) {
			if (seen.has(msg.uri)) continue
			seen.add(msg.uri)
			received.push(msg)
			const { line, level } = this.#formatMessageLine({
				time: this.#formatTime(msg.timestamp),
				author: msg.author || 'me',
				text: msg.text || msg.uri,
			})
			yield show(line, level)
		}
	}

	/**
	 * Waits between poll ticks while updating spinner countdown every second.
	 * @param {string} now
	 */
	async *#waitWithCountdown(now) {
		let remainingMs = Math.max(0, Number(this.interval || 12) * 1000)
		while (remainingMs > 0) {
			const sec = Math.ceil(remainingMs / 1000)
			yield progress(this._.t(WatchCommand.UI.waiting, { interval: sec, time: now }), 0, {
				type: 'spinner',
				id: 'watch',
			})
			const step = Math.min(1000, remainingMs)
			await new Promise((r) => setTimeout(r, step))
			remainingMs -= step
		}
	}

	/**
	 * Polls remote Git repository and yields received messages.
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
	 */
	async *run() {
		const targetRepo = resolveTargetRepo(this.repo, this.chatId)
		const chat = new ChatRepoModel({ repo: targetRepo }, { db: this.$db })
		const sync = new PeerGitSyncModel({ repo: targetRepo }, { db: this.$db, git: this.$git })
		yield show(this._.t(WatchCommand.UI.watching, { repo: targetRepo, interval: this.interval }), 'info')

		const seen = new Set()
		yield* this.#showInitialHistory(chat, seen)
		yield show('', 'info')

		const received = []
		const limit = this.once ? 1 : Number(this.maxTicks || 0)
		let ticks = 0
		/** @type {any} */
		let lastError = null

		while (limit === 0 || ticks < limit) {
			ticks += 1
			const now = new Date().toTimeString().slice(0, 8)
			yield progress(this._.t(WatchCommand.UI.fetching, { repo: targetRepo }), 0, { type: 'spinner', id: 'watch' })
			try {
				const newFiles = await sync.pullUpdates()
				lastError = null
				if (newFiles.length > 0) {
					yield progress('', 0, { type: 'spinner', stop: 'success', id: 'watch' })
					yield* this.#deliverMessages(newFiles, received, seen)
					yield show('', 'info')
				}
				yield* this.#deliverLocalMessages(chat, received, seen)
				if (newFiles.length === 0 && limit > 0 && ticks >= limit) {
					yield progress(this._.t(WatchCommand.UI.upToDate, { time: now }), 0, { type: 'spinner', stop: 'success', id: 'watch' })
				}
			} catch (err) {
				lastError = err
				yield progress('', 0, { type: 'spinner', stop: true, id: 'watch' })
				yield show(this._.t(WatchCommand.UI.syncWarning, { message: this.#formatSyncWarning(err) }), 'warn')
			}
			if (limit === 0 || ticks < limit) {
				yield* this.#waitWithCountdown(now)
			}
		}

		if (this.once && lastError) {
			return result({
				ok: false,
				error: String(lastError?.message || 'Sync failed'),
				code: lastError?.code || 'SYNC_ERROR',
				hint: lastError?.hint || '',
				received,
			})
		}
		return result({ ok: true, received })
	}
}

/**
 * Subcommand: Manage data-driven we/ circles in $db config.
 */
export class CirclesCommand extends ModelAsApp {
	static alias = 'circles'
	static UI = {
		listed: 'Configured circles: {circles}',
		added: 'Added circle "{circle}". Active: {circles}',
		removed: 'Removed circle "{circle}". Active: {circles}',
		updated: 'Updated circles: {circles}',
	}
	static action = {
		help: 'Action to execute (list, add, remove, set)',
		options: ['list', 'add', 'remove', 'set'],
		default: 'list',
	}
	static circle = { help: 'Circle name for add/remove action', default: '' }
	static circles = { help: 'Comma-separated circles for set action', default: '' }

	/**
	 * @param {Partial<CirclesCommand>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Action to execute */ this.action
		/** @type {string} Circle name */ this.circle
		/** @type {string} Comma-separated circles */ this.circles
	}

	async *run() {
		const book = new FractalContactBookModel({}, { db: this.$db })
		const act = String(this.action || 'list').toLowerCase()
		if (act === 'add') {
			const res = await book.addCircle(this.circle)
			yield show(this._.t(CirclesCommand.UI.added, { circle: res.circle, circles: res.circles.join(', ') }), 'success')
			return result({ ok: true, ...res })
		}
		if (act === 'remove') {
			const res = await book.removeCircle(this.circle)
			yield show(this._.t(CirclesCommand.UI.removed, { circle: res.circle, circles: res.circles.join(', ') }), 'success')
			return result({ ok: true, ...res })
		}
		if (act === 'set') {
			const circles = await book.setCircles(this.circles)
			yield show(this._.t(CirclesCommand.UI.updated, { circles: circles.join(', ') }), 'success')
			return result({ ok: true, circles })
		}
		const circles = await book.resolveCircles()
		yield show(this._.t(CirclesCommand.UI.listed, { circles: circles.join(', ') }), 'info')
		return result({ ok: true, circles })
	}
}

/**
 * Main polymorphic OLMUI application controller for @nan0web/communication.app.
 */
export class CommunicationApp extends ModelAsApp {
	static alias = 'nan0com'
	static UI = { title: '7iOS.CoCreation — Sovereign Git Messenger' }

	static command = {
		help: 'Command to execute',
		options: [InitCommand, CirclesCommand, SendCommand, ViewCommand, CrystallizeCommand, SyncCommand, WatchCommand],
		positional: true,
		default: ViewCommand,
	}

	/**
	 * @param {Partial<CommunicationApp>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {ModelAsApp} Active subcommand instance */ this.command
	}

	/**
	 * Delegates execution polymorphically to the active subcommand model.
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
	 */
	async *run() {
		if (this.help || !this.command || typeof this.command.run !== 'function') {
			return yield* super.run()
		}
		return yield* this.command.run()
	}
}
