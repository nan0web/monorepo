import { describe, it } from 'node:test'
import assert from 'node:assert'
import NaN0 from './NaN0.js'
import { exampleOfComments, exampleOfExpected, exampleOfFormat } from './NaN0.examples.js'

describe('NaN0 parse', () => {
	it('Should parse empty input as empty object', () => {
		const result = NaN0.parse('')
		assert.deepStrictEqual(result, {})
	})

	it('Should parse only comments as object with $$comments', () => {
		const input = `# First comment\n# Second comment\n`
		const context = { comments: [] }
		const result = NaN0.parse(input, context)
		assert.deepStrictEqual(result, {})
		assert.deepStrictEqual(context.comments, [{ text: 'First comment\nSecond comment', id: '.' }])
	})

	it('Should parse top-level empty object', () => {
		assert.deepStrictEqual(NaN0.parse(`{}`), {})
	})

	it('Should parse top-level empty object with comments', () => {
		const context = { comments: [] }
		assert.deepStrictEqual(NaN0.parse(`# Comment\n{}`, context), {})
		assert.deepStrictEqual(context.comments, [{ text: 'Comment', id: '.' }])
	})

	it('Should parse top-level empty array', () => {
		assert.deepStrictEqual(NaN0.parse(`[]`), [])
	})

	it('Should parse top-level empty array with comments', () => {
		const context = { comments: [] }
		assert.deepStrictEqual(NaN0.parse(`# Comment\n[]`, context), [])
		assert.deepStrictEqual(context.comments, [{ text: 'Comment', id: '[0]' }])
	})

	it('Should parse top-level object with multiple keys', () => {
		assert.deepStrictEqual(NaN0.parse(`name: John\nage: 30`), { name: 'John', age: 30 })
	})

	it('Should parse top-level object with comments', () => {
		const input = `# Top comment\nname: John\n# Inline ignored for now\nage: 30`
		const context = { comments: [] }
		assert.deepStrictEqual(NaN0.parse(input, context), { name: 'John', age: 30 })
		assert.deepStrictEqual(context.comments, [
			{ text: 'Top comment', id: 'name' },
			{ text: 'Inline ignored for now', id: 'age' },
		])
	})

	it('Should parse empty array', () => {
		assert.deepStrictEqual(NaN0.parse(`test:\n  []`), { test: [] })
	})

	it('Should parse empty object', () => {
		assert.deepStrictEqual(NaN0.parse(`test:\n  {}`), { test: {} })
	})

	it('should parse simple object', () => {
		assert.deepStrictEqual(NaN0.parse(`test:\n  name: John\n  age: 30`), {
			test: { name: 'John', age: 30 },
		})
	})

	it('should parse nested object', () => {
		const input = `test:\n  user:\n    name: John\n    details:\n      age: 30`
		assert.deepStrictEqual(NaN0.parse(input), {
			test: { user: { name: 'John', details: { age: 30 } } },
		})
	})

	it('should parse array of primitives', () => {
		const input = `test:\n  items:\n    - one\n    - 42\n    - true`
		assert.deepStrictEqual(NaN0.parse(input), {
			test: { items: ['one', 42, true] },
		})
	})

	it('should parse top-level array of primitives', () => {
		assert.deepStrictEqual(NaN0.parse(`- one\n- 42\n- true`), ['one', 42, true])
	})

	it('should parse top-level array with comments', () => {
		const context = { comments: [] }
		assert.deepStrictEqual(NaN0.parse(`# Array comment\n- one\n- 42`, context), ['one', 42])
		assert.deepStrictEqual(context.comments, [{ text: 'Array comment', id: '[0]' }])
	})

	it('should parse array with wrapped object', () => {
		const input = `test:\n  items:\n    - obj:\n        name: Val\n    - 100`
		assert.deepStrictEqual(NaN0.parse(input), {
			test: { items: [{ obj: { name: 'Val' } }, 100] },
		})
	})

	it('should parse multiline string in object', () => {
		const input = `test:\n  desc: |\n    line one\n    line two`
		assert.deepStrictEqual(NaN0.parse(input), {
			test: { desc: 'line one\nline two' },
		})
	})

	it('should parse multiline string in array', () => {
		const input = `test:\n  lines:\n    - |\n      first\n      second`
		assert.deepStrictEqual(NaN0.parse(input), {
			test: { lines: ['first\nsecond'] },
		})
	})

	it('should parse numbers with underscores', () => {
		const input = `test:\n  num: 160_000_500.345\n  neg: -42`
		assert.deepStrictEqual(NaN0.parse(input), {
			test: { num: 160000500.345, neg: -42 },
		})
	})

	it('should parse dates', () => {
		const input = `test:\n  date: 2024-11-13\n  time: 2024-11-13T19:34:00`
		const result = NaN0.parse(input)
		assert.ok(result.test.date instanceof Date)
		assert.ok(result.test.time instanceof Date)
	})

	it('should parse quoted strings', () => {
		const input = `test:\n  quoted: "escaped \\" quote"`
		assert.deepStrictEqual(NaN0.parse(input), {
			test: { quoted: 'escaped " quote' },
		})
	})

	it('should parse double-quoted keys containing ": " and placeholders', () => {
		const input = `"Admin created: {email} (ID: {id})": "Адміністратора створено: {email} (ID: {id})"`
		assert.deepStrictEqual(NaN0.parse(input), {
			'Admin created: {email} (ID: {id})': 'Адміністратора створено: {email} (ID: {id})',
		})
	})

	it('should parse single-quoted keys containing ": " and placeholders', () => {
		const input = `'Admin created: {email} (ID: {id})': 'Адміністратора створено: {email} (ID: {id})'`
		assert.deepStrictEqual(NaN0.parse(input), {
			'Admin created: {email} (ID: {id})': 'Адміністратора створено: {email} (ID: {id})',
		})
	})

	it('should parse quoted keys inside nested objects and escaped quotes', () => {
		const input = `t:\n  "Key \\"A\\": value": "Val: 1"\n  'Simple: key': hello`
		assert.deepStrictEqual(NaN0.parse(input), {
			t: { 'Key "A": value': 'Val: 1', 'Simple: key': 'hello' },
		})
	})

	it('should parse quoted keys in array objects', () => {
		const input = `- "a: b": 1\n- 'c: d': 2`
		assert.deepStrictEqual(NaN0.parse(input), [{ 'a: b': 1 }, { 'c: d': 2 }])
	})

	it.skip('should parse all elements', () => {
		const context = { comments: [] }
		const result = NaN0.parse(exampleOfFormat, context)
		assert.deepStrictEqual(result, exampleOfExpected)
		assert.deepStrictEqual(context.comments, exampleOfComments)
	})

	it('should throw on invalid top level', () => {
		assert.throws(() => NaN0.parse(`test:\n  invalid`), /no colon/)
	})

	it('should throw on invalid array item', () => {
		assert.throws(() => NaN0.parse(`test:\n  items:\n    - one\n    invalid`), /Invalid array item|no colon/)
	})

	it('should parse object inside array itens', () => {
		const input = `- Item 1\n- Item 2\n- nested:\n  object: 1`
		assert.deepStrictEqual(NaN0.parse(input), ['Item 1', 'Item 2', { nested: { object: 1 } }])
	})
})
