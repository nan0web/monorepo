import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import DBFS from '../../../../src/DBFS.js'

describe('@nan0web/db-fs v3.6.5: DBFS.location() extension lookup', () => {
	let tmpDir
	let db

	beforeEach(async () => {
		tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dbfs-loc-ext-'))
		db = new DBFS({ root: tmpDir })
	})

	afterEach(async () => {
		await fs.rm(tmpDir, { recursive: true, force: true })
	})

	it('resolves existing .nan0 file when URI has no extension', async () => {
		const agentDir = path.join(tmpDir, '.agent')
		await fs.mkdir(agentDir, { recursive: true })
		const target = path.join(agentDir, 'strategy.nan0')
		await fs.writeFile(target, 'budgetLimitUsd: 2\n', 'utf8')

		assert.equal(db.location('.agent/strategy'), target)
	})

	it('resolves existing .json file when .nan0 does not exist', async () => {
		const agentDir = path.join(tmpDir, '.agent')
		await fs.mkdir(agentDir, { recursive: true })
		const target = path.join(agentDir, 'strategy.json')
		await fs.writeFile(target, '{"budgetLimitUsd":2}\n', 'utf8')

		assert.equal(db.location('.agent/strategy'), target)
	})

	it('keeps exact path when file or directory already exists', async () => {
		const dir = path.join(tmpDir, 'notes')
		await fs.mkdir(dir, { recursive: true })

		assert.equal(db.location('notes'), dir)
	})

	it('keeps base path when no file with DATA_EXTNAMES exists', () => {
		assert.equal(db.location('.agent/missing'), path.join(tmpDir, '.agent/missing'))
	})

	it('keeps explicit extension path unchanged', () => {
		assert.equal(db.location('.agent/strategy.yaml'), path.join(tmpDir, '.agent/strategy.yaml'))
	})

	it('treats virtual /bin/check-package.sh subUri as non-physical inside cwd and mount', () => {
		const project = new DBFS({ cwd: tmpDir, root: '' })
		assert.equal(project.location('/bin/check-package.sh'), path.join(tmpDir, 'bin/check-package.sh'))

		const root = new DBFS({ cwd: '/tmp', root: '' })
		root.mount('', project)
		assert.equal(root.location('bin/check-package.sh'), path.join(tmpDir, 'bin/check-package.sh'))
	})
})
