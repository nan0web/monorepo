import { describe, it } from 'node:test'
import { strict as assert } from 'node:assert'
import { spawn } from 'node:child_process'
import process from 'node:process'
import DBFS from '@nan0web/db-fs'

const pkgDb = new DBFS({ root: '.' })
const commandsDb = new DBFS({ root: 'src/commands' })

describe('nan0test CLI packaging contract', () => {
	it('includes bin/**/*.js in package.json files', async () => {
		const pkg = await pkgDb.loadDocument('package.json', {})
		assert.ok(Array.isArray(pkg.files), 'package.json files must be an array')
		assert.ok(pkg.files.includes('bin/**/*.js'), 'package.json files must include bin/**/*.js')
	})

	it('declares @nan0web/ui-cli and runtime CLI imports in dependencies', async () => {
		const pkg = await pkgDb.loadDocument('package.json', {})
		const deps = pkg.dependencies ?? {}
		const devDeps = pkg.devDependencies ?? {}

		assert.ok(deps['@nan0web/ui-cli'], '@nan0web/ui-cli must be listed in dependencies')
		assert.equal(
			devDeps['@nan0web/ui-cli'],
			undefined,
			'@nan0web/ui-cli must not remain in devDependencies',
		)
	})

	it('runs bin/nan0test.js parse --fail on TAP fixture without errors', async () => {
		const tapInput = await commandsDb.loadDocument('parse.test.context.txt', '')

		const result = await new Promise((resolve, reject) => {
			const child = spawn(process.execPath, ['bin/nan0test.js', 'parse', '--fail'], {
				cwd: process.cwd(),
				stdio: ['pipe', 'pipe', 'pipe'],
			})
			let stdout = ''
			let stderr = ''
			child.stdout.on('data', (chunk) => {
				stdout += chunk.toString()
			})
			child.stderr.on('data', (chunk) => {
				stderr += chunk.toString()
			})
			child.on('error', reject)
			child.on('close', (code) => resolve({ code, stdout, stderr }))
			child.stdin.write(tapInput)
			child.stdin.end()
		})

		assert.equal(result.code, 0, `Expected exit code 0, stderr: ${result.stderr}`)
		assert.equal(result.stderr.includes('ERR_MODULE_NOT_FOUND'), false)
		assert.ok(result.stdout.includes('✖ failing tests:'))
	})
})
