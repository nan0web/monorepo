import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { modelFromArgv } from '../../../../src/ui/core/modelFromArgv.js'

describe('Release v3.5.5: --no-<flag> boolean negation', () => {
	it('parses --no-mcp and --no-rules as false', () => {
		class ConfigModel {
			static mcp = { default: true, type: 'boolean' }
			static rules = { default: true, type: 'boolean' }
			constructor(data = {}) {
				this.mcp = data.mcp ?? ConfigModel.mcp.default
				this.rules = data.rules ?? ConfigModel.rules.default
			}
		}
		const model = modelFromArgv(ConfigModel, ['--no-mcp', '--no-rules'])
		assert.equal(model.mcp, false)
		assert.equal(model.rules, false)
	})
})
