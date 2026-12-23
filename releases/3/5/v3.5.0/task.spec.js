import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { VersionsApp } from '../../../../bin/versions.js'

describe('Release v3.5.0: VersionsApp progress & fast discovery', () => {
	it('yields progress intents with total count before result', async () => {
		const db = new DB({
			predefined: [
				['packages/types/package.json', { name: '@nan0web/types', version: '3.5.0' }],
				['packages/db/package.json', { name: '@nan0web/db', version: '3.6.4' }],
				['apps/llimo.app/package.json', { name: '@nan0web/llimo.app', version: '3.3.0' }],
			],
		})
		await db.connect()

		const app = new VersionsApp(
			{ offline: true, json: true },
			{
				db,
				gitStatus: () => '',
				gitTags: () => '',
				npmVersion: async () => '',
			}
		)

		const progressEvents = []
		const gen = app.run()
		let step = await gen.next()
		while (!step.done) {
			if (step.value?.type === 'progress') progressEvents.push(step.value)
			step = await gen.next()
		}

		assert.equal(progressEvents.length, 3)
		assert.equal(progressEvents[0].value, 1)
		assert.equal(progressEvents[0].total, 3)
		assert.equal(progressEvents[2].value, 3)
		assert.equal(progressEvents[2].total, 3)
	})
})
