import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import DB from '@nan0web/db'

const PKG_ROOT = path.resolve(import.meta.dirname, '../../../..')

describe('Release v3.12.0 Contracts', () => {
	it('splits AgentsRule and AgentsDocument into src/domain/agents/ without AgentMD alias', async () => {
		const ruleMod = await import('../../../../src/domain/agents/AgentsRule.js')
		const docMod = await import('../../../../src/domain/agents/AgentsDocument.js')

		assert.equal(typeof ruleMod.AgentsRule, 'function')
		assert.equal(typeof docMod.AgentsDocument, 'function')
		assert.equal('AgentMD' in docMod, false, 'AgentMD alias must be removed')

		assert.equal(ruleMod.AgentsRule.tags.type, 'string[]')
		assert.deepEqual(ruleMod.AgentsRule.tags.default, [])
		assert.equal(typeof ruleMod.AgentsRule.tags.default, 'object', 'default must not be a factory function')

		assert.ok(Array.isArray(ruleMod.AgentsRule.layer.options))
		assert.equal(typeof ruleMod.AgentsRule.layer.validate, 'function')
		assert.equal(ruleMod.AgentsRule.layer.validate('L2'), true)
		assert.equal(ruleMod.AgentsRule.layer.validate('L9'), false)

		assert.ok(Array.isArray(docMod.AgentsDocument.layer.options))
		assert.equal(typeof docMod.AgentsDocument.layer.validate, 'function')
		assert.equal(docMod.AgentsDocument.alias, 'agents')
	})

	it('composes cascading AGENTS.md using $db path methods and emits show() instead of log()', async () => {
		const { AgentsDocument } = await import('../../../../src/domain/agents/AgentsDocument.js')
		const db = new DB({
			predefined: [
				[
					'AGENTS.md',
					[
						'---',
						'layer: "L0"',
						'---',
						'# Root',
						'## Base #invariants',
						'Rule L0',
						'## Testing #testing',
						'Test L0',
						'## Old #forbidden',
						'Old L0',
						'## Untagged',
						'No tag',
					].join('\n'),
				],
				[
					'src/AGENTS.md',
					[
						'---',
						'layer: "L1"',
						'parent: "../AGENTS.md"',
						'---',
						'# Dev',
						'## Override #forbidden',
						'New L1',
						'## Extra #testing+ #user',
						'User test L1',
						'## First #tdd',
						'TDD 1',
						'## Second #tdd',
						'TDD 2',
					].join('\n'),
				],
			],
		})
		await db.connect()

		const app = new AgentsDocument({ path: 'src/AGENTS.md', cascade: true }, { db })
		const events = []
		for await (const ev of app.run()) events.push(ev)

		const logEvents = events.filter((e) => e.type === 'log')
		assert.equal(logEvents.length, 0, 'AgentsDocument must use show() instead of log()')

		const showEvents = events.filter((e) => e.type === 'show')
		assert.equal(showEvents.length, 2)
		assert.ok(showEvents[0].message.includes('L0'))
		assert.ok(showEvents[0].message.includes('AGENTS.md'))
		assert.ok(showEvents[1].message.includes('L1'))
		assert.ok(showEvents[1].message.includes('src/AGENTS.md'))

		const res = events.find((e) => e.type === 'result')
		assert.ok(res)
		assert.ok(res.data.system.includes('New L1'))
		assert.ok(!res.data.system.includes('Old L0'))
		assert.ok(res.data.user.includes('User test L1'))
		assert.equal(res.data.trace.duplicates.length, 1)
		assert.equal(res.data.trace.unknown.length, 1)
	})

	it('AiAppModel uses static UI templates without hardcoded error strings', async () => {
		const { AiAppModel } = await import('../../../../src/domain/apps/AiAppModel.js')
		assert.ok(AiAppModel.UI.unknownCommand)
		assert.ok(AiAppModel.UI.missingRun)

		const app = new AiAppModel({ command: 'nope' }, { appName: 'cnai' })
		const events = []
		for await (const ev of app.run()) events.push(ev)
		const err = events.find((e) => e.type === 'show' && e.level === 'error')
		assert.ok(err)
		assert.ok(err.message.includes('nope'))
		assert.ok(err.message.includes('cnai'))
	})

	it('categorizes src/domain/ into K <= 7 entries (6 dirs + index.js)', async () => {
		const domainDir = path.join(PKG_ROOT, 'src/domain')
		const entries = await fs.readdir(domainDir)
		const sorted = entries.sort()
		assert.deepEqual(sorted, ['agents', 'apps', 'core', 'index', 'index.js', 'intents', 'utils'])
		assert.ok(sorted.length <= 7)
	})

	it('runs standalone MCP logic from cwd without monorepo defaultWorkspaceRoot', async () => {
		const { McpServerApp, buildMcpCallEntry } = await import(
			'../../../../src/domain/apps/McpServerApp.js'
		)
		assert.equal(typeof McpServerApp, 'function')
		assert.equal(typeof buildMcpCallEntry, 'function')

		const binSrc = await fs.readFile(path.join(PKG_ROOT, 'bin/mcp-server.js'), 'utf8')
		assert.ok(binSrc.includes('bootstrapApp'), 'bin/mcp-server.js must use bootstrapApp')
		assert.ok(!binSrc.includes('defaultWorkspaceRoot'), 'Must not hardcode monorepo root')
		assert.ok(binSrc.split('\n').length <= 60, 'bin/mcp-server.js must be a thin wrapper')

		const db = new DB({
			predefined: [
				['AGENTS.md', '---\nlayer: "L0"\n---\n# Standalone\n## Rule #base\nOK'],
			],
		})
		await db.connect()
		const app = new McpServerApp({}, { db })
		const toolRes = await app.handleTool('compose_agents_md', { path: 'AGENTS.md' })
		assert.ok(!toolRes.isError)
		const parsed = JSON.parse(toolRes.content[0].text)
		assert.ok(parsed.system.includes('OK'))
	})
})
