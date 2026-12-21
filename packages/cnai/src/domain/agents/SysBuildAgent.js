import { Model } from '@nan0web/types'
import { progress, result } from '@nan0web/ui'
import { spawn as defaultSpawn } from '../../ports/spawn.js'

/**
 * SysBuildAgent — executes system build commands and streams progress.
 */
export class SysBuildAgent extends Model {
	static alias = 'sys:build'

	static dir = {
		type: 'string',
		help: 'Directory to build',
		default: '.',
		positional: true,
	}

	static UI = {
		starting: 'Starting system build in {dir}...',
	}

	/**
	 * @param {Partial<SysBuildAgent>} [data={}] Initial state
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Directory to build */ this.dir
	}

	/**
	 * Wrapper for child_process.spawn to allow easier mocking in tests.
	 * @param {string} command
	 * @param {string[]} args
	 * @param {Record<string, any>} options
	 * @returns {any}
	 */
	spawn(command, args, options) {
		const fn = /** @type {any} */ (this._)['spawn'] || defaultSpawn
		return fn(command, args, options)
	}

	/**
	 * Runs the build process and yields progress intents.
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const t = this._.t
		yield progress(t(SysBuildAgent.UI.starting, { dir: this.dir }))

		let child
		try {
			child = this.spawn('npm', ['run', 'build'], {
				cwd: this.dir,
				stdio: ['ignore', 'pipe', 'pipe'],
				env: process.env,
			})
		} catch (/** @type {any} */ e) {
			return yield result({ success: false, logs: 'Spawn error: ' + e.message })
		}

		const spawnError = await new Promise((resolve) => {
			child.on('error', (/** @type {any} */ err) => resolve(err))
			setTimeout(() => resolve(null), 10)
		})

		if (spawnError) {
			return yield result({ success: false, logs: 'System error: ' + spawnError.message })
		}

		let logs = ''
		if (child.stdout) child.stdout.setEncoding('utf-8')
		if (child.stderr) child.stderr.setEncoding('utf-8')

		/**
		 * @param {any} stream
		 * @param {string} [prefix]
		 */
		async function* drain(stream, prefix = '') {
			if (!stream) return
			for await (const chunk of stream) {
				logs += chunk
				const lines = chunk.split('\n')
				for (const line of lines) {
					if (line.trim()) yield progress(prefix + line.trim())
				}
			}
		}

		if (child.stdout) yield* drain(child.stdout)
		if (child.stderr) yield* drain(child.stderr, 'ERR: ')

		return yield await new Promise((resolve) => {
			child.on('close', (/** @type {number} */ code) => {
				resolve(result({ success: code === 0, logs }))
			})
			child.on('error', (/** @type {any} */ err) => {
				logs += '\n' + err.message
				resolve(result({ success: false, logs, error: err.code }))
			})
		})
	}
}
