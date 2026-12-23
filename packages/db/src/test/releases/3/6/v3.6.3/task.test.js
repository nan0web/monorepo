import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '../../../../../index.js'

describe('Release v3.6.3 Regression: createRootUp with dot-prefixed directories', () => {
	it('treats .agent/strategy as extensionless and searches DATA_EXTNAMES', async () => {
		const db = new DB({
			predefined: new Map([
				['/root/.agent/strategy.nan0', { budgetLimitUsd: 3 }],
			]),
		})
		await db.connect()

		const found = await db.createRootUp('.agent/strategy', '/root/a/b')
		assert.equal(found.cwd, '/root')
		assert.equal(found.root, 'a/b')
	})
})
