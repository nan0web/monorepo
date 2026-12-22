import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { applySearchReplace, applyPatch } from './FileChangeProcessor.js'

describe('FileChangeProcessor SEARCH/REPLACE', () => {
	it('replaces block when SEARCH matches exactly once', () => {
		const orig = 'const a = 1\nconst b = 2\nconst c = 3\n'
		const patch = [
			'<<<<<<< SEARCH',
			'const b = 2',
			'=======',
			'const b = 42',
			'>>>>>>> REPLACE',
		].join('\n')

		assert.equal(applySearchReplace(orig, patch), 'const a = 1\nconst b = 42\nconst c = 3\n')
		assert.equal(applyPatch(orig, patch), 'const a = 1\nconst b = 42\nconst c = 3\n')
	})

	it('throws when SEARCH block is not found', () => {
		const orig = 'const a = 1\n'
		const patch = [
			'<<<<<<< SEARCH',
			'const missing = 999',
			'=======',
			'const missing = 0',
			'>>>>>>> REPLACE',
		].join('\n')

		assert.throws(() => applySearchReplace(orig, patch), /SEARCH block not found/)
	})

	it('throws ambiguous match error when SEARCH matches more than once', () => {
		const orig = 'const x = 1\nconst y = 2\nconst x = 1\n'
		const patch = [
			'<<<<<<< SEARCH',
			'const x = 1',
			'=======',
			'const x = 9',
			'>>>>>>> REPLACE',
		].join('\n')

		assert.throws(() => applySearchReplace(orig, patch), /ambiguous match: found 2 times/)
	})

	it('returns full content when no SEARCH/REPLACE marker is present', () => {
		const content = 'export const ok = true\n'
		assert.equal(applyPatch('old content', content), content)
	})
})
