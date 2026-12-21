import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { AgentsRule } from './AgentsRule.js'
import { AgentsDocument } from './AgentsDocument.js'

describe('AgentsDocument', () => {
	it('parses frontmatter via @nan0web/markdown and falls back intent to H1', () => {
		const raw = [
			'---',
			'$schema: "@nan0web/cnai/agents"',
			'fractal: "nan.web"',
			'layer: "L2"',
			'locale: "en"',
			'parent: "../AGENTS.md"',
			'---',
			'',
			'# NaN•Web Platform (L2)',
			'',
			'## Invariants #invariants',
			'- Use $db',
		].join('\n')

		const doc = AgentsDocument.parse(raw, 'nan.web/AGENTS.md')
		assert.equal(doc.$schema, '@nan0web/cnai/agents')
		assert.equal(doc.fractal, 'nan.web')
		assert.equal(doc.layer, 'L2')
		assert.equal(doc.locale, 'en')
		assert.equal(doc.parent, '../AGENTS.md')
		assert.equal(doc.intent, 'NaN•Web Platform (L2)')
		assert.equal(doc.rules.length, 1)
		assert.ok(doc.rules[0] instanceof AgentsRule)
		assert.equal(doc.rules[0].key, 'invariants')
		assert.equal(doc.rules[0].title, 'Invariants')
		assert.equal(doc.rules[0].role, 'system')
		assert.equal(doc.rules[0].mode, 'replace')
	})

	it('parses #tag, #tag+, #system, #user, multiple tags, and unknown headings', () => {
		const raw = [
			'---',
			'layer: "L1"',
			'---',
			'# Layer 1',
			'## Testing #testing',
			'- Base testing rule',
			'## More Testing #testing+ #user',
			'- Extra user testing note',
			'## Explicit System #safety #system',
			'- Stay safe',
			'## Unmarked Section',
			'- Needs a tag',
		].join('\n')

		const doc = AgentsDocument.parse(raw, 'src/AGENTS.md')
		assert.equal(doc.rules.length, 4)

		const [r1, r2, r3, r4] = doc.rules
		assert.equal(r1.key, 'testing')
		assert.equal(r1.mode, 'replace')
		assert.deepEqual(r1.tags, ['testing'])

		assert.equal(r2.key, 'testing')
		assert.equal(r2.mode, 'append')
		assert.equal(r2.role, 'user')
		assert.deepEqual(r2.tags, ['testing', 'user'])

		assert.equal(r3.key, 'safety')
		assert.equal(r3.role, 'system')

		assert.equal(r4.key, 'unknown')
		assert.equal(r4.title, 'Unmarked Section')
	})

	it('streams loaded files L0->leaf via show(), replaces/appends by tag, and builds trace', async () => {
		const db = new DB({
			predefined: [
				[
					'AGENTS.md',
					[
						'---',
						'layer: "L0"',
						'locale: "en"',
						'---',
						'# Root L0',
						'## Invariants #invariants',
						'- Root L0 rule',
						'## Testing #testing',
						'- Base L0 test',
						'## Forbidden #forbidden',
						'- Old L0 ban',
						'## Untagged L0',
						'- Audit L0',
					].join('\n'),
				],
				[
					'src/AGENTS.md',
					[
						'---',
						'layer: "L1"',
						'locale: "en"',
						'parent: "../AGENTS.md"',
						'---',
						'# Dev L1',
						'## QA #forbidden',
						'- New L1 ban',
						'## Extra Testing #testing+ #user',
						'- Verify in memory L1',
						'## New Rule #tdd',
						'- Red Green Refactor',
						'## Duplicate #tdd',
						'- Second tdd entry in L1',
					].join('\n'),
				],
			],
		})
		await db.connect()

		const app = new AgentsDocument({ path: 'src/AGENTS.md', cascade: true }, { db })
		const events = []
		for await (const ev of app.run()) events.push(ev)

		const showEvents = events.filter((e) => e.type === 'show')
		assert.equal(showEvents.length, 2)
		assert.equal(showEvents[0].message, 'Loaded L0: AGENTS.md')
		assert.equal(showEvents[1].message, 'Loaded L1: src/AGENTS.md')

		const finalResult = events.find((e) => e.type === 'result')
		assert.ok(finalResult)
		const { system, user, trace } = finalResult.data

		assert.ok(system.includes('Root L0 rule'))
		assert.ok(system.includes('New L1 ban'))
		assert.ok(!system.includes('Old L0 ban'))
		assert.ok(system.includes('Base L0 test'))
		assert.ok(user.includes('Verify in memory L1'))
		assert.ok(!system.includes('Verify in memory L1'))

		assert.deepEqual(trace.loaded, [
			{ path: 'AGENTS.md', layer: 'L0', rulesCount: 4 },
			{ path: 'src/AGENTS.md', layer: 'L1', rulesCount: 4 },
		])
		assert.deepEqual(trace.overridden, [
			{ key: 'forbidden', from: 'AGENTS.md', to: 'src/AGENTS.md' },
		])
		assert.deepEqual(trace.appended, [{ key: 'testing', from: 'AGENTS.md', to: 'src/AGENTS.md' }])
		assert.deepEqual(trace.unknown, [{ title: 'Untagged L0', source: 'AGENTS.md' }])
		assert.deepEqual(trace.duplicates, [
			{ key: 'tdd', sources: ['src/AGENTS.md', 'src/AGENTS.md'] },
		])
	})

	it('appends into the same rule when role matches (#testing+ with default system role)', async () => {
		const db = new DB({
			predefined: [
				['AGENTS.md', '---\nlayer: "L0"\n---\n# Root\n## Testing #testing\nBase rule'],
				[
					'src/AGENTS.md',
					'---\nlayer: "L1"\nparent: "../AGENTS.md"\n---\n# Dev\n## More #testing+\nAppended rule',
				],
			],
		})
		await db.connect()

		const app = new AgentsDocument({ path: 'src/AGENTS.md', cascade: true }, { db })
		const events = []
		for await (const ev of app.run()) events.push(ev)

		const { system, user, rules, trace } = events.find((e) => e.type === 'result').data
		assert.equal(rules.length, 1)
		assert.ok(system.includes('Base rule'))
		assert.ok(system.includes('Appended rule'))
		assert.equal(user, '')
		assert.deepEqual(trace.appended, [{ key: 'testing', from: 'AGENTS.md', to: 'src/AGENTS.md' }])
	})
})
