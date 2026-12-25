import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ImageOcrPort } from './ImageOcrPort.js'

describe('ImageOcrPort', () => {
	it('compiles macOS Vision binary once and reuses cached binary', async () => {
		const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visnyk-ocr-test-'))
		const calls = []
		const mockExec = async (cmd, args) => {
			calls.push({ cmd, args })
			if (cmd === 'swiftc') {
				const outIdx = args.indexOf('-o')
				fs.writeFileSync(args[outIdx + 1], 'mock-binary')
				return { stdout: '' }
			}
			return { stdout: '  Hello OCR  \n' }
		}

		try {
			const first = await ImageOcrPort._runMacVision('test.png', 'en', {
				cacheDir,
				execFile: mockExec,
			})
			assert.equal(first.text, 'Hello OCR')
			assert.equal(calls.length, 2)
			assert.equal(calls[0].cmd, 'swiftc')
			assert.ok(calls[1].cmd.startsWith(cacheDir))

			const second = await ImageOcrPort._runMacVision('test2.png', 'en', {
				cacheDir,
				execFile: mockExec,
			})
			assert.equal(second.text, 'Hello OCR')
			assert.equal(calls.length, 3)
			assert.equal(calls[2].cmd, calls[1].cmd)
		} finally {
			fs.rmSync(cacheDir, { recursive: true, force: true })
		}
	})

	it('falls back to swift -e if swiftc compilation fails', async () => {
		const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visnyk-ocr-fallback-'))
		const calls = []
		const mockExec = async (cmd, args) => {
			calls.push({ cmd, args })
			if (cmd === 'swiftc') {
				throw new Error('swiftc not found')
			}
			return { stdout: 'Fallback text\n' }
		}

		try {
			const res = await ImageOcrPort._runMacVision('test.png', 'auto', {
				cacheDir,
				execFile: mockExec,
			})
			assert.equal(res.text, 'Fallback text')
			assert.equal(calls[0].cmd, 'swiftc')
			assert.equal(calls[1].cmd, 'swift')
			assert.equal(calls[1].args[0], '-e')
		} finally {
			fs.rmSync(cacheDir, { recursive: true, force: true })
		}
	})
})
