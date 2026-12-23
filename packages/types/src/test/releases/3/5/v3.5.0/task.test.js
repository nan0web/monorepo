import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createFilter, globToRegExp, Model } from '../../../../../index.js'

class AIModel extends Model {
	static id = { help: 'Model ID', default: '' }
	static provider = { help: 'Provider name', default: '', alias: 'p' }
	static context = { help: 'Context window size', default: 0, alias: 'ctx' }
	static free = { help: 'Free tier flag', default: false }
	static pricing = { help: 'Pricing object', default: { prompt: 0 } }

	toString() {
		return `${this.provider}/${this.id} [${this.context}]${this.free ? ':free' : ''}`
	}
}

const MODELS = [
	new AIModel({ id: 'gpt-4o', provider: 'openai', context: 128_000, free: false, pricing: { prompt: 5 } }),
	new AIModel({ id: 'gpt-4o-mini', provider: 'openai', context: 128_000, free: true, pricing: { prompt: 0 } }),
	new AIModel({ id: 'claude-3.5-sonnet', provider: 'anthropic', context: 200_000, free: false, pricing: { prompt: 3 } }),
	new AIModel({ id: 'gemini-2.5-flash', provider: 'google', context: 1_000_000, free: true, pricing: { prompt: 0 } }),
]

describe('v3.5.0: createFilter() & globToRegExp() contract', () => {
	describe('globToRegExp()', () => {
		it('converts * and ? wildcards and escapes regex metacharacters', () => {
			assert.equal(globToRegExp('claude-3.5-*').test('claude-3.5-sonnet'), true)
			assert.equal(globToRegExp('claude-3.5-*').test('claude-3X5-sonnet'), false)
			assert.equal(globToRegExp('gpt-?o').test('gpt-4o'), true)
			assert.equal(globToRegExp('gpt-?o').test('gpt-40o'), false)
		})

		it('respects caseSensitive flag', () => {
			assert.equal(globToRegExp('OpenAI*', false).test('openai/gpt-4o'), true)
			assert.equal(globToRegExp('OpenAI*', true).test('openai/gpt-4o'), false)
		})
	})

	describe('default stringify (row.toString()) & custom options.stringify', () => {
		it('uses row.toString() by default for bare substring search', () => {
			const fn = createFilter('flash')
			assert.deepEqual(
				MODELS.filter(fn).map((m) => m.id),
				['gemini-2.5-flash'],
			)
		})

		it('uses row.toString() by default for glob pattern search', () => {
			const fn = createFilter('openai/*:free')
			assert.deepEqual(
				MODELS.filter(fn).map((m) => m.id),
				['gpt-4o-mini'],
			)
		})

		it('respects allowRegex (enabled by default vs disabled)', () => {
			const expr = '/^(openai|google)\\/.*\\[\\d+\\]:free$/'
			const enabled = createFilter(expr)
			const disabled = createFilter(expr, { allowRegex: false })
			assert.deepEqual(
				MODELS.filter(enabled).map((m) => m.id),
				['gpt-4o-mini', 'gemini-2.5-flash'],
			)
			assert.deepEqual(MODELS.filter(disabled), [])

			// When allowRegex is false, /gpt-4o is matched as a literal substring
			const literal = createFilter('/gpt-4o', { allowRegex: false })
			assert.deepEqual(
				MODELS.filter(literal).map((m) => m.id),
				['gpt-4o', 'gpt-4o-mini'],
			)
		})

		it('respects caseSensitive option', () => {
			assert.equal(MODELS.filter(createFilter('OPENAI/*')).length, 2)
			assert.equal(MODELS.filter(createFilter('OPENAI/*', { caseSensitive: true })).length, 0)
		})

		it('overrides default toString() when custom options.stringify is passed', () => {
			const fn = createFilter('custom-model-*', {
				stringify: (r) => `custom-model-${r.id}`,
			})
			assert.deepEqual(
				MODELS.filter(fn).map((m) => m.id),
				['gpt-4o', 'gpt-4o-mini', 'claude-3.5-sonnet', 'gemini-2.5-flash'],
			)
			// Previous toString() format no longer matches when stringify is overridden
			const fnOld = createFilter('openai/*:free', {
				stringify: (r) => `custom-model-${r.id}`,
			})
			assert.deepEqual(MODELS.filter(fnOld), [])
		})

		it('handles null or undefined return from stringify safely', () => {
			const fn = createFilter('abc', { stringify: () => /** @type {any} */ (undefined) })
			assert.deepEqual(MODELS.filter(fn), [])
		})

		it('combines default toString() glob with model aliases and field operators (AND)', () => {
			const fn = createFilter('*mini*, p=openai, $<=1', {
				model: AIModel,
				fields: { price: { path: 'pricing.prompt', type: 'number', alias: '$' } },
			})
			assert.deepEqual(
				MODELS.filter(fn).map((m) => m.id),
				['gpt-4o-mini'],
			)
		})
	})

	describe('strict precedence: options.search ignores row.toString()', () => {
		const rows = [
			{ id: 'a1', tag: 'alpha', toString: () => 'custom-one' },
			{ id: 'b2', tag: 'beta', toString: () => 'custom-two' },
			{ id: 'c3', tag: 'gamma', toString: () => 'custom-three' },
		]

		it('searches ONLY inside options.search targets and does NOT fall back to toString()', () => {
			assert.deepEqual(
				rows.filter(createFilter('beta', { search: ['tag'] })).map((r) => r.id),
				['b2'],
			)
			assert.deepEqual(
				rows.filter(createFilter('custom-one', { search: ['tag'] })),
				[],
			)
		})

		it('matches across multiple options.search targets with OR logic', () => {
			const fn = createFilter('anthropic', {
				search: ['id', (r) => r.provider.toUpperCase()],
			})
			assert.deepEqual(
				MODELS.filter(fn).map((m) => m.id),
				['claude-3.5-sonnet'],
			)
		})
	})

	describe('options.model, aliases (p, $, ctx) & operators', () => {
		it('supports single-char (p), symbol ($), and multi-char (ctx) aliases', () => {
			const fn = createFilter('p!=openai, $>0, $<=3, ctx>=200k, tier=paid', {
				model: AIModel,
				fields: {
					price: { path: 'pricing.prompt', type: 'number', alias: '$' },
					tier: { get: (r) => (r.free ? 'free' : 'paid'), type: 'string' },
				},
			})
			assert.deepEqual(
				MODELS.filter(fn).map((m) => m.id),
				['claude-3.5-sonnet'],
			)
		})

		it('supports numeric k/m suffixes for <, <=, >, >= operators', () => {
			assert.deepEqual(
				MODELS.filter(createFilter('ctx>=200k', { model: AIModel })).map((m) => m.id),
				['claude-3.5-sonnet', 'gemini-2.5-flash'],
			)
			assert.deepEqual(
				MODELS.filter(createFilter('ctx>=1m', { model: AIModel })).map((m) => m.id),
				['gemini-2.5-flash'],
			)
		})

		it('supports =, !=, and ~ (substring & regex) operators', () => {
			assert.deepEqual(
				MODELS.filter(createFilter('p!=openai, id~/sonnet|flash/', { model: AIModel })).map((m) => m.id),
				['claude-3.5-sonnet', 'gemini-2.5-flash'],
			)
			assert.deepEqual(
				MODELS.filter(createFilter('id=gpt-*', { model: AIModel })).map((m) => m.id),
				['gpt-4o', 'gpt-4o-mini'],
			)
		})
	})

	describe('options.separator, plain objects & edge cases', () => {
		it('falls back to string fields for plain objects without custom toString()', () => {
			const plain = [
				{ id: 'gpt-4o', provider: 'openai', context: 128_000 },
				{ id: 'gemini-2.5-flash', provider: 'google', context: 1_000_000 },
			]
			const fn = createFilter('google', { model: AIModel })
			assert.deepEqual(
				plain.filter(fn).map((m) => m.id),
				['gemini-2.5-flash'],
			)
		})

		it('supports custom separator', () => {
			const fn = createFilter('p=openai; free=false', {
				model: AIModel,
				separator: ';',
			})
			assert.deepEqual(
				MODELS.filter(fn).map((m) => m.id),
				['gpt-4o'],
			)
		})

		it('returns true for all rows when expression is empty or whitespace', () => {
			assert.equal(MODELS.filter(createFilter('', { model: AIModel })).length, 4)
			assert.equal(MODELS.filter(createFilter('   ')).length, 4)
		})
	})
})
