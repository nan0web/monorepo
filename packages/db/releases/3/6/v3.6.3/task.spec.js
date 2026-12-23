import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '../../../../src/DB/DB.js'

describe('@nan0web/db v3.6.3: createRootUp with dot-prefixed directories', () => {
	it('treats .agent/strategy as extensionless and searches DATA_EXTNAMES', async () => {
		const db = new DB({
			predefined: [
				['/root/.agent/strategy.nan0', { budgetLimitUsd: 3 }],
			],
		})
		await db.connect()

		const found = await db.createRootUp('.agent/strategy', '/root/a/b')
		assert.equal(found.cwd, '/root')
		assert.equal(found.root, 'a/b')
	})
})
