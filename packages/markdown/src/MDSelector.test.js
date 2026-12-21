import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import Markdown from './Markdown.js'
import MDSelector from './MDSelector.js'
import MDElement from './MDElement.js'

describe('MDSelector', () => {
	it('returns empty array for unknown selector or missing heading', () => {
		const md = new Markdown('# Title\n\nBody.')
		assert.deepEqual(md.select('#unknown'), [])
		assert.deepEqual(md.select('#content#Missing'), [])
		assert.deepEqual(md.select('#content#Title/Missing'), [])
		assert.deepEqual(md.select('#content#Title[5]'), [])
	})

	it('prefers explicit vars.intent over H1 fallback', () => {
		const md = new Markdown('---\nintent: Custom Intent\n---\n\n# Fallback H1\n')
		assert.deepEqual(MDSelector.select(md, '#vars#intent'), [{ intent: 'Custom Intent' }])
	})

	it('handles single-line L-range and ignores invalid L-range', () => {
		const md = new Markdown('# One\nTwo\nThree')
		const oneLine = md.select('#content#L2-L2')
		assert.equal(oneLine.length, 1)
		assert.ok(oneLine[0] instanceof MDElement)
		assert.equal(oneLine[0].content, 'Two')
		assert.deepEqual(md.select('#content#L5-L2'), [])
	})

	it('works on empty documents', () => {
		const md = new Markdown('')
		assert.ok(Array.isArray(md.select('')))
		assert.deepEqual(md.select('#vars'), [{}])
		assert.deepEqual(md.select('#content#H1'), [])
	})
})
