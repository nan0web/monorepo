import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { ChatRepoModel, SendCommand, WatchCommand } from '../index.js'

/**
 * Drains an async generator and returns its final return value.
 * @param {AsyncGenerator} gen
 */
async function collect(gen) {
	let step = await gen.next()
	while (!step.done) {
		step = await gen.next()
	}
	return step.value
}

describe('CommunicationApp — Git Sync & Watch (In-Memory)', () => {
	it('avoids same-millisecond filename collisions and skips README.md when skipIndex is true', async () => {
		const db = new DB()
		await db.connect()

		const chat = new ChatRepoModel({ repo: '.' }, { db })
		const ts = '2026-12-03T12:00:00.000Z'

		const first = await chat.sendMessage({ author: 'yaro', text: 'First', timestamp: ts, skipIndex: true })
		const second = await chat.sendMessage({ author: 'yaro', text: 'Second', timestamp: ts, skipIndex: true })

		assert.notEqual(first.uri, second.uri)
		assert.match(second.filename, /-yaro-1\.md$/)
		assert.equal(await db.loadDocument('chat/2026/12/03/README.md', null), null)
	})

	it('SendCommand saves message and pushes via injected $git port', async () => {
		const db = new DB()
		await db.connect()

		const pushed = []
		const git = {
			async commitAndPush(uri, message) {
				pushed.push({ uri, message })
				return { ok: true }
			},
		}

		const cmd = new SendCommand(
			{ repo: '.', author: 'yaro', text: 'Hello GitLab!', timestamp: '2026-12-03T12:01:00.000Z' },
			{ db, git },
		)

		const res = await collect(cmd.run())

		assert.equal(res.data.ok, true)
		assert.equal(pushed.length, 1)
		assert.equal(pushed[0].uri, res.data.message.uri)
		assert.match(pushed[0].message, /yaro/)
	})

	it('WatchCommand pulls new messages and triggers cross-platform $notify port', async () => {
		const db = new DB()
		await db.connect()

		const msgUri = 'chat/2026/12/03/120200000-friend.md'
		const notifications = []
		const git = {
			async fetchAndPullRebase() {
				await db.saveDocument(
					msgUri,
					['---', 'author: friend', 'timestamp: 2026-12-03T12:02:00.000Z', '---', '', 'Hi from Windows!'].join('\n'),
				)
				return [msgUri]
			},
		}
		const notify = {
			async notify(payload) {
				notifications.push(payload)
			},
		}

		const cmd = new WatchCommand({ repo: '.', once: true }, { db, git, notify })

		const res = await collect(cmd.run())

		assert.equal(res.data.ok, true)
		assert.equal(res.data.received.length, 1)
		assert.deepEqual(notifications, [{ title: 'friend', body: 'Hi from Windows!' }])
	})

	it('WatchCommand handles pullUpdates error gracefully without crashing', async () => {
		const db = new DB()
		await db.connect()

		const git = {
			async fetchAndPullRebase() {
				const err = new Error('SSH authentication failed')
				err.code = 'SSH_AUTH_FAILED'
				err.hint = 'Run ssh -T git@gitlab.com and ssh-add'
				throw err
			},
		}

		const cmd = new WatchCommand({ repo: '.', once: true }, { db, git })
		const res = await collect(cmd.run())

		assert.equal(res.data.ok, false)
		assert.equal(res.data.code, 'SSH_AUTH_FAILED')
		assert.match(res.data.hint, /ssh -T git@gitlab\.com/)
	})

	it('WatchCommand yields progress spinner intents during fetch and completion', async () => {
		const db = new DB()
		await db.connect()

		const git = {
			async fetchAndPullRebase() {
				return []
			},
		}

		const cmd = new WatchCommand({ repo: '.', once: true }, { db, git })
		const gen = cmd.run()
		const intents = []
		let step = await gen.next()
		while (!step.done) {
			intents.push(step.value)
			step = await gen.next()
		}

		const progressIntents = intents.filter((i) => i?.type === 'progress')
		assert.ok(progressIntents.some((i) => i.options?.type === 'spinner' && !i.options?.stop))
		assert.ok(progressIntents.some((i) => i.options?.stop))
	})

	it('WatchCommand displays initial history (--limit), tracks local messages, and formats [HH:MM] author: text', async () => {
		const db = new DB()
		await db.connect()

		const chat = new ChatRepoModel({ repo: '.' }, { db })
		const today = new Date().toISOString().slice(0, 10)
		await chat.sendMessage({
			author: 'yaro',
			text: 'Initial local message',
			timestamp: `${today}T10:15:00.000Z`,
			skipIndex: true,
		})

		const notified = []
		const notify = {
			async notify(payload) {
				notified.push(payload)
			},
		}

		let ticks = 0
		const git = {
			async fetchAndPullRebase() {
				ticks += 1
				if (ticks === 2) {
					await chat.sendMessage({
						author: 'yaro',
						text: 'New local reply',
						timestamp: `${today}T10:16:00.000Z`,
						skipIndex: true,
					})
				}
				return []
			},
		}

		const cmd = new WatchCommand({ repo: '.', interval: 0.001, maxTicks: 2, limit: 10, author: 'yaro', color: false }, { db, git, notify })
		const intents = []
		const gen = cmd.run()
		let step = await gen.next()
		while (!step.done) {
			intents.push(step.value)
			step = await gen.next()
		}

		const shown = intents.filter((i) => i?.type === 'show').map((i) => i.message)
		assert.ok(shown.some((m) => m.includes('  → [10:15] yaro: Initial local message')), `Expected own message prefix in ${JSON.stringify(shown)}`)
		assert.equal(notified.length, 0)
	})

	it('WatchCommand & ChatRepoModel.listDay handle ENOENT when today directory does not exist yet', async () => {
		const db = new DB()
		await db.connect()
		const origListDir = db.listDir.bind(db)
		db.listDir = async (uri, ...args) => {
			try {
				const entries = await origListDir(uri, ...args)
				if (entries.length === 0) {
					const err = new Error(`ENOENT: no such file or directory, scandir '${uri}'`)
					err.code = 'ENOENT'
					throw err
				}
				return entries
			} catch (err) {
				throw err
			}
		}

		const chat = new ChatRepoModel({ repo: '.' }, { db })
		const emptyDay = await chat.listDay('2026-12-05')
		assert.deepEqual(emptyDay, [])

		const git = {
			async fetchAndPullRebase() {
				return []
			},
		}
		const cmd = new WatchCommand({ repo: '.', once: true }, { db, git })
		const res = await collect(cmd.run())
		assert.equal(res.data.ok, true)
		assert.deepEqual(res.data.received, [])
	})

	it('WatchCommand shows recent messages from previous days when today is empty', async () => {
		const db = new DB()
		await db.connect()

		const chat = new ChatRepoModel({ repo: '.' }, { db })
		const now = new Date()
		const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
		const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

		await chat.sendMessage({
			author: 'friend',
			text: 'Older message',
			timestamp: `${twoDaysAgo}T09:00:00.000Z`,
			skipIndex: true,
		})
		await chat.sendMessage({
			author: 'yaro',
			text: 'Yesterday message',
			timestamp: `${yesterday}T18:30:00.000Z`,
			skipIndex: true,
		})

		const git = {
			async fetchAndPullRebase() {
				return []
			},
		}
		const cmd = new WatchCommand({ repo: '.', once: true, limit: 5, author: 'yaro', color: false }, { db, git })
		const intents = []
		const gen = cmd.run()
		let step = await gen.next()
		while (!step.done) {
			intents.push(step.value)
			step = await gen.next()
		}

		const shown = intents.filter((i) => i?.type === 'show').map((i) => i.message)
		const olderIdx = shown.findIndex((m) => m.includes('Older message'))
		const yesterdayIdx = shown.findIndex((m) => m.includes('Yesterday message'))
		assert.ok(olderIdx !== -1, `Expected older message in ${JSON.stringify(shown)}`)
		assert.ok(yesterdayIdx !== -1, `Expected yesterday message in ${JSON.stringify(shown)}`)
		assert.ok(olderIdx < yesterdayIdx, 'Expected chronological order (older before yesterday)')
	})
})
