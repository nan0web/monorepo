import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import DB from '@nan0web/db'
import DBFS from '@nan0web/db-fs'
import {
	AiStrategyModel,
	StrategyListModel,
	StrategyEditModel,
} from '../../../../src/domain/strategy/AiStrategyModel.js'

/**
 * Runs an OLMUI generator with scripted responses to `ask` intents.
 * @param {AsyncGenerator} gen
 * @param {Array<any>} [answers]
 */
async function runWithAnswers(gen, answers = []) {
	const events = []
	let finalResult = null
	let nextInput
	while (true) {
		const { value, done } = await gen.next(nextInput)
		nextInput = undefined
		if (value !== undefined) {
			events.push(value)
			if (value?.type === 'result') finalResult = value
			if (value?.type === 'ask') {
				nextInput = answers.length > 0 ? answers.shift() : { cancelled: true }
			}
		}
		if (done) {
			if (value !== undefined && value?.type === 'result') finalResult = value
			break
		}
	}
	return { events, finalResult }
}

describe('Release v3.6.2 Contract', () => {
	it('renders non-interactive Table and prints all strategy fields in StrategyListModel.run()', async () => {
		const db = new DB({
			predefined: [
				['.agent/strategy', {
					cascadeQueue: ['qwen-test@hetzner'],
					budgetLimitUsd: 3.5,
					timeoutMs: 45000,
					failoverLimit: 2,
					retryCount: 1,
					fallbackCodes: ['429', '503'],
					concurrencyLimit: 2,
					cachingMode: 'memory',
					maxHallucinationRate: 0.12,
					hallucinationMaxRetries: 2,
					hallucinationAction: 'retry_then_fallback',
					skipValidate: true,
				}],
			],
		})
		await db.connect()

		const listModel = new StrategyListModel({}, { db, t: (k) => k })
		const { events } = await runWithAnswers(listModel.run())

		const table = events.find((e) => e?.type === 'render' && e?.component === 'Table')
		assert.ok(table, 'expected Table render intent')
		assert.equal(table.props.interactive, false, 'Table must be non-interactive (read-only)')

		const shownText = events
			.filter((e) => e?.type === 'show')
			.map((e) => String(e.message ?? e.value ?? ''))
			.join('\n')

		for (const expected of [
			'budgetLimitUsd: $3.5',
			'timeoutMs: 45000ms',
			'failoverLimit: 2',
			'retryCount: 1',
			'fallbackCodes: 429, 503',
			'concurrencyLimit: 2',
			'cachingMode: memory',
			'maxHallucinationRate: 0.12',
			'hallucinationMaxRetries: 2',
			'hallucinationAction: retry_then_fallback',
			'skipValidate: true',
		]) {
			assert.ok(shownText.includes(expected), `expected StrategyListModel output to include "${expected}"`)
		}
	})

	it('preserves focus (initial) in StrategyEditModel.run() after toggling a field and moving an item', async () => {
		const db = new DB({
			predefined: [
				['.agent/strategy', {
					cascadeQueue: ['alpha@hetzner', 'beta@cerebras'],
					skipValidate: false,
				}],
			],
		})
		await db.connect()

		const editModel = new StrategyEditModel({}, { db, t: (k) => k })
		const { events } = await runWithAnswers(editModel.run(), [
			{ value: 'toggleSkip' },
			{ value: 'item:0' },
			{ value: 'down' },
			{ value: 'cancel' },
		])

		const menuAsks = events.filter(
			(e) => e?.type === 'ask' && e?.field === 'select' && Array.isArray(e?.schema?.options)
				&& e.schema.options.some((o) => o.value === 'toggleSkip'),
		)
		assert.equal(menuAsks.length, 3, 'expected 3 menu prompts (initial, after toggleSkip, after move down)')
		assert.equal(menuAsks[1].schema.initial, 3, 'focus must stay on toggleSkip (index 3) after toggling')
		assert.equal(menuAsks[2].schema.initial, 1, 'focus must follow moved item to item:1 (index 1)')
	})

	it('aligns model columns and prints header above list in StrategyEditModel.run()', async () => {
		const db = new DB({
			predefined: [
				['.agent/strategy', {
					cascadeQueue: ['short@a', 'very-long-model-name@openrouter'],
				}],
			],
		})
		await db.connect()

		const editModel = new StrategyEditModel({}, { db, t: (k) => k })
		const { events } = await runWithAnswers(editModel.run(), [{ value: 'cancel' }])

		const menuAsk = events.find(
			(e) => e?.type === 'ask' && e?.field === 'select' && Array.isArray(e?.schema?.options)
				&& e.schema.options.some((o) => o.value === 'item:0'),
		)
		assert.ok(menuAsk, 'expected main edit select prompt')

		const modelItems = menuAsk.schema.options.filter((o) => String(o.value).startsWith('item:'))
		assert.equal(modelItems.length, 2)

		const sepPos0 = modelItems[0].title.indexOf('│')
		const sepPos1 = modelItems[1].title.indexOf('│')
		assert.ok(sepPos0 > 0 && sepPos0 === sepPos1, `expected aligned column separator │ (${sepPos0} vs ${sepPos1})`)

		const headerMsg = events.find(
			(e) => e?.type === 'show' && String(e.message ?? '').includes('MODEL') && String(e.message ?? '').includes('│'),
		)
		assert.ok(headerMsg, 'expected column header line above the model list')
	})

	it('supports Save as... to .agent/strategy.<name>.nan0 and switching among multiple strategies', async () => {
		const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'llimo-v362-named-'))
		try {
			await fs.mkdir(path.join(tmpRoot, '.agent'), { recursive: true })
			const db = new DBFS({ cwd: tmpRoot, root: '' })
			await db.connect()
			await db.saveDocument('.agent/strategy', {
				cascadeQueue: ['default-model@hetzner'],
				budgetLimitUsd: 2,
			})

			// 1. Save as 'fast'
			const edit1 = new StrategyEditModel({}, { db, t: (k) => k })
			const res1 = await runWithAnswers(edit1.run(), [
				{ value: 'saveAs' },
				{ value: 'fast' },
			])
			assert.equal(res1.finalResult?.data?.status, 'ok')

			const fastRaw = await fs.readFile(path.join(tmpRoot, '.agent', 'strategy.fast.nan0'), 'utf8')
			assert.ok(fastRaw.includes('default-model@hetzner'), 'expected .agent/strategy.fast.nan0 to be created')

			// 2. When multiple strategies exist, StrategyEditModel offers selecting active strategy
			const edit2 = new StrategyEditModel({}, { db, t: (k) => k })
			const res2 = await runWithAnswers(edit2.run(), [
				{ value: '.agent/strategy.fast' },
				{ value: 'toggleSkip' },
				{ value: 'save' },
			])
			assert.equal(res2.finalResult?.data?.status, 'ok')

			const switchAsk = res2.events.find(
				(e) => e?.type === 'ask' && e?.field === 'strategy' && Array.isArray(e?.schema?.options),
			)
			assert.ok(switchAsk, 'expected strategy selection prompt when multiple strategy files exist')
			assert.ok(
				switchAsk.schema.options.some((o) => o.value === '.agent/strategy.fast'),
				'expected named strategy in selection options',
			)

			const updatedFast = await db.fetch('.agent/strategy.fast.nan0')
			assert.equal(updatedFast.skipValidate, true, 'expected changes saved to selected named strategy')
		} finally {
			await fs.rm(tmpRoot, { recursive: true, force: true })
		}
	})
})
