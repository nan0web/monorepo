import { describe, it } from 'node:test'
import assert from 'node:assert'
import NaN0 from '../NaN0.js'
import { exampleOfFormat } from '../NaN0.examples.js'

describe('NaN0 stringify', () => {
	it('Should stringify empty object', () => {
		assert.strictEqual(NaN0.stringify({}), `{}`)
	})

	it('Should stringify empty object with comments', () => {
		assert.strictEqual(NaN0.stringify({}, { comments: [{ text: 'Comment', id: '.' }] }), `# Comment\n{}`)
	})

	it('Should stringify empty array', () => {
		assert.strictEqual(NaN0.stringify([]), `[]`)
	})

	it('Should stringify empty array with comments', () => {
		assert.strictEqual(NaN0.stringify([], { comments: [{ text: 'Comment', id: '[0]' }] }), `# Comment\n[]`)
	})

	it('Should stringify top-level object with multiple keys', () => {
		assert.strictEqual(NaN0.stringify({ name: 'John', age: 30 }), `name: John\nage: 30`)
	})

	it('Should stringify top-level object with comments', () => {
		const output = NaN0.stringify({ name: 'John', age: 30 }, { comments: [{ text: 'Top comment', id: '.' }] })
		assert.strictEqual(output, `# Top comment\nname: John\nage: 30`)
	})

	it('Should stringify top-level array of primitives', () => {
		assert.strictEqual(NaN0.stringify(['one', 42, true]), `- one\n- 42\n- true`)
	})

	it('Should stringify top-level array with comments', () => {
		const context = { comments: [{ text: 'Array comment\nNext line', id: '[0]' }] }
		assert.strictEqual(NaN0.stringify(['one', 42], context), `# Array comment\n# Next line\n- one\n- 42`)
	})

	it('Should stringify empty array field', () => {
		assert.strictEqual(NaN0.stringify({ list: [] }), `list: []`)
	})

	it('Should stringify empty object field', () => {
		assert.strictEqual(NaN0.stringify({ obj: {} }), `obj: {}`)
	})

	it('Should stringify simple object', () => {
		assert.strictEqual(NaN0.stringify({ data: { name: 'John', age: 30 } }), `data:\n  name: John\n  age: 30`)
	})

	it('Should stringify array of primitives', () => {
		const input = { list: { items: ['one', 42, true] } }
		assert.strictEqual(NaN0.stringify(input), `list:\n  items:\n    - one\n    - 42\n    - true`)
	})

	it('Should stringify array with wrapped object', () => {
		const input = { list: { items: [{ obj: { name: 'Val' } }, 100] } }
		assert.strictEqual(NaN0.stringify(input), `list:\n  items:\n    - obj:\n      name: Val\n    - 100`)
	})

	it('Should stringify multiline string in object', () => {
		const input = { data: { desc: 'line one\nline two' } }
		assert.strictEqual(NaN0.stringify(input), `data:\n  desc: |\n    line one\n    line two`)
	})

	it('Should stringify multiline string in array', () => {
		const input = { data: { lines: ['first\nsecond'] } }
		assert.strictEqual(NaN0.stringify(input), `data:\n  lines:\n    - |\n      first\n      second`)
	})

	it('Should stringify numbers with underscores', () => {
		const input = { data: { num: 160000500.345, neg: -42 } }
		assert.strictEqual(NaN0.stringify(input), `data:\n  num: 160_000_500.345\n  neg: -42`)
	})

	it('Should stringify dates', () => {
		const input = {
			data: {
				date: new Date(2024, 10, 13),
				time: new Date(2024, 10, 13, 19, 34, 0),
			},
		}
		assert.strictEqual(NaN0.stringify(input), `data:\n  date: 2024-11-13\n  time: 2024-11-13T19:34:00`)
	})

	it('Should stringify quoted strings', () => {
		assert.strictEqual(NaN0.stringify({ data: { quoted: 'escaped " quote' } }), `data:\n  quoted: "escaped \\" quote"`)
	})

	it('Should quote keys containing ": " and roundtrip cleanly', () => {
		const input = {
			'Admin created: {email} (ID: {id})': 'Адміністратора створено: {email} (ID: {id})',
			nested: { 'Key "A": value': 'Val: 1' },
			items: [{ 'a: b': 1 }, { 'c: d': 'e: f' }],
		}
		const output = NaN0.stringify(input)
		assert.match(output, /"Admin created: \{email\} \(ID: \{id\}\)":/)
		assert.deepStrictEqual(NaN0.parse(output), input)
	})

	it('Should roundtrip parse-stringify', () => {
		const parsed = NaN0.parse(exampleOfFormat)
		const reparsed = NaN0.parse(NaN0.stringify(parsed))
		assert.deepStrictEqual(reparsed, parsed)
	})

	it('Should roundtrip with top-level comments', () => {
		const parsed = NaN0.parse(`# Original comment\nname: John`)
		assert.deepStrictEqual(NaN0.parse(NaN0.stringify(parsed)), parsed)
	})

	it('Should throw on invalid input for stringify', () => {
		assert.throws(() => NaN0.stringify('invalid'), /requires a non-null object or array/)
		assert.throws(() => NaN0.stringify(null), /requires a non-null object or array/)
		assert.throws(() => NaN0.stringify(42), /requires a non-null object or array/)
	})

	it('should parse number as string if it starts with 0', () => {
		assert.deepStrictEqual(NaN0.parse('value: 0123'), { value: '0123' })
	})

	it('should parse number as string if it defined by Body type', () => {
		class Body {
			static value = { type: String }
			/** @type {string} */
			value
			constructor(input = {}) {
				Object.assign(this, input)
			}
		}
		assert.deepStrictEqual(NaN0.parse('value: 123', { Body }), new Body({ value: '123' }))
	})

	it('should parse nested number as string if defined by sub-Body type', () => {
		class Sub {
			static code = { type: String }
			constructor(input = {}) {
				Object.assign(this, input)
			}
		}
		class Body {
			static profile = { type: Sub }
			constructor(input = {}) {
				Object.assign(this, input)
			}
		}
		assert.strictEqual(NaN0.parse('profile:\n  code: 007', { Body }).profile.code, '007')
		assert.strictEqual(NaN0.parse('profile:\n  code: 123', { Body }).profile.code, '123')
	})

	it('should parse array of numbers as strings if defined by itemType: String', () => {
		class Body {
			static tags = { type: Array, itemType: String }
			constructor(input = {}) {
				Object.assign(this, input)
			}
		}
		assert.deepStrictEqual(NaN0.parse('tags:\n  - 123\n  - 456', { Body }).tags, ['123', '456'])
	})
})
