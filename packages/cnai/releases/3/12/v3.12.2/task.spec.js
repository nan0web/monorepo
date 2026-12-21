import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { AgentsDocument } from '../../../../src/domain/agents/AgentsDocument.js'

describe('Release v3.12.2: AgentsDocument parent boundary warning', () => {
	it('defines localized parentAboveRoot template in AgentsDocument.UI', () => {
		assert.equal(typeof AgentsDocument.UI.parentAboveRoot, 'string')
		assert.ok(AgentsDocument.UI.parentAboveRoot.includes('{parent}'))
	})

	it('defines usageExamples in AgentsDocument.UI for --help output', () => {
		assert.ok(Array.isArray(AgentsDocument.UI.usageExamples))
		assert.ok(AgentsDocument.UI.usageExamples.length >= 3)
		assert.ok(AgentsDocument.UI.usageExamples.every((ex) => ex.includes('{cmd}')))
	})

	it('supports --short (-s) without --json to emit only path and intent show() without JSON result', async () => {
		const db = new DB({
			predefined: [
				['AGENTS.md', '---\nlayer: "L0"\nintent: "Root intent"\n---\n# Root\n## Base #base\n- Rule'],
				[
					'src/AGENTS.md',
					'---\nlayer: "L1"\nparent: "../AGENTS.md"\n---\n# Src Layer\n## Dev #dev\n- Rule',
				],
			],
		})
		await db.connect()

		const app = new AgentsDocument({ path: 'src/AGENTS.md', short: true }, { db })
		const events = []
		for await (const ev of app.run()) events.push(ev)

		const infoEvents = events.filter((e) => e.type === 'show' && e.level === 'info')
		assert.equal(infoEvents.length, 2)
		assert.ok(infoEvents[0].message.includes('AGENTS.md'))
		assert.ok(infoEvents[0].message.includes('Root intent'))
		assert.ok(infoEvents[1].message.includes('src/AGENTS.md'))
		assert.ok(infoEvents[1].message.includes('Src Layer'))

		const finalResult = events.find((e) => e.type === 'result')
		assert.equal(finalResult, undefined)
	})

	it('supports --json without emitting show() or warn() noise to stdout', async () => {
		const db = new DB({
			predefined: [
				[
					'AGENTS.md',
					'---\nlayer: "L2"\nparent: "../AGENTS.md"\n---\n# Root\n## Base #base\n- Rule',
				],
			],
		})
		await db.connect()

		const app = new AgentsDocument({ path: 'AGENTS.md', json: true }, { db })
		const events = []
		for await (const ev of app.run()) events.push(ev)

		const showEvents = events.filter((e) => e.type === 'show')
		assert.equal(showEvents.length, 0)

		const finalResult = events.find((e) => e.type === 'result')
		assert.ok(finalResult)
		assert.equal(finalResult.data.trace.unresolvedParent, '../AGENTS.md')
		assert.equal(finalResult.data.trace.warnings.length, 1)
	})

	it('supports --short --json to emit clean { layers, warnings } JSON without show() noise', async () => {
		const db = new DB({
			predefined: [
				[
					'AGENTS.md',
					'---\nlayer: "L2"\nparent: "../AGENTS.md"\nintent: "Platform L2"\n---\n# Root\n## Base #base\n- Rule',
				],
			],
		})
		await db.connect()

		const app = new AgentsDocument({ path: 'AGENTS.md', short: true, json: true }, { db })
		const events = []
		for await (const ev of app.run()) events.push(ev)

		const showEvents = events.filter((e) => e.type === 'show')
		assert.equal(showEvents.length, 0)

		const finalResult = events.find((e) => e.type === 'result')
		assert.ok(finalResult)
		assert.deepEqual(finalResult.data.layers, [{ path: 'AGENTS.md', intent: 'Platform L2' }])
		assert.equal(finalResult.data.warnings.length, 1)
		assert.equal(finalResult.data.warnings[0].parent, '../AGENTS.md')
	})

	it('emits warn intent and records unresolvedParent/warnings when root AGENTS.md has parent: ../AGENTS.md', async () => {
		const db = new DB({
			predefined: [
				[
					'AGENTS.md',
					[
						'---',
						'layer: "L2"',
						'parent: "../AGENTS.md"',
						'---',
						'# Platform L2',
						'## Core #core',
						'- Use $db',
					].join('\n'),
				],
			],
		})
		await db.connect()

		const app = new AgentsDocument({ path: 'AGENTS.md', cascade: true }, { db })
		const events = []
		for await (const ev of app.run()) events.push(ev)

		const warnEvents = events.filter((e) => e.type === 'show' && e.level === 'warn')
		assert.equal(warnEvents.length, 1)
		assert.ok(warnEvents[0].message.includes('../AGENTS.md'))
		assert.equal(
			warnEvents[0].message,
			AgentsDocument.UI.parentAboveRoot.replace('{parent}', '../AGENTS.md')
		)

		const finalResult = events.find((e) => e.type === 'result')
		assert.ok(finalResult)
		const { trace } = finalResult.data
		assert.equal(trace.unresolvedParent, '../AGENTS.md')
		assert.equal(trace.warnings.length, 1)
		assert.equal(trace.warnings[0].path, 'AGENTS.md')
		assert.equal(trace.warnings[0].parent, '../AGENTS.md')
		assert.equal(trace.warnings[0].message, warnEvents[0].message)
	})

	it('emits warn intent when nested AGENTS.md climbs above root via ../../AGENTS.md', async () => {
		const db = new DB({
			predefined: [
				[
					'src/AGENTS.md',
					[
						'---',
						'layer: "L3"',
						'parent: "../../AGENTS.md"',
						'---',
						'# Nested L3',
						'## Rule #rule',
						'- Stay clean',
					].join('\n'),
				],
			],
		})
		await db.connect()

		const app = new AgentsDocument({ path: 'src/AGENTS.md', cascade: true }, { db })
		const events = []
		for await (const ev of app.run()) events.push(ev)

		const warnEvents = events.filter((e) => e.type === 'show' && e.level === 'warn')
		assert.equal(warnEvents.length, 1)
		assert.ok(warnEvents[0].message.includes('../../AGENTS.md'))

		const { trace } = events.find((e) => e.type === 'result').data
		assert.equal(trace.unresolvedParent, '../../AGENTS.md')
		assert.equal(trace.warnings.length, 1)
		assert.equal(trace.warnings[0].path, 'src/AGENTS.md')
	})

	it('does not warn when parent stays inside current VFS root', async () => {
		const db = new DB({
			predefined: [
				['AGENTS.md', '---\nlayer: "L0"\n---\n# Root\n## Base #base\n- Base rule'],
				[
					'src/AGENTS.md',
					'---\nlayer: "L1"\nparent: "../AGENTS.md"\n---\n# Src\n## Dev #dev\n- Dev rule',
				],
			],
		})
		await db.connect()

		const app = new AgentsDocument({ path: 'src/AGENTS.md', cascade: true }, { db })
		const events = []
		for await (const ev of app.run()) events.push(ev)

		const warnEvents = events.filter((e) => e.type === 'show' && e.level === 'warn')
		assert.equal(warnEvents.length, 0)

		const { trace } = events.find((e) => e.type === 'result').data
		assert.equal(trace.unresolvedParent, null)
		assert.deepEqual(trace.warnings, [])
	})

	it('does not warn when cascade is disabled', async () => {
		const db = new DB({
			predefined: [
				['AGENTS.md', '---\nlayer: "L2"\nparent: "../AGENTS.md"\n---\n# Root\n## Base #base\n- Rule'],
			],
		})
		await db.connect()

		const app = new AgentsDocument({ path: 'AGENTS.md', cascade: false }, { db })
		const events = []
		for await (const ev of app.run()) events.push(ev)

		const warnEvents = events.filter((e) => e.type === 'show' && e.level === 'warn')
		assert.equal(warnEvents.length, 0)

		const { trace } = events.find((e) => e.type === 'result').data
		assert.equal(trace.unresolvedParent, null)
		assert.deepEqual(trace.warnings, [])
	})
})
