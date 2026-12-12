import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'

describe('Release vX.Y.Z Specification', () => {
	it('verifies core domain contract with In-Memory DB', async () => {
		const db = new DB({ predefined: [['config', { enabled: true }]] })
		await db.connect()

		const cfg = await db.loadDocument('config')
		assert.equal(cfg.enabled, true)
	})
})
