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
		await db.saveDocument(
			msgUri,
			['---', 'author: friend', 'timestamp: 2026-12-03T12:02:00.000Z', '---', '', 'Hi from Windows!'].join('\n'),
		)

		const notifications = []
		const git = {
			async fetchAndPullRebase() {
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
})
