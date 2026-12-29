import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import DB from '@nan0web/db'
import DBFS from '@nan0web/db-fs'
import { AI } from '@nan0web/cnai'
import {
	ensureModelsLoaded,
	DEFAULT_MODELS_CACHE_TTL_MS,
} from '../../../../src/utils/ModelsCache.js'
import {
	formatCompactContext,
	summarizeStrategyMetrics,
} from '../../../../src/utils/ModelMetrics.js'
import {
	StrategyEditModel,
	StrategyApp,
} from '../../../../src/domain/strategy/AiStrategyModel.js'
import { LlimoApp } from '../../../../src/domain/app/LlimoApp.js'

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

/**
 * Creates a mock AI backed by real AI.setModels / getModelsMap behavior.
 * @param {Array<[string, Record<string, any>]>} entries
 */
function createMockAi(entries = []) {
	const ai = new AI()
	let refreshCalls = 0
	ai.refreshModels = async () => {
		refreshCalls++
		ai.setModels(entries)
	}
	return {
		ai,
		get refreshCalls() {
			return refreshCalls
		},
	}
}

describe('Release v3.6.3 Contract — Models Cache TTL, --refresh-models & Strategy Summary Metrics', () => {
	it('caches models to db and restores them on subsequent runs within TTL without network refresh', async () => {
		const db = new DB()
		await db.connect()

		const sampleEntries = [
			['qwen-35b@hetzner', { id: 'qwen-35b', provider: 'hetzner', context_length: 262144, pricing: { prompt: 0.1, completion: 0.2, speed: 95 } }],
			['gpt-oss@openrouter', { id: 'gpt-oss', provider: 'openrouter', context_length: 1000000, pricing: { prompt: 1, completion: 2, speed: 40 } }],
		]

		// First run: cold cache -> calls refreshModels() once and persists to db
		const first = createMockAi(sampleEntries)
		const res1 = await ensureModelsLoaded(first.ai, db, { now: 1_000_000 })
		assert.equal(first.refreshCalls, 1)
		assert.equal(res1.refreshed, true)
		assert.equal(res1.source, 'remote')
		assert.equal(first.ai.getModelsMap().size, 2)

		// Second run: fresh AI instance, warm cache within TTL -> 0 network calls
		const second = createMockAi(sampleEntries)
		const res2 = await ensureModelsLoaded(second.ai, db, { now: 1_000_000 + 60_000 })
		assert.equal(second.refreshCalls, 0)
		assert.equal(res2.refreshed, false)
		assert.equal(res2.source, 'cache')
		assert.equal(second.ai.getModelsMap().size, 2)
		assert.equal(second.ai.getModelsMap().get('qwen-35b@hetzner')?.context_length, 262144)
	})

	it('refreshes models when TTL is expired or forceRefresh (--refresh-models) is set', async () => {
		const db = new DB()
		await db.connect()

		const sampleEntries = [
			['qwen-35b@hetzner', { id: 'qwen-35b', provider: 'hetzner', context_length: 262144, pricing: { speed: 95 } }],
		]

		const first = createMockAi(sampleEntries)
		await ensureModelsLoaded(first.ai, db, { now: 1_000_000 })
		assert.equal(first.refreshCalls, 1)

		// Force refresh within TTL
		const forced = createMockAi(sampleEntries)
		const resForced = await ensureModelsLoaded(forced.ai, db, {
			now: 1_000_000 + 10_000,
			forceRefresh: true,
		})
		assert.equal(forced.refreshCalls, 1)
		assert.equal(resForced.refreshed, true)
		assert.equal(resForced.source, 'remote')

		// Expired TTL
		const expired = createMockAi(sampleEntries)
		const resExpired = await ensureModelsLoaded(expired.ai, db, {
			now: 1_000_000 + 10_000 + DEFAULT_MODELS_CACHE_TTL_MS + 1,
		})
		assert.equal(expired.refreshCalls, 1)
		assert.equal(resExpired.refreshed, true)
		assert.equal(resExpired.source, 'remote')
	})

	it('supports --refresh-models flag in StrategyEditModel and LlimoApp routing', async () => {
		const db = new DB({
			predefined: [
				['.agent/strategy', { cascadeQueue: ['qwen-35b@hetzner'] }],
			],
		})
		await db.connect()

		const sampleEntries = [
			['qwen-35b@hetzner', { id: 'qwen-35b', provider: 'hetzner', context_length: 262144, pricing: { speed: 95 } }],
		]

		// Populate cache first
		const warmup = createMockAi(sampleEntries)
		await ensureModelsLoaded(warmup.ai, db)

		// StrategyEditModel without --refresh-models must NOT call refreshModels
		const cachedMock = createMockAi(sampleEntries)
		const editCached = new StrategyEditModel({}, { db, ai: cachedMock.ai, t: (k) => k })
		await runWithAnswers(editCached.run(), [{ value: 'cancel' }])
		assert.equal(cachedMock.refreshCalls, 0)

		// StrategyEditModel with --refresh-models MUST call refreshModels
		const forcedMock = createMockAi(sampleEntries)
		const editForced = new StrategyEditModel({ refreshModels: true }, { db, ai: forcedMock.ai, t: (k) => k })
		await runWithAnswers(editForced.run(), [{ value: 'cancel' }])
		assert.equal(forcedMock.refreshCalls, 1)

		// StrategyApp forwards refreshModels to StrategyEditModel
		const app = new LlimoApp({
			command: 'strategy',
			_positionals: ['edit'],
			refreshModels: true,
		}, { db, ai: forcedMock.ai, t: (k) => k })
		assert.ok(app.command instanceof StrategyApp)
		assert.equal(app.command.command.refreshModels, true)
	})

	it('formats compact context multipliers (KT/MT) and shows strategy summary metrics in selector', async () => {
		assert.equal(formatCompactContext(262144), '256 KT')
		assert.equal(formatCompactContext(1000000), '1 MT')
		assert.equal(formatCompactContext(128000), '128 KT')
		assert.equal(formatCompactContext(0), '-')

		const sampleEntries = [
			['qwen-35b@hetzner', { id: 'qwen-35b', provider: 'hetzner', context_length: 262144, pricing: { speed: 95 } }],
			['gpt-5@openrouter', { id: 'gpt-5', provider: 'openrouter', context_length: 1000000, pricing: { speed: 42 } }],
		]
		const { ai } = createMockAi(sampleEntries)
		ai.setModels(sampleEntries)

		const summary = summarizeStrategyMetrics(['qwen-35b@hetzner', 'gpt-5@openrouter'], ai)
		assert.equal(summary.minContext, 262144)
		assert.equal(summary.minSpeed, 42)
		assert.ok(summary.minPrivacy >= 0)
		assert.ok(summary.label.includes('256 KT'))
		assert.ok(summary.label.includes('42 T/s'))
		assert.ok(summary.label.includes(`PRIV ${summary.minPrivacy}`))

		const db = new DB({
			predefined: [
				['.agent/strategy', { cascadeQueue: ['gpt-5@openrouter'] }],
				['.agent/strategy.private', { cascadeQueue: ['qwen-35b@hetzner'] }],
			],
		})
		await db.connect()

		const editModel = new StrategyEditModel({}, { db, ai, t: (k) => k })
		const { events } = await runWithAnswers(editModel.run(), [
			{ value: '.agent/strategy.private' },
			{ value: 'cancel' },
		])

		const selectStrategyAsk = events.find((e) => e?.type === 'ask' && e?.field === 'strategy' && Array.isArray(e?.schema?.options))
		assert.ok(selectStrategyAsk, 'expected strategy selector ask intent')
		const optionTitles = selectStrategyAsk.schema.options.map((o) => o.title)
		assert.ok(optionTitles.some((title) => title.includes('256 KT') && title.includes('95 T/s')), 'expected private strategy option to display min context and min speed')
		assert.ok(optionTitles.some((title) => title.includes('1 MT') && title.includes('42 T/s')), 'expected default strategy option to display min context and min speed')
	})

	it('preserves provider, context_length, and pricing (prompt, completion, speed) across real DBFS persistence', async () => {
		const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'llimo-v363-cache-'))
		try {
			const db = new DB()
			db.mount('~', new DBFS({ cwd: tmpRoot, root: '.llimo' }))
			await db.connect()

			const sampleEntries = [
				['Qwen/Qwen4-35B-A3B@hetzner', { id: 'Qwen/Qwen4-35B-A3B', provider: 'hetzner', context_length: 1048576, pricing: { prompt: 0.06, completion: 0.33, speed: 92 } }],
				['zai-org/GLM-5.3@hetzner', { id: 'zai-org/GLM-5.3', provider: 'hetzner', context_length: 1048576, pricing: { prompt: 0.63, completion: 2.52, speed: 54 } }],
			]

			const first = createMockAi(sampleEntries)
			await ensureModelsLoaded(first.ai, db, { now: 1_000_000 })

			const second = createMockAi(sampleEntries)
			const res = await ensureModelsLoaded(second.ai, db, { now: 1_000_000 + 5_000 })
			assert.equal(res.source, 'cache')
			assert.equal(second.refreshCalls, 0)

			const qwen = second.ai.getModelsMap().get('Qwen/Qwen4-35B-A3B@hetzner')
			assert.ok(qwen, `expected qwen in map, keys: ${JSON.stringify(Array.from(second.ai.getModelsMap().keys()))}`)
			assert.equal(qwen?.provider, 'hetzner')
			assert.equal(qwen?.context_length, 1048576)
			assert.equal(qwen?.pricing?.prompt, 0.06)
			assert.equal(qwen?.pricing?.completion, 0.33)
			assert.equal(qwen?.pricing?.speed, 92)
		} finally {
			await fs.rm(tmpRoot, { recursive: true, force: true })
		}
	})
})
