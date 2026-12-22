import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { applySearchReplace, applyPatch, processFileChanges } from './FileChangeProcessor.js'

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

describe('processFileChanges save verification & @get guard', () => {
	const UI = {
		files_to_save: 'Files to save:',
		saved_file: 'Saved file: {filename}',
		syntax_error: 'Error in {filename}: {error}',
		files_not_saved: '{count} file(s) not saved',
	}

	it('does not report success when db.saveFile returns false', async () => {
		const trace = []
		const shown = []
		const session = {
			autoVerify: true,
			_: {
				t: (tpl, vars = {}) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')),
				os: { exists: async () => false, readFile: async () => '' },
				db: { saveFile: async () => false },
			},
			logTrace: async (e) => trace.push(e),
		}
		const gen = processFileChanges(
			session,
			{ files: [{ filename: 'bin/check-package.sh', content: '#!/bin/bash\n' }] },
			UI
		)
		let step = await gen.next()
		while (!step.done) {
			shown.push(step.value)
			step = await gen.next()
		}
		assert.deepEqual(step.value, [])
		assert.equal(trace.length, 0)
		assert.ok(!shown.some((s) => String(s.message || s.content || '').includes('Saved file:')))
		assert.ok(shown.some((s) => s.level === 'error'))
	})

	it('skips saving a file when the same response also calls @get for it', async () => {
		let saveCalls = 0
		const shown = []
		const session = {
			autoVerify: true,
			_: {
				t: (tpl, vars = {}) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')),
				os: { exists: async () => false, readFile: async () => '' },
				db: { saveFile: async () => { saveCalls++; return true } },
			},
			logTrace: async () => {},
		}
		const gen = processFileChanges(
			session,
			{
				files: [
					{ filename: '@get', content: 'bin/check-package.sh' },
					{ filename: 'bin/check-package.sh', content: '#!/bin/bash\n# invented\n' },
				],
			},
			UI
		)
		let step = await gen.next()
		while (!step.done) {
			shown.push(step.value)
			step = await gen.next()
		}
		assert.equal(saveCalls, 0)
		assert.deepEqual(step.value, [])
		assert.ok(shown.some((s) => s.level === 'warn' || s.level === 'error'))
	})

	it('deduplicates Skipped ungrounded write warning per filename', async () => {
		let saveCalls = 0
		const shown = []
		const session = {
			autoVerify: true,
			_: {
				t: (tpl, vars = {}) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')),
				os: { exists: async () => false, readFile: async () => '' },
				db: { saveFile: async () => { saveCalls++; return true } },
			},
			logTrace: async () => {},
		}
		const gen = processFileChanges(
			session,
			{
				files: [
					{ filename: '@get', content: 'bin/check-package.sh' },
					{ filename: 'bin/check-package.sh', content: '#!/bin/bash\n# 1\n' },
					{ filename: './bin/check-package.sh', content: '#!/bin/bash\n# 2\n' },
					{ filename: 'bin/check-package.sh', content: '#!/bin/bash\n# 3\n' },
				],
			},
			UI
		)
		let step = await gen.next()
		while (!step.done) {
			shown.push(step.value)
			step = await gen.next()
		}
		const skipWarnings = shown.filter((s) => String(s.message || s.content || '').includes('Skipped ungrounded write'))
		assert.equal(saveCalls, 0)
		assert.equal(skipWarnings.length, 1)
	})
})
