import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { modelFromArgv } from '@nan0web/ui-cli'
import { AiAppModel } from '../../../../src/domain/apps/AiAppModel.js'
import { ModelsModel } from '../../../../src/domain/core/ModelsModel.js'
import { ModelInfo } from '../../../../src/domain/core/ModelInfo.js'

/**
 * Створює мок ModelProvider з тестовим набором моделей.
 * @param {ModelInfo[]} models
 */
function createMockProvider(models) {
	const map = new Map()
	for (const m of models) {
		map.set(`${m.id}@${m.provider}`, m)
	}
	/** @type {Array<Record<string, any>>} */
	const calls = []
	return {
		calls,
		async getAll(options = {}) {
			calls.push(options)
			return map
		},
	}
}

const SAMPLE_MODELS = [
	new ModelInfo({
		id: 'Qwen/Qwen3.6-35B-A3B-FP8',
		provider: 'hetzner',
		context_length: 32768,
		maximum_output: 8192,
		pricing: { prompt: 0, completion: 0 },
		supports_tools: true,
	}),
	new ModelInfo({
		id: 'meta-llama/Llama-3.3-70B-Instruct',
		provider: 'hetzner',
		context_length: 128000,
		maximum_output: 8192,
		pricing: { prompt: 0, completion: 0 },
		supports_tools: true,
	}),
	new ModelInfo({
		id: 'openai/gpt-4o',
		provider: 'openrouter',
		context_length: 128000,
		maximum_output: 16384,
		pricing: { prompt: 2.5, completion: 10 },
		supports_tools: true,
	}),
	new ModelInfo({
		id: 'openai/gpt-4o-mini',
		provider: 'openrouter',
		context_length: 128000,
		maximum_output: 16384,
		pricing: { prompt: 0.15, completion: 0.6 },
		supports_tools: true,
	}),
	new ModelInfo({
		id: 'gpt-oss-120b',
		provider: 'cerebras',
		context_length: 30000,
		maximum_output: 65000,
		pricing: { prompt: 0.35, completion: 0.75 },
		supports_tools: true,
	}),
]

async function collect(gen) {
	const events = []
	for await (const ev of gen) {
		events.push(ev)
	}
	return events
}

describe('v3.9.0: cnai models command & dynamic appName', () => {
	it('AiAppModel uses dynamic appName in unknown command error', async () => {
		const app = new AiAppModel({ command: /** @type {any} */ ('nonexistent') }, { appName: 'cnai' })
		const events = await collect(app.run())
		const err = events.find((e) => e.type === 'show' && e.level === 'error')
		assert.ok(err, 'Should emit error event for unknown command')
		assert.match(err.message, /cnai --help/)
		assert.doesNotMatch(err.message, /nan0ai --help/)
	})

	it('AiAppModel registers ModelsModel under alias "models"', () => {
		assert.equal(ModelsModel.alias, 'models')
		assert.ok(
			AiAppModel.command.options.includes(ModelsModel),
			'AiAppModel.command.options must include ModelsModel'
		)
	})

	it('modelFromArgv parses models command with --filter, --format, --no-header, --no-cache', () => {
		const app = modelFromArgv(
			AiAppModel,
			['models', '--filter', 'hetzner/*', '--format', 'compact', '--no-header', '--no-cache'],
			{ appName: 'cnai' }
		)
		assert.ok(app.command instanceof ModelsModel)
		assert.equal(app.command.filter, 'hetzner/*')
		assert.equal(app.command.format, 'compact')
		assert.equal(app.command.noHeader, true)
		assert.equal(app.command.noCache, true)
	})

	it('filters models by glob patterns (hetzner/* and openai/gpt-*)', async () => {
		const provider = createMockProvider(SAMPLE_MODELS)
		const m1 = new ModelsModel({ filter: 'hetzner/*', format: 'json' }, { modelProvider: provider })
		const ev1 = await collect(m1.run())
		const res1 = ev1.find((e) => e.type === 'result')
		assert.ok(res1)
		assert.equal(res1.data.length, 2)
		assert.ok(res1.data.every((r) => r.provider === 'hetzner'))

		const m2 = new ModelsModel(
			{ filter: 'openai/gpt-*', format: 'json' },
			{ modelProvider: provider }
		)
		const ev2 = await collect(m2.run())
		const res2 = ev2.find((e) => e.type === 'result')
		assert.ok(res2)
		assert.equal(res2.data.length, 2)
		assert.ok(res2.data.every((r) => r.id.startsWith('openai/gpt-')))
	})

	it('filters models by operators (provider=, id~, price<, context>)', async () => {
		const provider = createMockProvider(SAMPLE_MODELS)
		const model = new ModelsModel(
			{ filter: 'provider=openrouter,id~mini,price<1,context>100000', format: 'json' },
			{ modelProvider: provider }
		)
		const events = await collect(model.run())
		const res = events.find((e) => e.type === 'result')
		assert.ok(res)
		assert.equal(res.data.length, 1)
		assert.equal(res.data[0].id, 'openai/gpt-4o-mini')
	})

	it('supports compact, tsv, and table formats with --no-header and --no-cache', async () => {
		const provider = createMockProvider(SAMPLE_MODELS)
		const compactWithHeader = new ModelsModel(
			{ filter: 'hetzner/*', format: 'compact', noCache: true },
			{ modelProvider: provider }
		)
		const evHeader = await collect(compactWithHeader.run())
		const outHeader = evHeader.find((e) => e.type === 'show')
		assert.ok(outHeader)
		assert.equal(provider.calls[0].noCache, true)
		const linesWithHeader = outHeader.message.trim().split('\n')
		assert.equal(linesWithHeader.length, 3, 'Header + 2 hetzner rows')

		const compactNoHeader = new ModelsModel(
			{ filter: 'hetzner/*', format: 'compact', noHeader: true },
			{ modelProvider: provider }
		)
		const evNoHeader = await collect(compactNoHeader.run())
		const outNoHeader = evNoHeader.find((e) => e.type === 'show')
		assert.ok(outNoHeader)
		const linesNoHeader = outNoHeader.message.trim().split('\n')
		assert.equal(linesNoHeader.length, 2, 'Only 2 hetzner rows without header')
		assert.match(linesNoHeader[0], /hetzner\/meta-llama\/Llama-3\.3-70B-Instruct/)
		assert.match(linesNoHeader[1], /hetzner\/Qwen\/Qwen3\.6-35B-A3B-FP8/)

		const tsvModel = new ModelsModel(
			{ filter: 'provider=cerebras', format: 'tsv', noHeader: true },
			{ modelProvider: provider }
		)
		const evTsv = await collect(tsvModel.run())
		const outTsv = evTsv.find((e) => e.type === 'show')
		assert.ok(outTsv)
		const cols = outTsv.message.trim().split('\t')
		assert.equal(cols[0], 'cerebras')
		assert.equal(cols[1], 'gpt-oss-120b')
		assert.equal(cols[2], '30000')
		assert.equal(cols[3], '0.35')
		assert.equal(cols[4], '0.75')
	})

	it('emits clean stdout without noise for pipe usage', async () => {
		const provider = createMockProvider(SAMPLE_MODELS)
		const model = new ModelsModel(
			{ filter: 'hetzner/*', format: 'compact', noHeader: true },
			{ modelProvider: provider }
		)
		const events = await collect(model.run())
		assert.equal(events.length, 1, 'Should emit a single clean output event')
		assert.equal(events[0].type, 'show')
		assert.equal(events[0].raw, true)
	})
})
