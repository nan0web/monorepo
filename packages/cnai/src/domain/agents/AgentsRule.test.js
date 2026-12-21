import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { AgentsRule, validateAgentLayer } from './AgentsRule.js'

describe('AgentsRule', () => {
	it('uses static array default for tags and validates layers', () => {
		assert.equal(AgentsRule.tags.type, 'string[]')
		assert.deepEqual(AgentsRule.tags.default, [])
		assert.equal(validateAgentLayer(''), true)
		assert.equal(validateAgentLayer('L0'), true)
		assert.equal(validateAgentLayer('L4'), true)
		assert.equal(validateAgentLayer('L5'), false)
	})

	it('initializes defaults cleanly via Model super(data, options)', () => {
		const rule = new AgentsRule({ key: 'testing', title: 'Testing', layer: 'L2' })
		assert.equal(rule.key, 'testing')
		assert.equal(rule.title, 'Testing')
		assert.equal(rule.role, 'system')
		assert.equal(rule.mode, 'replace')
		assert.deepEqual(rule.tags, [])
		assert.equal(rule.layer, 'L2')
	})
})
