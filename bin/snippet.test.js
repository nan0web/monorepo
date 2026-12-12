import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { Snippets, SnippetApp } from './snippet.js'

const CSV_FIXTURE = [
	'name,file,description',
	'model,model.js,Model-as-Schema v2 domain class',
	'app,app.js,OLMUI ModelAsApp command',
	'app-options,app-options.js,Extending ModelAsApp with custom options',
	'story,story.js,Scenario test',
	'spec,spec.js,Contract test',
	'ui-component,ui-component.js,Lit web component',
	'adapter,adapter.js,OLMUI adapter',
	'config,config.nan0,Inspect config',
].join('\n')

describe('Canonical Snippets Registry (test:snippets)', () => {
	const expectedKinds = [
		'model',
		'app',
		'app-options',
		'story',
		'spec',
		'ui-component',
		'adapter',
		'config',
	]

	it('transforms CSV rows into keyed record via Snippets model using In-Memory DB', async () => {
		const rows = expectedKinds.map((name) => ({ name, file: `${name}.js`, description: name }))
		const db = new DB({ predefined: [['snippets/_/snippets.csv', rows]] })
		await db.connect()
		const loaded = await db.loadDocument('snippets/_/snippets.csv', [])
		const record = new Snippets(loaded).toRecord()
		assert.equal(Object.keys(record).length, 8)
		for (const kind of expectedKinds) {
			assert.ok(record[kind]?.file, `Missing snippet entry: ${kind}`)
		}
	})

	for (const kind of expectedKinds) {
		it(`serves "${kind}" snippet via SnippetApp on In-Memory DB`, async () => {
			const rows = [{ name: kind, file: `${kind}.js`, description: kind }]
			const db = new DB({
				predefined: [
					['snippets/_/snippets.csv', rows],
					[`snippets/${kind}.js`, `// ${kind} snippet\nexport const ok = true\n`],
				],
			})
			await db.connect()
			const app = new SnippetApp({ kind }, { db })
			const gen = app.run()
			let step = await gen.next()
			while (!step.done) step = await gen.next()
			const res = step.value?.data || step.value
			assert.equal(res.ok, true)
			assert.ok(res.content.includes(kind))
		})
	}

	it('returns ok: false with descriptive message for unknown snippet kind', async () => {
		const db = new DB({
			predefined: [['snippets/_/snippets.csv', [{ name: 'model', file: 'model.js', description: 'm' }]]],
		})
		await db.connect()
		const app = new SnippetApp({ kind: 'nonexistent' }, { db })
		const gen = app.run()
		let step = await gen.next()
		while (!step.done) step = await gen.next()
		const res = step.value?.data || step.value
		assert.equal(res.ok, false)
		assert.match(res.error, /Unknown snippet "nonexistent"/)
		assert.ok(CSV_FIXTURE.includes('app-options'))
	})
})
