import { describe, it } from 'node:test'
import { strict as assert } from 'node:assert'
import DBFS from '@nan0web/db-fs'

const pkgDb = new DBFS({ root: '.' })
const releaseDb = new DBFS({ root: 'releases/3/4/v3.4.1' })

describe('Release v3.4.1: Global nan0test CLI packaging fix', () => {
	it('declares bin/**/*.js in package.json files', async () => {
		const pkg = await pkgDb.loadDocument('package.json', {})
		assert.ok(Array.isArray(pkg.files))
		assert.ok(pkg.files.includes('bin/**/*.js'))
	})

	it('moves @nan0web/ui-cli from devDependencies to dependencies', async () => {
		const pkg = await pkgDb.loadDocument('package.json', {})
		assert.ok(pkg.dependencies?.['@nan0web/ui-cli'])
		assert.equal(pkg.devDependencies?.['@nan0web/ui-cli'], undefined)
	})

	it('contains required patch release documents (task.md, task.spec.js, user.md)', async () => {
		const taskMd = await releaseDb.loadDocument('task.md', '')
		const userMd = await releaseDb.loadDocument('user.md', '')
		assert.ok(String(taskMd).includes('version: 3.4.1'))
		assert.ok(String(userMd).length > 0)
	})

	it.todo('global nan0test parse --fail works after publish & reinstall')
})
