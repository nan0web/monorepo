import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PayloadCollectionTemplate } from '../../../../src/templates/PayloadCollectionTemplate.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkgRoot = resolve(__dirname, '../../../..')

describe('Release v3.5.2: @nan0web/ui dependency & canonical subpath imports', () => {
	it('1.1 declares @nan0web/ui in dependencies or peerDependencies of package.json', () => {
		const pkg = JSON.parse(readFileSync(resolve(pkgRoot, 'package.json'), 'utf8'))
		const hasDep = Boolean(pkg.dependencies?.['@nan0web/ui'] || pkg.peerDependencies?.['@nan0web/ui'])
		assert.ok(hasDep, 'package.json must declare @nan0web/ui in dependencies or peerDependencies')
	})

	it('1.2 PayloadCollectionTemplate imports CodeTemplate from @nan0web/ui/domain', () => {
		const src = readFileSync(resolve(pkgRoot, 'src/templates/PayloadCollectionTemplate.js'), 'utf8')
		assert.ok(
			!/from\s+['"]@nan0web\/ui['"]/.test(src),
			'PayloadCollectionTemplate.js must not import from root @nan0web/ui',
		)
		assert.match(
			src,
			/import\s+\{\s*CodeTemplate\s*\}\s+from\s+['"]@nan0web\/ui\/domain['"]/,
			'PayloadCollectionTemplate.js must import CodeTemplate from @nan0web/ui/domain',
		)
	})

	it('1.3 PayloadApp and SeedModel use canonical @nan0web/ui/domain imports', () => {
		const payloadApp = readFileSync(resolve(pkgRoot, 'src/domain/PayloadApp.js'), 'utf8')
		assert.ok(
			!/from\s+['"]@nan0web\/ui['"]/.test(payloadApp),
			'PayloadApp.js must not import from root @nan0web/ui',
		)
		assert.match(
			payloadApp,
			/import\s+\{\s*ModelAsApp\s*\}\s+from\s+['"]@nan0web\/ui\/domain['"]/,
			'PayloadApp.js must import ModelAsApp from @nan0web/ui/domain',
		)
		const seedModel = readFileSync(resolve(pkgRoot, 'src/domain/SeedModel.js'), 'utf8')
		assert.ok(
			!/import\(['"]@nan0web\/ui['"]\)/.test(seedModel),
			'SeedModel.js must not reference root @nan0web/ui in JSDoc',
		)
	})

	it('1.4 PayloadCollectionTemplate.compileSync() succeeds', () => {
		const tpl = new PayloadCollectionTemplate({
			collectionSlug: 'news',
			useAsTitle: 'title',
			labels: { singular: 'News', plural: 'News' },
			group: 'Content',
			fields: [{ name: 'title', type: 'text' }],
		})
		const output = tpl.compileSync()
		assert.match(output, /slug:\s*'news'/)
		assert.match(output, /const collectionSlug = 'news'/)
		assert.match(output, /const useAsTitle = 'title'/)
	})

	it('1.5 package.json version is 3.5.2', () => {
		const pkg = JSON.parse(readFileSync(resolve(pkgRoot, 'package.json'), 'utf8'))
		assert.equal(pkg.version, '3.5.2')
	})
})
