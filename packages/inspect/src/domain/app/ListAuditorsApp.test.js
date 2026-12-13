import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { DB } from '@nan0web/db'
import { InspectorApp } from './InspectorApp.js'
import { ListAuditorsApp } from './ListAuditorsApp.js'

/**
 * @param {AsyncGenerator<any, any, any>} gen
 */
async function drainGenerator(gen) {
	const intents = []
	let last = null
	while (true) {
		const step = await gen.next()
		if (step.done) {
			last = step.value
			break
		}
		intents.push(step.value)
	}
	return { intents, result: last }
}

describe('ListAuditorsApp & nan0inspect auditors/list/info routing', () => {
	it('lists all available platform-resolved auditors with config key and description', async () => {
		const db = new DB({
			predefined: [['package.json', JSON.stringify({ name: 'demo-js-pkg' })]],
		})
		await db.connect()

		const app = new ListAuditorsApp({ dir: '.' }, { db, t: (k) => k })
		const { intents, result } = await drainGenerator(app.run())

		assert.equal(result.data.ok, true)
		const auditors = result.data.auditors
		assert.ok(Array.isArray(auditors) && auditors.length >= 5)

		const names = auditors.map((a) => a.name)
		const keys = auditors.map((a) => a.alias)

		assert.ok(names.includes('JsDomainAuditor'), `Expected JsDomainAuditor in ${names}`)
		assert.ok(names.includes('PhaseAuditor'), `Expected PhaseAuditor in ${names}`)
		assert.ok(names.includes('JsHygieneAuditor'), `Expected JsHygieneAuditor in ${names}`)
		assert.ok(names.includes('JsVerificationAuditor'), `Expected JsVerificationAuditor in ${names}`)
		assert.ok(
			names.includes('CircularDependencyAuditor'),
			`Expected CircularDependencyAuditor in ${names}`
		)

		assert.ok(keys.includes('domain'))
		assert.ok(keys.includes('phase'))
		assert.ok(keys.includes('hygiene'))
		assert.ok(keys.includes('verification'))
		assert.ok(keys.includes('circular'))

		const tableIntent = intents.find((i) => i.type === 'render' && i.component === 'Table')
		assert.ok(tableIntent, 'Expected Table render intent')
		assert.equal(
			tableIntent.props.interactive,
			false,
			'Table must be non-interactive for CI / | cat'
		)
		assert.ok(
			tableIntent.props.data.every((row) => row['Config Key'] && row.Auditor && row.Description)
		)
	})

	it('routes nan0inspect auditors, list, and info to ListAuditorsApp', async () => {
		const db = new DB({
			predefined: [['package.json', JSON.stringify({ name: 'demo-js-pkg' })]],
		})
		await db.connect()

		for (const cmd of ['auditors', 'list', 'info']) {
			const inspector = new InspectorApp({ command: cmd, dir: '.' }, { db, t: (k) => k })
			const { intents, result } = await drainGenerator(inspector.run())

			assert.equal(result.data.ok, true, `Command "${cmd}" must succeed`)
			assert.ok(
				Array.isArray(result.data.auditors) && result.data.auditors.length > 0,
				`Command "${cmd}" must return auditors list`
			)
			const tableIntent = intents.find((i) => i.type === 'render' && i.component === 'Table')
			assert.ok(tableIntent, `Command "${cmd}" must render auditors Table`)

			if (cmd === 'info') {
				const detailIntents = intents.filter((i) => i.type === 'show')
				assert.ok(
					detailIntents.length > 0,
					'Command "info" must emit detailed info intents for auditors'
				)
			}
		}
	})

	it('shows detailed info for a specific auditor when running nan0inspect info <auditor>', async () => {
		const db = new DB({
			predefined: [['package.json', JSON.stringify({ name: 'demo-js-pkg' })]],
		})
		await db.connect()

		const inspector = new InspectorApp({ command: 'info', dir: 'phase' }, { db, t: (k) => k })
		const { intents, result } = await drainGenerator(inspector.run())

		assert.equal(result.data.ok, true)
		assert.equal(result.data.auditors.length, 1, 'Expected exactly 1 auditor for "info phase"')
		assert.equal(result.data.auditors[0].alias, 'phase')
		assert.equal(result.data.auditors[0].name, 'PhaseAuditor')

		const tableIntent = intents.find((i) => i.type === 'render' && i.component === 'Table')
		assert.equal(tableIntent, undefined, 'Specific "info phase" should not dump the full table')

		const showMessages = intents
			.filter((i) => i.type === 'show')
			.map((i) => i.message)
			.join('\n')
		assert.ok(showMessages.includes('PhaseAuditor'))
		assert.ok(showMessages.includes('phase'))
		assert.ok(showMessages.includes('Checks & Rules:'))
		assert.ok(showMessages.includes('phase.seed'))
	})
})
