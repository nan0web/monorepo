import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { Model } from '@nan0web/types'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { CallGraphIndex } from '../../../../../domain/ast/CallGraphIndex.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pkgRoot = path.resolve(__dirname, '../../../../../..')

describe('Release v3.12.0: Lightweight AST Call Graph (CallGraphIndex)', () => {
	it('extends Model from @nan0web/types', () => {
		const index = new CallGraphIndex()
		assert.ok(index instanceof Model, 'CallGraphIndex must extend Model')
	})

	it('extracts imports, exports, and calls from a single file using lightweight AST', () => {
		const index = new CallGraphIndex()
		const content = [
			"import DefaultMod, { helperA, helperB as aliasB } from './utils.js'",
			"import * as ns from '@nan0web/types'",
			'export const VERSION = 1',
			'export function runTask(x) {',
			'  const v = helperA(x)',
			'  return aliasB(v)',
			'}',
			'export class Worker {',
			'  execute() {',
			'    return DefaultMod.start(runTask(VERSION))',
			'  }',
			'}',
			"export { something } from './other.js'",
			'export default Worker',
		].join('\n')

		const graph = index.extractFile('src/worker.js', content)
		assert.ok(graph, 'extractFile should return a FileGraph object')
		assert.equal(graph.path, 'src/worker.js')

		const specifiers = graph.imports.map((i) => i.specifier)
		assert.deepEqual(specifiers, ['./utils.js', '@nan0web/types'])

		const utilsImport = graph.imports.find((i) => i.specifier === './utils.js')
		assert.ok(utilsImport.names.includes('DefaultMod'))
		assert.ok(utilsImport.names.includes('helperA'))
		assert.ok(utilsImport.names.includes('aliasB'))

		const exportNames = graph.exports.map((e) => e.name)
		assert.ok(exportNames.includes('VERSION'))
		assert.ok(exportNames.includes('runTask'))
		assert.ok(exportNames.includes('Worker'))
		assert.ok(exportNames.includes('something'))
		assert.ok(exportNames.includes('default'))

		const callNames = graph.calls.map((c) => c.name)
		assert.ok(callNames.includes('helperA'))
		assert.ok(callNames.includes('aliasB'))
		assert.ok(callNames.includes('runTask'))
		assert.ok(callNames.includes('start'))

		assert.equal(
			'sourceFile' in graph,
			false,
			'AST sourceFile must not be retained in extracted FileGraph'
		)
	})

	it('ignores node_modules, .git, dist, and coverage paths', () => {
		const index = new CallGraphIndex()
		const ignored = [
			'node_modules/pkg/index.js',
			'packages/a/node_modules/b/c.js',
			'.git/hooks/pre-commit.js',
			'dist/bundle.js',
			'coverage/lcov.js',
		]

		for (const filePath of ignored) {
			assert.equal(CallGraphIndex.shouldIgnore(filePath), true, `should ignore ${filePath}`)
			assert.equal(index.extractFile(filePath, 'export const x = 1'), null)
		}

		assert.equal(CallGraphIndex.shouldIgnore('src/domain/ast/CallGraphIndex.js'), false)
	})

	it('builds an index across files and finds references for a symbol', () => {
		const index = new CallGraphIndex()
		const files = [
			{
				path: 'src/math.js',
				content: 'export function computeTotal(a, b) { return a + b }',
			},
			{
				path: 'src/app.js',
				content: [
					"import { computeTotal } from './math.js'",
					'export function run() { return computeTotal(2, 3) }',
				].join('\n'),
			},
			{
				path: 'node_modules/fake/index.js',
				content: 'export function computeTotal() { return 0 }',
			},
		]

		const result = index.buildIndex(files)
		assert.equal(result.fileCount, 2, 'node_modules file must be skipped')
		assert.equal(result.ignoredCount, 1)

		const refs = index.findReferences('computeTotal')
		assert.ok(refs.length >= 3, `expected at least 3 references, got ${refs.length}`)
		assert.ok(refs.some((r) => r.file === 'src/math.js' && r.kind === 'export'))
		assert.ok(refs.some((r) => r.file === 'src/app.js' && r.kind === 'import'))
		assert.ok(refs.some((r) => r.file === 'src/app.js' && r.kind === 'call'))
		assert.equal(
			refs.some((r) => r.file.includes('node_modules')),
			false,
			'references must not include ignored directories'
		)
	})

	it('supports Record<string, string> input in buildIndex', () => {
		const index = new CallGraphIndex()
		const result = index.buildIndex({
			'src/a.js': 'export const alpha = 1',
			'src/b.js': "import { alpha } from './a.js'\nexport function run() { return alpha }",
		})
		assert.equal(result.fileCount, 2)
		const refs = index.findReferences('alpha')
		assert.ok(refs.some((r) => r.file === 'src/a.js' && r.kind === 'export'))
		assert.ok(refs.some((r) => r.file === 'src/b.js' && r.kind === 'import'))
	})

	it('does not use ts.createProgram in CallGraphIndex source', () => {
		const srcPath = path.join(pkgRoot, 'src/domain/ast/CallGraphIndex.js')
		const src = readFileSync(srcPath, 'utf8')
		assert.ok(src.includes('ts.createSourceFile'), 'must use ts.createSourceFile')
		assert.equal(src.includes('createProgram'), false, 'must NOT use ts.createProgram')
	})

	it('exports ./domain/ast/CallGraphIndex in package.json with .d.ts types path', () => {
		const pkg = JSON.parse(readFileSync(path.join(pkgRoot, 'package.json'), 'utf8'))
		const exp = pkg.exports['./domain/ast/CallGraphIndex']
		assert.ok(exp, 'package.json must export ./domain/ast/CallGraphIndex')
		assert.equal(exp.import, './src/domain/ast/CallGraphIndex.js')
		assert.equal(exp.types, './types/domain/ast/CallGraphIndex.d.ts')
	})
})
