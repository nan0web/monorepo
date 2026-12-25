import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ImageOcrPort } from '../../../../src/ports/ImageOcrPort.js'

describe('Release v3.7.6 — Cached Swift Vision OCR binary', () => {
	it('ImageOcrPort exposes _ensureMacVisionBinary() and _runMacVision()', () => {
		assert.equal(typeof ImageOcrPort._ensureMacVisionBinary, 'function')
		assert.equal(typeof ImageOcrPort._runMacVision, 'function')
	})
})
