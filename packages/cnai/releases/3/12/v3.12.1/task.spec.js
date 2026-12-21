import { describe, it, mock } from 'node:test'
import assert from 'node:assert/strict'
import { modelFromArgv } from '@nan0web/ui-cli'
import { AiAppModel } from '../../../../src/domain/apps/AiAppModel.js'
import { ModelProvider, CacheConfig } from '../../../../src/domain/core/ModelProvider.js'
import { ModelsModel } from '../../../../src/domain/core/ModelsModel.js'
import { ModelInfo } from '../../../../src/domain/core/ModelInfo.js'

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
		id: 'gemini-2.5-pro',
		provider: 'google',
		context_length: 1048576,
		maximum_output: 65536,
		pricing: { prompt: 1.25, completion: 10 },
		supports_tools: true,
	}),
	new ModelInfo({
		id: 'gpt-oss-120b',
		provider: 'cerebras',
		context_length: 131072,
		maximum_output: 65000,
		pricing: { prompt: 0.2, completion: 2 },
		supports_tools: true,
	}),
]

async function collect(gen) {
	const events = []
	for await (const ev of gen) events.push(ev)
	return events
}

function createMockProvider(models, traces = []) {
	const map = new Map()
	for (const m of models) {
		map.set(`${m.id}@${m.provider}`, m)
	}
	return {
		async getAll(options = {}) {
			if (typeof options.onTrace === 'function') {
				for (const tr of traces) options.onTrace(tr)
			}
			return map
		},
	}
}

describe('Release v3.12.1 Contracts', () => {
	it('ModelProvider defaults cache path to @nan0 home mount instead of project chat/cache', () => {
		const provider = new ModelProvider()
		assert.equal(provider.cachePath, '@nan0/cache/models/{provider}.jsonl')
		assert.ok(!provider.cachePath.startsWith('chat/cache/'))
	})

	it('ModelProvider supports overriding cacheFile and CacheConfig for in-memory tests', () => {
		const custom = new ModelProvider({ cacheFile: 'mem/models/{provider}.jsonl' })
		assert.equal(custom.cachePath, 'mem/models/{provider}.jsonl')

		const withCfg = new ModelProvider({
			cache: new CacheConfig({ file: 'custom/{provider}.jsonl', ttl: 5000 }),
		})
		assert.equal(withCfg.cachePath, 'custom/{provider}.jsonl')
		assert.equal(withCfg.cacheConfig.ttl, 5000)
	})

	it('ModelProvider emits source/cache trace via onTrace in getAll()', async () => {
		const now = Date.now()
		const savedKey = process.env.OPENROUTER_API_KEY
		delete process.env.OPENROUTER_API_KEY
		const originalFetch = globalThis.fetch
		// @ts-ignore
		globalThis.fetch = mock.fn(async () => ({ ok: false, status: 503, statusText: 'Offline' }))

		const mockFs = {
			access: mock.fn(async (file) => file.includes('cerebras')),
			load: mock.fn(async () => [{ id: 'gpt-oss-120b', provider: 'cerebras' }]),
			info: mock.fn(async () => ({ mtimeMs: now })),
			save: mock.fn(async () => {}),
		}
		const provider = new ModelProvider({ fs: mockFs })
		/** @type {any[]} */
		const traces = []
		try {
			await provider.getAll({ onTrace: (tr) => traces.push(tr) })
		} finally {
			// @ts-ignore
			globalThis.fetch = originalFetch
			if (savedKey !== undefined) process.env.OPENROUTER_API_KEY = savedKey
		}

		assert.equal(traces.length, ModelProvider.AvailableProviders.length)
		const cerebras = traces.find((t) => t.provider === 'cerebras')
		assert.ok(cerebras)
		assert.equal(cerebras.source, 'cache')
		assert.equal(cerebras.ttlStatus, 'fresh')
		assert.equal(cerebras.cacheFile, '@nan0/cache/models/cerebras.jsonl')
		assert.equal(cerebras.updatedAt, now)

		const openrouter = traces.find((t) => t.provider === 'openrouter')
		assert.ok(openrouter)
		assert.equal(openrouter.source, 'skipped')
		assert.equal(openrouter.ttlStatus, 'missing')
		assert.equal(openrouter.reason, 'API key not set')
	})

	it('ModelProvider fetches Hetzner models from /v1/models with max_model_len and resolves cache location', async () => {
		const savedKey = process.env.HETZNER_API_TOKEN
		process.env.HETZNER_API_TOKEN = 'test-hetzner-token'
		const originalFetch = globalThis.fetch
		/** @type {string[]} */
		const requestedUrls = []
		// @ts-ignore
		globalThis.fetch = mock.fn(async (url) => {
			requestedUrls.push(String(url))
			if (String(url).includes('inference.hetzner.com')) {
				return {
					ok: true,
					json: async () => ({
						object: 'list',
						data: [{ id: 'Qwen/Qwen4-35B-A3B', max_model_len: 1048576 }],
					}),
				}
			}
			return { ok: false, status: 404, statusText: 'Not Found' }
		})

		const mockFs = {
			location: (file) => `/Users/test/.nan0web/${file.replace(/^@nan0\//, '')}`,
			access: async () => false,
			saveDocument: async () => {},
		}
		const provider = new ModelProvider({ fs: mockFs })
		/** @type {any[]} */
		const traces = []
		try {
			const map = await provider.getAll({ onTrace: (tr) => traces.push(tr) })
			assert.ok(requestedUrls.includes('https://inference.hetzner.com/v1/models'))
			const hetzner = traces.find((t) => t.provider === 'hetzner')
			assert.ok(hetzner)
			assert.equal(hetzner.source, 'api')
			assert.equal(hetzner.count, 1)
			assert.equal(hetzner.cacheFile, '/Users/test/.nan0web/cache/models/hetzner.jsonl')
			const model = map.get('Qwen/Qwen4-35B-A3B@hetzner')
			assert.ok(model)
			assert.equal(model.context_length, 1048576)
		} finally {
			// @ts-ignore
			globalThis.fetch = originalFetch
			if (savedKey === undefined) delete process.env.HETZNER_API_TOKEN
			else process.env.HETZNER_API_TOKEN = savedKey
		}
	})

	it('ModelProvider persists and loads cache using @nan0web/db saveDocument/loadDocument/stat', async () => {
		const { DB } = await import('@nan0web/db')
		const db = new DB()
		await db.connect()

		const originalFetch = globalThis.fetch
		const savedKey = process.env.CEREBRAS_API_KEY
		process.env.CEREBRAS_API_KEY = 'test-key'
		// @ts-ignore
		globalThis.fetch = mock.fn(async () => ({
			ok: true,
			json: async () => ({ data: [] }),
		}))

		const provider = new ModelProvider({ fs: db, cacheFile: 'mem/cache/{provider}.jsonl' })
		/** @type {any[]} */
		const tracesFirst = []
		try {
			const first = await provider.getAll({ onTrace: (tr) => tracesFirst.push(tr) })
			const c1 = tracesFirst.find((t) => t.provider === 'cerebras')
			assert.ok(c1)
			assert.equal(c1.source, 'api')
			assert.equal(c1.ttlStatus, 'fresh')
			assert.ok(first.size >= 2, 'Must keep fetched models even after writing cache')

			/** @type {any[]} */
			const tracesSecond = []
			const second = await provider.getAll({ onTrace: (tr) => tracesSecond.push(tr) })
			const c2 = tracesSecond.find((t) => t.provider === 'cerebras')
			assert.ok(c2)
			assert.equal(c2.source, 'cache')
			assert.equal(c2.ttlStatus, 'fresh')
			assert.ok(second.size >= 2)
		} finally {
			// @ts-ignore
			globalThis.fetch = originalFetch
			if (savedKey === undefined) delete process.env.CEREBRAS_API_KEY
			else process.env.CEREBRAS_API_KEY = savedKey
		}
	})

	it('ModelProvider keeps API models and records trace.error when writeCache fails', async () => {
		const savedKey = process.env.CEREBRAS_API_KEY
		process.env.CEREBRAS_API_KEY = 'test-key'
		const mockFs = {
			access: mock.fn(async () => false),
			saveDocument: mock.fn(async () => {
				throw new Error('disk full')
			}),
		}
		const provider = new ModelProvider({ fs: mockFs })
		/** @type {any[]} */
		const traces = []
		try {
			const map = await provider.getAll({ onTrace: (tr) => traces.push(tr) })
			const cerebras = traces.find((t) => t.provider === 'cerebras')
			assert.ok(cerebras)
			assert.equal(cerebras.source, 'api')
			assert.match(cerebras.error || '', /disk full/)
			assert.ok(map.size >= 2)
		} finally {
			if (savedKey === undefined) delete process.env.CEREBRAS_API_KEY
			else process.env.CEREBRAS_API_KEY = savedKey
		}
	})

	it('ModelsModel renders standard Table component with right-aligned numeric columns', async () => {
		const provider = createMockProvider(SAMPLE_MODELS)
		const model = new ModelsModel({ format: 'table' }, { modelProvider: provider })
		const events = await collect(model.run())

		const tableEvent = events.find((e) => e.type === 'render' && e.component === 'Table')
		assert.ok(tableEvent, 'Must yield render("Table", ...) for table format')
		assert.equal(tableEvent.props.interactive, false)
		assert.deepEqual(tableEvent.props.columns, [
			'PROVIDER',
			'MODEL',
			'CONTEXT',
			'IN $1/M',
			'OUT $1/M',
			'CACHE $1/M',
			'SPEED T/s',
			'SCORE',
		])
		assert.deepEqual(tableEvent.props.aligns, [
			'left',
			'left',
			'right',
			'right',
			'right',
			'right',
			'right',
			'right',
		])

		const rows = tableEvent.props.data
		assert.equal(rows.length, 3)

		const cerebras = rows.find((r) => r.PROVIDER === 'cerebras')
		assert.equal(cerebras.CONTEXT, '131,072')
		assert.equal(cerebras['IN $1/M'], '$0.20')
		assert.equal(cerebras['OUT $1/M'], '$2.00')

		const google = rows.find((r) => r.PROVIDER === 'google')
		assert.equal(google.CONTEXT, '1,048,576')
		assert.equal(google['IN $1/M'], '$1.25')
		assert.equal(google['OUT $1/M'], '$10.00')

		const hetzner = rows.find((r) => r.PROVIDER === 'hetzner')
		assert.equal(hetzner.CONTEXT, '32,768')
		assert.equal(hetzner['IN $1/M'], 'free')
		assert.equal(hetzner['OUT $1/M'], 'free')
	})

	it('ModelsModel keeps raw machine-readable values for compact and tsv formats', async () => {
		const provider = createMockProvider(SAMPLE_MODELS)
		const compact = new ModelsModel(
			{ filter: 'google/*', format: 'compact', noHeader: true },
			{ modelProvider: provider }
		)
		const ev = await collect(compact.run())
		assert.equal(ev.length, 1)
		assert.equal(ev[0].type, 'show')
		assert.equal(ev[0].message, 'google/gemini-2.5-pro\t1048576\t1.25\t10')

		const tsv = new ModelsModel(
			{ filter: 'cerebras/*', format: 'tsv', noHeader: true },
			{ modelProvider: provider }
		)
		const evTsv = await collect(tsv.run())
		assert.equal(evTsv.length, 1)
		assert.equal(evTsv[0].message, 'cerebras\tgpt-oss-120b\t131072\t0.2\t2')
	})

	it('ModelsModel parses --verbose and outputs provider source, cache path, TTL and --no-cache hint', async () => {
		const app = modelFromArgv(AiAppModel, ['models', '--verbose'], { appName: 'cnai' })
		assert.ok(app.command instanceof ModelsModel)
		assert.equal(app.command.verbose, true)

		const traces = [
			{
				provider: 'cerebras',
				source: 'cache',
				cacheFile: '/Users/test/.nan0web/cache/models/cerebras.jsonl',
				updatedAt: 1700000000000,
				ttlStatus: 'fresh',
				count: 2,
			},
			{
				provider: 'google',
				source: 'skipped',
				cacheFile: '/Users/test/.nan0web/cache/models/google.jsonl',
				updatedAt: null,
				ttlStatus: 'missing',
				count: 0,
				reason: 'API key not set',
			},
			{
				provider: 'openrouter',
				source: 'fallback',
				cacheFile: '/Users/test/.nan0web/cache/models/openrouter.jsonl',
				updatedAt: null,
				ttlStatus: 'missing',
				count: 5,
			},
		]
		const provider = createMockProvider(SAMPLE_MODELS, traces)
		const model = new ModelsModel({ verbose: true, format: 'table' }, { modelProvider: provider })
		const events = await collect(model.run())

		const traceEvent = events.find(
			(e) => e.type === 'show' && e.message.includes('/Users/test/.nan0web/cache/models/cerebras.jsonl')
		)
		assert.ok(traceEvent, 'Must emit show event with verbose cache traces')
		assert.match(traceEvent.message, /cache/)
		assert.match(traceEvent.message, /fresh/)
		assert.match(traceEvent.message, /API key not set/)
		assert.match(traceEvent.message, /fallback/)
		assert.match(traceEvent.message, /missing/)
		assert.match(traceEvent.message, /--no-cache/)
	})

	it('ModelsModel shows "-" for unknown prices (-1), excludes them from price=0, and shows cnai help examples', async () => {
		const unknownPriceModel = new ModelInfo({
			id: 'Qwen/Qwen4-35B-A3B',
			provider: 'hetzner',
			context_length: 1048576,
			pricing: { prompt: -1, completion: -1 },
		})
		const provider = createMockProvider([unknownPriceModel, ...SAMPLE_MODELS])
		const model = new ModelsModel({ format: 'table' }, { modelProvider: provider })
		const events = await collect(model.run())
		const tableEvent = events.find((e) => e.type === 'render' && e.component === 'Table')
		const qwenRow = tableEvent.props.data.find((r) => r.MODEL === 'Qwen/Qwen4-35B-A3B')
		assert.equal(qwenRow['IN $1/M'], '-')
		assert.equal(qwenRow['OUT $1/M'], '-')

		const freeOnly = new ModelsModel({ filter: 'price=0', format: 'json' }, { modelProvider: provider })
		const freeEvents = await collect(freeOnly.run())
		const jsonRes = freeEvents.find((e) => e.type === 'result')
		assert.ok(jsonRes.data.every((r) => r.id !== 'Qwen/Qwen4-35B-A3B'))

		const app = modelFromArgv(AiAppModel, ['models', '--help'], { appName: 'cnai' })
		const help = app.generateHelp()
		assert.match(help, /cnai models/)
		assert.doesNotMatch(help, /nan0ai models/)
		assert.match(help, /provider=hetzner/)
		assert.match(help, /context>=128k/)
	})

	it('ModelsModel JSON format includes input_cache_read, speed, scores, and Hetzner supports_tools', async () => {
		const { default: HetznerInfo } = await import('../../../../src/providers/hetzner.info.js')
		const flat = HetznerInfo.makeFlat([
			{ id: 'zai-org/GLM-5.3', context_length: 1048576 },
			{ id: 'BAAI/bge-m3', context_length: 8192 },
		])
		const provider = createMockProvider(flat)
		const cmd = new ModelsModel({ filter: 'provider=hetzner', format: 'json' }, { modelProvider: provider })
		const events = await collect(cmd.run())
		const res = events.find((e) => e.type === 'result')
		assert.ok(res)

		const glm = res.data.find((r) => r.id === 'zai-org/GLM-5.3')
		assert.ok(glm)
		assert.equal(glm.supports_tools, true)
		assert.equal(glm.pricing.input_cache_read, 0.158)
		assert.equal(glm.pricing.speed, 54)
		assert.equal(glm.scores.arenaElo, 1621)

		const bge = res.data.find((r) => r.id === 'BAAI/bge-m3')
		assert.ok(bge)
		assert.equal(bge.supports_tools, false)
		assert.equal(bge.scores.mteb, 63)

		const tbl = new ModelsModel({ filter: 'provider=hetzner', format: 'table' }, { modelProvider: provider })
		const tblEvents = await collect(tbl.run())
		const tableEv = tblEvents.find((e) => e.type === 'render' && e.component === 'Table')
		assert.deepEqual(tableEv.props.columns, [
			'PROVIDER',
			'MODEL',
			'CONTEXT',
			'IN $1/M',
			'OUT $1/M',
			'CACHE $1/M',
			'SPEED T/s',
			'SCORE',
		])
		const glmRow = tableEv.props.data.find((r) => r.MODEL === 'zai-org/GLM-5.3')
		assert.equal(glmRow['CACHE $1/M'], '$0.16')
		assert.equal(glmRow['SPEED T/s'], '54')
		assert.equal(glmRow.SCORE, '89')
		const bgeRow = tableEv.props.data.find((r) => r.MODEL === 'BAAI/bge-m3')
		assert.equal(bgeRow.SCORE, '-')
	})

	it('ModelsModel normalizes heterogeneous benchmarks into a comparable 0-100 SCORE', async () => {
		const { default: HetznerInfo } = await import('../../../../src/providers/hetzner.info.js')
		const flat = HetznerInfo.makeFlat([
			{ id: 'zai-org/GLM-5.3', context_length: 1048576 },
			{ id: 'zai-org/GLM-5.3-Flash', context_length: 1048576 },
			{ id: 'Qwen/Qwen4-35B-A3B', context_length: 1048576 },
			{ id: 'Aleph-Alpha/Kolibri-1', context_length: 262144 },
			{ id: 'BAAI/bge-m3', context_length: 8192 },
		])
		const provider = createMockProvider(flat)
		const tbl = new ModelsModel({ filter: 'provider=hetzner', format: 'table' }, { modelProvider: provider })
		const events = await collect(tbl.run())
		const tableEv = events.find((e) => e.type === 'render' && e.component === 'Table')
		const byId = Object.fromEntries(tableEv.props.data.map((r) => [r.MODEL, r.SCORE]))

		const glm = Number(byId['zai-org/GLM-5.3'])
		const flash = Number(byId['zai-org/GLM-5.3-Flash'])
		const qwen = Number(byId['Qwen/Qwen4-35B-A3B'])
		assert.ok(glm >= 0 && glm <= 100, `GLM-5.3 score out of range: ${glm}`)
		assert.ok(flash >= 0 && flash <= 100, `GLM-5.3-Flash score out of range: ${flash}`)
		assert.ok(qwen >= 0 && qwen <= 100, `Qwen4 score out of range: ${qwen}`)
		assert.ok(glm > flash, `Expected GLM-5.3 (${glm}) > GLM-5.3-Flash (${flash})`)
		assert.equal(byId['Aleph-Alpha/Kolibri-1'], '-')
		assert.equal(byId['BAAI/bge-m3'], '-')
	})

	it('ModelsModel supports --no-header alias and omits title and column headers in table format', async () => {
		assert.equal(ModelsModel.noHeader.alias, 'no-header')

		const viaKebab = modelFromArgv(AiAppModel, ['models', 'provider=cerebras', '--no-header'], {
			appName: 'cnai',
		})
		assert.equal(viaKebab.command.noHeader, true)

		const viaCamel = modelFromArgv(AiAppModel, ['models', 'provider=cerebras', '--noHeader'], {
			appName: 'cnai',
		})
		assert.equal(viaCamel.command.noHeader, true)

		const provider = createMockProvider(SAMPLE_MODELS)
		const model = new ModelsModel({ format: 'table', noHeader: true }, { modelProvider: provider })
		const events = await collect(model.run())
		const tableEv = events.find((e) => e.type === 'render' && e.component === 'Table')
		assert.ok(tableEv)
		assert.equal(tableEv.props.UI, '')
		assert.deepEqual(tableEv.props.columns, [])
		assert.deepEqual(tableEv.props.aligns, [
			'left',
			'left',
			'right',
			'right',
			'right',
			'right',
			'right',
			'right',
		])
		assert.equal(tableEv.props.data.length, 3)
	})

	it('ModelsModel supports | OR values and model= alias in filters while keeping comma as AND', async () => {
		const provider = createMockProvider(SAMPLE_MODELS)

		const multiProv = new ModelsModel(
			{ filter: 'provider=hetzner|cerebras', format: 'json' },
			{ modelProvider: provider }
		)
		const ev1 = await collect(multiProv.run())
		const res1 = ev1.find((e) => e.type === 'result')
		assert.deepEqual(
			res1.data.map((r) => `${r.provider}/${r.id}`),
			['cerebras/gpt-oss-120b', 'hetzner/Qwen/Qwen3.6-35B-A3B-FP8']
		)

		const byModel = new ModelsModel(
			{ filter: 'model=qwen/qwen*', format: 'json' },
			{ modelProvider: provider }
		)
		const evModel = await collect(byModel.run())
		const resModel = evModel.find((e) => e.type === 'result')
		assert.deepEqual(
			resModel.data.map((r) => `${r.provider}/${r.id}`),
			['hetzner/Qwen/Qwen3.6-35B-A3B-FP8']
		)

		const combined = new ModelsModel(
			{ filter: 'provider=hetzner|cerebras,context>=100k', format: 'json' },
			{ modelProvider: provider }
		)
		const ev2 = await collect(combined.run())
		const res2 = ev2.find((e) => e.type === 'result')
		assert.deepEqual(
			res2.data.map((r) => `${r.provider}/${r.id}`),
			['cerebras/gpt-oss-120b']
		)
	})

	it('ModelsModel supports --width default preset and custom padded widths', async () => {
		const provider = createMockProvider(SAMPLE_MODELS)

		const withDefaultFlag = modelFromArgv(
			AiAppModel,
			['models', 'provider=hetzner', '--width'],
			{ appName: 'cnai' }
		)
		assert.equal(withDefaultFlag.command.width, 'true')

		const widthBeforeNoHeader = modelFromArgv(
			AiAppModel,
			['models', 'provider=cerebras', '--width', '--no-header'],
			{ appName: 'cnai' }
		)
		assert.equal(widthBeforeNoHeader.command.width, 'true')
		assert.equal(widthBeforeNoHeader.command.noHeader, true)

		const defaultWidthModel = new ModelsModel(
			{ filter: 'provider=hetzner', format: 'table', width: true },
			{ modelProvider: provider }
		)
		const ev1 = await collect(defaultWidthModel.run())
		const tbl1 = ev1.find((e) => e.type === 'render' && e.component === 'Table')
		assert.deepEqual(tbl1.props.widths, [9, 32, 10, 8, 9, 11, 10, 6])

		const withCustomArgv = modelFromArgv(
			AiAppModel,
			['models', 'provider=hetzner', '--width', '10,30,30,5'],
			{ appName: 'cnai' }
		)
		assert.equal(withCustomArgv.command.width, '10,30,30,5')

		const customWidthModel = new ModelsModel(
			{ filter: 'provider=hetzner', format: 'table', width: '10,30,30,5' },
			{ modelProvider: provider }
		)
		const ev2 = await collect(customWidthModel.run())
		const tbl2 = ev2.find((e) => e.type === 'render' && e.component === 'Table')
		assert.deepEqual(tbl2.props.widths, [10, 30, 30, 5, 5, 5, 5, 5])
	})
})
