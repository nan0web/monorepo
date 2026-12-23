import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { I18nInspector } from '../../../../src/inspect/I18nInspector.js'

describe('i18n v3.4.3 I18nInspector parity contract', () => {
	it('defines parity UI keys', () => {
		assert.ok(I18nInspector.UI.missing_base_vocab)
		assert.ok(I18nInspector.UI.missing_langs)
		assert.ok(I18nInspector.UI.parity_missing_key)
	})

	it('normalizes vocabulary docs via _toVocabMap', () => {
		const inspector = new I18nInspector()
		assert.deepEqual(inspector._toVocabMap(null), {})
		assert.deepEqual(inspector._toVocabMap({ value: { a: 'A' } }), { a: 'A' })
		assert.deepEqual(inspector._toVocabMap({ content: { b: 'B' } }), { b: 'B' })
		assert.deepEqual(inspector._toVocabMap({ c: 'C' }), { c: 'C' })
	})

	it('reports missing key in non-en locale during _checkParity', async () => {
		const inspector = new I18nInspector()
		const docs = {
			'/data/_/langs': ['en', 'uk'],
			'/data/uk/_/t': { hello: 'Привіт' },
		}
		const db = {
			async loadDocument(p) {
				if (!(p in docs)) throw new Error('not found')
				return docs[p]
			},
		}
		const intents = []
		const t = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))
		for await (const intent of inspector._checkParity(
			(rel) => `/${rel}`,
			db,
			t,
			{ hello: 'Hello', bye: 'Bye' },
			{ hello: 'Hello', bye: 'Bye' },
		)) {
			intents.push(intent)
		}
		assert.equal(intents.length, 1)
		assert.match(String(intents[0].message ?? JSON.stringify(intents[0])), /bye/)
	})
})
