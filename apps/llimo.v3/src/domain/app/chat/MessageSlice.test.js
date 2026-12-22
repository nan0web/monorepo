import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { MESSAGE_SLICE_HELP, parseMessageSlice } from './MessageSlice.js'

describe('MessageSlice', () => {
	it('exports non-empty help text', () => {
		assert.ok(MESSAGE_SLICE_HELP.includes('2..5'))
		assert.ok(MESSAGE_SLICE_HELP.includes('-1'))
	})

	it('returns all indices for empty or missing spec', () => {
		assert.deepEqual(parseMessageSlice('', 4), [0, 1, 2, 3])
		assert.deepEqual(parseMessageSlice(undefined, 3), [0, 1, 2])
		assert.deepEqual(parseMessageSlice(null, 2), [0, 1])
		assert.deepEqual(parseMessageSlice('   ', 0), [])
	})

	it('parses single positive and negative indices', () => {
		assert.deepEqual(parseMessageSlice('1', 5), [0])
		assert.deepEqual(parseMessageSlice('2', 5), [1])
		assert.deepEqual(parseMessageSlice('-1', 5), [4])
		assert.deepEqual(parseMessageSlice('-2', 5), [3])
		assert.deepEqual(parseMessageSlice('99', 5), [])
		assert.deepEqual(parseMessageSlice('-99', 5), [])
	})

	it('parses closed and negative ranges', () => {
		assert.deepEqual(parseMessageSlice('2..5', 6), [1, 2, 3, 4])
		assert.deepEqual(parseMessageSlice('-3..-1', 5), [2, 3, 4])
		assert.deepEqual(parseMessageSlice('4..10', 5), [3, 4])
	})

	it('parses open-ended ranges', () => {
		assert.deepEqual(parseMessageSlice('2..', 5), [1, 2, 3, 4])
		assert.deepEqual(parseMessageSlice('..3', 5), [0, 1, 2])
		assert.deepEqual(parseMessageSlice('-2..', 5), [3, 4])
		assert.deepEqual(parseMessageSlice('..-1', 5), [0, 1, 2, 3, 4])
		assert.deepEqual(parseMessageSlice('..', 3), [0, 1, 2])
	})

	it('parses comma-separated lists and deduplicates', () => {
		assert.deepEqual(parseMessageSlice('2,5', 6), [1, 4])
		assert.deepEqual(parseMessageSlice('1,3..5,-1', 5), [0, 2, 3, 4])
		assert.deepEqual(parseMessageSlice('2,2,1..3', 5), [1, 0, 2])
	})

	it('throws on invalid index or 0', () => {
		assert.throws(() => parseMessageSlice('0', 5), /cannot be 0/)
		assert.throws(() => parseMessageSlice('abc', 5), /Invalid message index/)
		assert.throws(() => parseMessageSlice('1..2..3', 5), /Invalid message range/)
	})
})
