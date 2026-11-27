import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Format, Model } from '../../../../../index.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkgRoot = resolve(__dirname, '../../../../../../')

describe('Release v3.4.1: Format export and TypeScript declarations', () => {
	it('exports Format extending Model from package entry point', () => {
		const fmt = new Format()
		assert.ok(fmt instanceof Model)
		assert.ok(fmt instanceof Format)
		assert.equal(fmt.stringify('ok'), 'ok')
		assert.equal(fmt.parse('ok'), 'ok')
		assert.equal(fmt.validate('ok'), true)
		assert.equal(fmt.validate(), true)
	})

	it('exports Format cleanly in generated types/index.d.ts without dangling identifier', () => {
		const dts = readFileSync(resolve(pkgRoot, 'types/index.d.ts'), 'utf8')
		const hasImport = /import\s+\{[^}]*\bFormat\b[^}]*\}\s+from\s+['"]\.\/domain\/(index|Format)\.js['"]/.test(dts)
		const hasDirectReexport = /export\s+\{[^}]*\bFormat\b[^}]*\}\s+from\s+['"]\.\/domain\/(index|Format)\.js['"]/.test(dts)
		assert.ok(
			hasImport || hasDirectReexport,
			'types/index.d.ts must import or directly re-export Format so TS2304 does not occur'
		)
	})

	it('generates optional parameter on Format.validate in types/domain/Format.d.ts (compatible with Model.validate)', () => {
		const formatDts = readFileSync(resolve(pkgRoot, 'types/domain/Format.d.ts'), 'utf8')
		assert.match(
			formatDts,
			/validate\(value\?:\s*any\):\s*boolean/,
			'Format.validate must accept optional value?: any to stay assignable to Model.validate()'
		)
	})
})
