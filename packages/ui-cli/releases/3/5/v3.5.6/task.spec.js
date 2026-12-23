import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { bootstrapApp } from '../../../../src/ui/bootstrapApp.js'
import DB from '@nan0web/db'
import { show, log, progress, result } from '@nan0web/ui'

/**
 * Capture process.stdout.write and process.stderr.write during an async callback.
 * @param {() => Promise<void>} fn
 * @returns {Promise<{ stdout: string, stderr: string }>}
 */
async function captureStreams(fn) {
	const out = []
	const err = []
	const origOut = process.stdout.write.bind(process.stdout)
	const origErr = process.stderr.write.bind(process.stderr)
	process.stdout.write = (chunk) => {
		out.push(String(chunk))
		return true
	}
	process.stderr.write = (chunk) => {
		err.push(String(chunk))
		return true
	}
	try {
		await fn()
	} finally {
		process.stdout.write = origOut
		process.stderr.write = origErr
	}
	return { stdout: out.join(''), stderr: err.join('') }
}

describe('Release v3.5.6: log & progress to stderr, show & result to stdout', () => {
	it('writes progress and log intents to stderr while keeping show and result in stdout', async () => {
		class StreamTestApp {
			async *run() {
				yield progress('Working...', 1, { total: 1, stop: true })
				yield log('info', 'LOG_MARKER_STDERR')
				yield show('{"ok":true}', 'info')
				yield result({ value: 42 }, true)
			}
		}

		const db = new DB()
		const { stdout, stderr } = await captureStreams(async () => {
			await bootstrapApp(StreamTestApp, { db, argv: [], noExit: true })
		})

		assert.match(stderr, /LOG_MARKER_STDERR/, 'log intent must write to stderr')
		assert.match(stderr, /Working\.\.\./, 'progress intent must write to stderr')
		assert.doesNotMatch(stdout, /LOG_MARKER_STDERR/, 'log intent must NOT leak to stdout')
		assert.doesNotMatch(stdout, /Working\.\.\./, 'progress intent must NOT leak to stdout')
		assert.match(stdout, /\{"ok":true\}/, 'show intent must write to stdout')
		assert.match(stdout, /"value": 42/, 'result intent must write to stdout')
	})
})
