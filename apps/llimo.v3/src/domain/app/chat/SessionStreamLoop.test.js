import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { computeHallucinationRate, normalizeTargetName, evaluateValidation } from '../commands/ValidateCommand.js'

describe('SessionStreamLoop @validate & Jaccard H_r', () => {
	it('normalizes target names by trimming, stripping ./ and line ranges', () => {
		assert.equal(normalizeTargetName('  ./src/a.js:10:5  '), 'src/a.js')
		assert.equal(normalizeTargetName('# comment'), '')
		assert.equal(normalizeTargetName(''), '')
	})

	it('computes H_r for all canonical examples', () => {
		// Perfect match -> 0%
		const ok = computeHallucinationRate(['a.js', 'b.test.js'], ['a.js', 'b.test.js'])
		assert.equal(ok.hallucinationRate, 0)
		assert.deepEqual(ok.missing, [])
		assert.deepEqual(ok.unexpected, [])

		// Missing 1 of 4 -> 25%
		const missing1 = computeHallucinationRate(['a', 'b', 'c', 'd'], ['a', 'b', 'c'])
		assert.equal(missing1.hallucinationRate, 0.25)
		assert.deepEqual(missing1.missing, ['d'])

		// Unexpected 1 -> 33.3%
		const extra1 = computeHallucinationRate(['a', 'b'], ['a', 'b', 'c'])
		assert.ok(Math.abs(extra1.hallucinationRate - 1 / 3) < 0.001)
		assert.deepEqual(extra1.unexpected, ['c'])

		// Complete substitution -> 100%
		const swap = computeHallucinationRate(['a.js'], ['b.js'])
		assert.equal(swap.hallucinationRate, 1)

		// Missing @validate block -> 100% by default, 0% with skipValidate
		assert.equal(computeHallucinationRate([], ['a.js', 'b.js'], false).hallucinationRate, 1)
		assert.equal(computeHallucinationRate([], ['a.js', 'b.js'], true).hallucinationRate, 0)

		// Both empty -> 0%
		assert.equal(computeHallucinationRate([], []).hallucinationRate, 0)
	})

	it('evaluates parsed boundary blocks excluding @validate itself', () => {
		const files = [
			{ filename: 'src/a.js', content: 'export const a = 1' },
			{ filename: '@get', content: 'src/b.js' },
			{ filename: '@validate', content: './src/a.js\n@get\n# note' },
		]
		const report = evaluateValidation(files, false)
		assert.equal(report.hallucinationRate, 0)
		assert.deepEqual(report.missing, [])
		assert.deepEqual(report.unexpected, [])
	})
})
