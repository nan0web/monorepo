import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import LogConsole from '../../../../src/Console.js'
import Logger from '../../../../src/Logger.js'

/**
 * Створює легкий in-memory потік для перевірки маршрутизації без мавпо-патчингу process.
 * @param {Object} [opts={}]
 * @param {boolean} [opts.isTTY=false]
 * @param {number} [opts.columns=80]
 * @param {number} [opts.rows=24]
 */
function createMemoryStream({ isTTY = false, columns = 80, rows = 24 } = {}) {
	const chunks = []
	return {
		isTTY,
		columns,
		rows,
		chunks,
		/** @param {string} chunk */
		write(chunk) {
			chunks.push(String(chunk))
			return true
		},
		getWindowSize() {
			return [columns, rows]
		},
		text() {
			return chunks.join('')
		},
	}
}

describe('@nan0web/log v3.5.0 — Поліморфні stdout / stderr потоки', () => {
	it('LogConsole маршрутизує info у stdout, а debug / log / warn / error у stderr', () => {
		const stdout = createMemoryStream()
		const stderr = createMemoryStream()
		const con = new LogConsole({ stdout, stderr })

		con.info('hello out')
		con.debug('dbg msg')
		con.log('log msg')
		con.warn('warn msg')
		con.error('err msg')

		assert.equal(stdout.text(), 'hello out\n')
		assert.equal(stderr.text(), 'dbg msg\nlog msg\nwarn msg\nerr msg\n')
	})

	it('LogConsole додає prefix при записі у stdout / stderr', () => {
		const stdout = createMemoryStream()
		const stderr = createMemoryStream()
		const con = new LogConsole({ stdout, stderr, prefix: '[app]' })

		con.info('ready')
		con.warn('careful')

		assert.equal(stdout.text(), '[app] ready\n')
		assert.equal(stderr.text(), '[app] careful\n')
	})

	it('LogConsole зберігає зворотну сумісність із console, якщо потоки не задані', () => {
		const calls = []
		const mockConsole = {
			debug: (...a) => calls.push(['debug', ...a]),
			info: (...a) => calls.push(['info', ...a]),
			log: (...a) => calls.push(['log', ...a]),
			warn: (...a) => calls.push(['warn', ...a]),
			error: (...a) => calls.push(['error', ...a]),
		}
		const con = new LogConsole({ console: /** @type {any} */ (mockConsole) })

		con.info('a')
		con.error('b')

		assert.deepEqual(calls, [
			['info', 'a'],
			['error', 'b'],
		])
	})

	it('Logger прокидає stdout / stderr у LogConsole і маршрутизує рівні правильно', () => {
		const stdout = createMemoryStream({ isTTY: true })
		const stderr = createMemoryStream({ isTTY: false })
		const logger = new Logger({ level: 'debug', stdout, stderr, chromo: false })

		logger.info('data out')
		logger.debug('diag debug')
		logger.log('diag log')
		logger.warn('diag warn')
		logger.error('diag err')
		logger.success('ok out')

		assert.match(stdout.text(), /data out/)
		assert.match(stdout.text(), /ok out/)
		assert.match(stderr.text(), /diag debug/)
		assert.match(stderr.text(), /diag log/)
		assert.match(stderr.text(), /diag warn/)
		assert.match(stderr.text(), /diag err/)
		assert.doesNotMatch(stdout.text(), /diag /)
		assert.doesNotMatch(stderr.text(), /data out|ok out/)
	})

	it('Logger.write та Logger.writeErr пишуть у інжектовані потоки з урахуванням isTTY', () => {
		const stdout = createMemoryStream({ isTTY: false })
		const stderr = createMemoryStream({ isTTY: true })
		const logger = new Logger({ stdout, stderr })

		logger.write('\x1b[32mgreen\x1b[0m')
		logger.writeErr('\x1b[31mred\x1b[0m')

		assert.equal(stdout.text(), 'green')
		assert.equal(stderr.text(), '\x1b[31mred\x1b[0m')
	})

	it('Logger надає публічні гетери isTTY, errIsTTY, columns, rows з інжектованих потоків', () => {
		const stdout = createMemoryStream({ isTTY: true, columns: 120, rows: 40 })
		const stderr = createMemoryStream({ isTTY: false, columns: 100, rows: 30 })
		const logger = new Logger({ stdout, stderr })

		assert.equal(logger.stdout, stdout)
		assert.equal(logger.stderr, stderr)
		assert.equal(logger.isTTY, true)
		assert.equal(logger.errIsTTY, false)
		assert.equal(logger.columns, 120)
		assert.equal(logger.rows, 40)
		assert.deepEqual(logger.getWindowSize(), [120, 40])
	})

	it('Logger визначає chromo за замовчуванням із інжектованого stdout.isTTY', () => {
		const ttyLogger = new Logger({ stdout: createMemoryStream({ isTTY: true }) })
		const pipeLogger = new Logger({ stdout: createMemoryStream({ isTTY: false }) })

		assert.equal(ttyLogger.chromo, true)
		assert.equal(pipeLogger.chromo, false)
	})
})
