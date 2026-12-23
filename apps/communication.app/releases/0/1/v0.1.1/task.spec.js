import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { GitTransport } from '../../../../src/infra/GitTransport.js'
import { WatchCommand } from '../../../../src/index.js'

/**
 * Collects all yielded intents and final result from an async generator.
 * @param {AsyncGenerator} gen
 */
async function collectAll(gen) {
	const intents = []
	let step = await gen.next()
	while (!step.done) {
		intents.push(step.value)
		step = await gen.next()
	}
	return { intents, result: step.value }
}

describe('Release v0.1.1 — Git/SSH Error Handling (@nan0web/communication.app)', () => {
	describe('Задача 1: Класифікація Git/SSH-помилок у GitTransport', () => {
		it('перехоплює Permission denied (publickey) у fetchAndPullRebase і додає SSH-підказку', async () => {
			const git = new GitTransport({
				cwd: '.',
				async execGit() {
					const err = new Error(
						[
							'Command failed: git fetch',
							'git@gitlab.com: Permission denied (publickey).',
							'fatal: Could not read from remote repository.',
						].join('\n'),
					)
					err.stderr = 'git@gitlab.com: Permission denied (publickey).\nfatal: Could not read from remote repository.'
					throw err
				},
			})

			await assert.rejects(
				() => git.fetchAndPullRebase(),
				(err) => {
					assert.equal(err.code, 'SSH_AUTH_FAILED')
					assert.match(err.hint, /ssh -T git@gitlab\.com/)
					assert.match(err.hint, /ssh-add/)
					assert.doesNotMatch(err.message, /at ChildProcess/)
					return true
				},
			)
		})

		it('класифікує тимчасові збої мережі як NETWORK_ERROR у fetchAndPullRebase та commitAndPush', async () => {
			const git = new GitTransport({
				cwd: '.',
				async execGit(args) {
					if (args[0] === 'fetch' || args[0] === 'push') {
						const err = new Error('fatal: unable to access: Could not resolve host: gitlab.com')
						err.stderr = 'fatal: unable to access: Could not resolve host: gitlab.com'
						throw err
					}
					return ''
				},
			})

			await assert.rejects(
				() => git.fetchAndPullRebase(),
				(err) => err.code === 'NETWORK_ERROR' && typeof err.hint === 'string' && err.hint.length > 0,
			)

			await assert.rejects(
				() => git.commitAndPush('chat/2026/12/03/msg.md', 'chat: msg'),
				(err) => err.code === 'NETWORK_ERROR' && typeof err.hint === 'string' && err.hint.length > 0,
			)
		})

		it('передає --autostash у git pull --rebase в fetchAndPullRebase та commitAndPush при наявності локальних змін (.sync-state.nan0)', async () => {
			const calls = []
			let pushAttempts = 0
			const git = new GitTransport({
				cwd: '.',
				async execGit(args) {
					calls.push(args)
					if (args[0] === 'diff') return 'chat/2026/12/04/msg.md'
					if (args[0] === 'push') {
						pushAttempts += 1
						if (pushAttempts === 1) {
							throw new Error('rejected: non-fast-forward')
						}
					}
					return ''
				},
			})

			await git.fetchAndPullRebase()
			await git.commitAndPush('chat/2026/12/04/msg.md', 'chat: msg')

			const pullCalls = calls.filter((args) => args[0] === 'pull')
			assert.equal(pullCalls.length, 2)
			for (const args of pullCalls) {
				assert.ok(args.includes('--rebase'), `Expected --rebase in ${JSON.stringify(args)}`)
				assert.ok(args.includes('--autostash'), `Expected --autostash in ${JSON.stringify(args)}`)
			}
		})
	})

	describe('Задача 2: Стійкість WatchCommand до помилок синхронізації', () => {
		it('не падає зі стектрейсом при SSH_AUTH_FAILED у режимі once: true, а виводить підказку', async () => {
			const db = new DB()
			await db.connect()

			const git = new GitTransport({
				cwd: '.',
				async execGit() {
					const err = new Error('Command failed: git fetch')
					err.stderr = 'git@gitlab.com: Permission denied (publickey).\nfatal: Could not read from remote repository.'
					throw err
				},
			})

			const cmd = new WatchCommand({ repo: '.', once: true }, { db, git })
			const { intents, result } = await collectAll(cmd.run())

			const warnIntent = intents.find((i) => i?.type === 'show' && i?.level === 'warn')
			assert.ok(warnIntent, 'Expected a warning intent to be yielded')
			const rendered = JSON.stringify(warnIntent)
			assert.match(rendered, /ssh -T git@gitlab\.com/)
			assert.equal(result.data.ok, false)
			assert.equal(result.data.code, 'SSH_AUTH_FAILED')
		})

		it('продовжує цикл watch після тимчасового збою мережі та отримує повідомлення на наступному тіку', async () => {
			const db = new DB()
			await db.connect()

			const msgUri = 'chat/2026/12/03/212100000-friend.md'

			let calls = 0
			const git = new GitTransport({
				cwd: '.',
				async execGit(args) {
					if (args[0] === 'fetch') {
						calls += 1
						if (calls === 1) {
							const err = new Error('Connection timed out')
							err.stderr = 'ssh: connect to host gitlab.com port 22: Operation timed out'
							throw err
						}
						return ''
					}
					if (args[0] === 'diff') {
						await db.saveDocument(
							msgUri,
							['---', 'author: friend', 'timestamp: 2026-12-03T21:21:00.000Z', '---', '', 'Back online!'].join('\n'),
						)
						return msgUri
					}
					return ''
				},
			})

			const cmd = new WatchCommand({ repo: '.', interval: 0.001, maxTicks: 2 }, { db, git })
			const { intents, result } = await collectAll(cmd.run())

			assert.equal(calls, 2)
			assert.equal(result.data.received.length, 1)
			assert.equal(result.data.received[0].text, 'Back online!')
			assert.ok(intents.some((i) => JSON.stringify(i).includes('Back online!')))
		})
	})

	describe('Задача 3: Живий UI-прогрес (progress spinner) у WatchCommand', () => {
		it('емітить progress-спінер під час fetch, паузи очікування та зупиняє його при завершенні', async () => {
			const db = new DB()
			await db.connect()

			const git = new GitTransport({
				cwd: '.',
				async execGit() {
					return ''
				},
			})

			const cmd = new WatchCommand({ repo: '.', interval: 0.001, maxTicks: 2 }, { db, git })
			const { intents } = await collectAll(cmd.run())

			const progressIntents = intents.filter((i) => i?.type === 'progress')
			assert.ok(progressIntents.some((i) => /Fetching/i.test(i.message) && i.options?.type === 'spinner'))
			assert.ok(progressIntents.some((i) => /Waiting/i.test(i.message) && i.options?.type === 'spinner'))
			assert.ok(progressIntents.some((i) => i.options?.stop))
		})

		it('оновлює лічильник секунд Waiting Ns у зворотному відліку щосекунди', async () => {
			const db = new DB()
			await db.connect()

			const git = new GitTransport({
				cwd: '.',
				async execGit() {
					return ''
				},
			})

			const cmd = new WatchCommand({ repo: '.', interval: 1.1, maxTicks: 2 }, { db, git })
			const { intents } = await collectAll(cmd.run())

			const waitingMessages = intents
				.filter((i) => i?.type === 'progress' && /Waiting \d+s/i.test(i.message))
				.map((i) => i.message)
			assert.ok(waitingMessages.some((m) => /Waiting 2s/i.test(m)))
			assert.ok(waitingMessages.some((m) => /Waiting 1s/i.test(m)))
		})
	})
})
