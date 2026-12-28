import { describe, it } from 'node:test'
import assert from 'node:assert'
import NaN0 from '../../../../src/domain/NaN0.js'

describe('Release v3.5.2: Quoted keys with ": " (parse + stringify round-trip)', () => {
	it('unquotes double-quoted keys containing ": " and placeholders', () => {
		const input = `"Admin created: {email} (ID: {id})": "Адміністратора створено: {email} (ID: {id})"`
		assert.deepStrictEqual(NaN0.parse(input), {
			'Admin created: {email} (ID: {id})': 'Адміністратора створено: {email} (ID: {id})',
		})
	})

	it('unquotes single-quoted keys containing ": " and placeholders', () => {
		const input = `'Admin created: {email} (ID: {id})': 'Адміністратора створено: {email} (ID: {id})'`
		assert.deepStrictEqual(NaN0.parse(input), {
			'Admin created: {email} (ID: {id})': 'Адміністратора створено: {email} (ID: {id})',
		})
	})

	it('handles escaped quotes inside double-quoted keys and array objects', () => {
		const input = `t:\n  "Key \\"A\\": value": "Val: 1"\nitems:\n  - "a: b": 1\n  - 'c: d': 2`
		assert.deepStrictEqual(NaN0.parse(input), {
			t: { 'Key "A": value': 'Val: 1' },
			items: [{ 'a: b': 1 }, { 'c: d': 2 }],
		})
	})

	it('quotes keys containing ": " in NaN0.stringify and round-trips cleanly', () => {
		const data = {
			'Admin created: {email} (ID: {id})': 'Адміністратора створено: {email} (ID: {id})',
			nested: {
				'Key "A": value': 'Val: 1',
				'Trailing:': 'yes',
			},
			items: [{ 'a: b': 1 }, { 'c: d': 'e: f' }],
		}
		const serialized = NaN0.stringify(data)
		assert.match(serialized, /"Admin created: \{email\} \(ID: \{id\}\)":/)
		assert.deepStrictEqual(NaN0.parse(serialized), data)
	})
})
