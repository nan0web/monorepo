import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { InputPacker, isGlobPattern } from './InputPacker.js'

describe('isGlobPattern', () => {
	it('returns false for plain prose and questions', () => {
		assert.strictEqual(isGlobPattern('How many countries are in UN?'), false)
		assert.strictEqual(isGlobPattern('What is 2 * 3?'), false)
		assert.strictEqual(isGlobPattern('Why?'), false)
		assert.strictEqual(isGlobPattern('a + {b'), false)
		assert.strictEqual(isGlobPattern(''), false)
		assert.strictEqual(isGlobPattern('line1\n*.js'), false)
	})

	it('returns true for real glob patterns', () => {
		assert.strictEqual(isGlobPattern('src/**/*.js'), true)
		assert.strictEqual(isGlobPattern('*.md'), true)
		assert.strictEqual(isGlobPattern('src/{a,b}.js'), true)
		assert.strictEqual(isGlobPattern('file?.txt'), true)
		assert.strictEqual(isGlobPattern('@data/uk/workflows/*.md'), true)
	})
})

describe('InputPacker glob guard', () => {
	it('does not invoke db.browse for questions, math expressions, or unclosed braces', async () => {
		let browseCalls = 0
		const mockDb = {
			async *browse() {
				browseCalls++
			},
		}
		const packer = new InputPacker({ db: mockDb })

		const inputs = [
			'How many countries are in UN?',
			'What is 2 * 3?',
			'Why?',
			'a + {b',
		]

		for (const input of inputs) {
			const packed = await packer.packInput(input)
			assert.strictEqual(packed, input)
			assert.deepEqual(await packer.resolveGlob(input), [])
		}

		assert.strictEqual(browseCalls, 0)
	})

	it('invokes db.browse for valid glob patterns', async () => {
		const browsedDirs = []
		const mockFiles = [
			'src/index.js',
			'README.md',
			'src/a.js',
			'src/b.js',
			'file1.txt',
			'@data/uk/workflows/wf1.md',
		]
		const mockDb = {
			async *browse(baseDir) {
				browsedDirs.push(baseDir)
				for (const file of mockFiles) {
					if (baseDir.startsWith('@') !== file.startsWith('@')) continue
					if (baseDir !== '.' && !file.startsWith(baseDir)) continue
					yield { uri: file }
				}
			},
		}
		const packer = new InputPacker({ db: mockDb })

		const cases = [
			{ pattern: 'src/**/*.js', expected: ['src/index.js', 'src/a.js', 'src/b.js'] },
			{ pattern: '*.md', expected: ['README.md'] },
			{ pattern: 'src/{a,b}.js', expected: ['src/a.js', 'src/b.js'] },
			{ pattern: 'file?.txt', expected: ['file1.txt'] },
			{ pattern: '@data/uk/workflows/*.md', expected: ['@data/uk/workflows/wf1.md'] },
		]

		for (const { pattern, expected } of cases) {
			const resolved = await packer.resolvePaths(pattern)
			assert.deepEqual(resolved.map((entry) => entry.path), expected)
		}

		assert.strictEqual(browsedDirs.length, cases.length)
	})
})
