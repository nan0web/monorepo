import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import DB from '@nan0web/db'
import DBFS from '../../../../src/DBFS.js'

describe('@nan0web/db-fs v3.6.6: .nan0 round-trip contract', () => {
	let tmpDir
	let dbfs
	let memdb

	beforeEach(async () => {
		tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dbfs-nan0-v366-'))
		dbfs = new DBFS({ root: tmpDir })
		await dbfs.connect()
		memdb = new DB()
		await memdb.connect()
	})

	afterEach(async () => {
		await dbfs.disconnect()
		await memdb.disconnect()
		await fs.rm(tmpDir, { recursive: true, force: true })
	})

	it('matches in-memory DB for Array<[string, object]> and Array<object> with nested objects', async () => {
		const data = {
			updatedAt: 1000,
			models: [
				[
					'id@provider',
					{
						pricing: { prompt: 0.06, completion: 0.33, speed: 92 },
						id: 'llama-3.3-70b',
						provider: 'hetzner',
					},
				],
			],
		}
		await memdb.saveDocument('cache/models', data)
		const expected = await memdb.loadDocument('cache/models')

		await dbfs.saveDocument('cache/models', data)
		const dbfs2 = new DBFS({ root: tmpDir })
		await dbfs2.connect()
		const actual = await dbfs2.loadDocument('cache/models')
		await dbfs2.disconnect()

		assert.deepStrictEqual(actual, expected)
	})
})
