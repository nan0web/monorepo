import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createFilter, globToRegExp } from './filter.js'

describe('utils/filter edge cases', () => {
	it('handles null/undefined rows safely in bare and field predicates', () => {
		const fnBare = createFilter('abc')
		assert.equal(fnBare(null), false)
		assert.equal(fnBare(undefined), false)

		const fnField = createFilter('name=test', { fields: { name: 'name' } })
		assert.equal(fnField(null), false)
	})

	it('handles invalid regex literals gracefully without throwing', () => {
		const fn = createFilter('/[unclosed/')
		assert.equal(fn({ toString: () => 'hello' }), false)
		assert.equal(fn({ toString: () => '/[unclosed/' }), true)
	})

	it('handles missing nested paths and NaN numeric comparisons', () => {
		const fn = createFilter('price<10', { fields: { price: { path: 'a.b.c', type: 'number' } } })
		assert.equal(fn({}), false)
		assert.equal(fn({ a: { b: { c: 'not-a-number' } } }), false)
		assert.equal(fn({ a: { b: { c: 5 } } }), true)
	})

	it('supports plain objects without model or fields by scanning own string values', () => {
		const rows = [
			{ title: 'Alpha', count: 1 },
			{ title: 'Beta', count: 2 },
		]
		assert.deepEqual(rows.filter(createFilter('beta')), [{ title: 'Beta', count: 2 }])
	})

	it('supports string fields with dotted path shorthand in options.fields', () => {
		const rows = [{ meta: { tag: 'v3' } }, { meta: { tag: 'v2' } }]
		const fn = createFilter('tag=v3', { fields: { tag: 'meta.tag' } })
		assert.deepEqual(rows.filter(fn), [{ meta: { tag: 'v3' } }])
	})

	it('supports numeric equality and inequality operators', () => {
		const rows = [{ n: 1000 }, { n: 2000 }]
		assert.deepEqual(rows.filter(createFilter('n=1k', { fields: { n: { type: 'number' } } })), [{ n: 1000 }])
		assert.deepEqual(rows.filter(createFilter('n!=1k', { fields: { n: { type: 'number' } } })), [{ n: 2000 }])
	})

	it('escapes special regex characters in globToRegExp', () => {
		const re = globToRegExp('a+b.(c)[1]')
		assert.equal(re.test('a+b.(c)[1]'), true)
		assert.equal(re.test('aab.(c)[1]'), false)
	})
})
