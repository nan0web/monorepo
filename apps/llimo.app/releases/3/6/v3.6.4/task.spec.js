import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { AI, ModelInfo } from '@nan0web/cnai'
import { resolveModelInfo, processInput } from '../../../../src/domain/app/chat/SessionStreamLoop.js'
import { serializeModelsMap, resolveModelsCacheKey } from '../../../../src/utils/ModelsCache.js'

describe('Release v3.6.4 Contract — Pipeline Provider, Clean Cache & Bytes Format', () => {
	it('resolveModelInfo restores provider from <modelId>@<provider> when cached ModelInfo has empty provider', () => {
		const ai = new AI()
		ai.setModels([
			['Qwen/Qwen4-35B-A3B@hetzner', new ModelInfo({ id: 'Qwen/Qwen4-35B-A3B', provider: '' })],
		])
		const resolved = resolveModelInfo(ai, 'Qwen/Qwen4-35B-A3B@hetzner')
		assert.equal(resolved.provider, 'hetzner')
	})

	it('AI.buildFallbackQueue skips models with empty provider', () => {
		const ai = new AI()
		ai.setModels([
			['broken-model@', new ModelInfo({ id: 'broken-model', provider: '', context_length: 100000 })],
			['qwen-35b@hetzner', new ModelInfo({ id: 'qwen-35b', provider: 'hetzner', context_length: 100000 })],
		])
		const queue = ai.buildFallbackQueue(1000)
		assert.equal(queue.length, 1)
		assert.equal(queue[0].provider, 'hetzner')
	})

	it('ModelsCache strips _ options and avoids root directory', () => {
		const info = new ModelInfo({ id: 'qwen', provider: 'hetzner' }, { t: (k) => k })
		const serialized = serializeModelsMap(new Map([['qwen@hetzner', info]]))
		assert.equal('_' in serialized[0], false)
		assert.equal(resolveModelsCacheKey({ mounts: new Map([['', {}]]) }), '.llimo/models-cache')
	})

	it('processInput surfaces real stream onError instead of generic No output generated', async () => {
		const db = {
			mounts: new Map(),
			async loadDocument(k) {
				if (k === '.agent/strategy' || k === '~/.agent/strategy') {
					return { cascadeQueue: ['Qwen/Qwen4-35B-A3B@hetzner'] }
				}
				return null
			},
			async saveDocument() {},
		}
		const currentDb = {
			async loadDocument() { return null },
			async saveDocument() {},
			async saveFile() {},
		}
		const ai = {
			_modelsRefreshed: true,
			async streamText(_modelInfo, _messages, options = {}) {
				return {
					textStream: (async function* () {
						options.onError?.({ error: new Error('401 Unauthorized: invalid HETZNER_API_TOKEN') })
						throw new Error('No output generated. Check the stream for errors.')
					})(),
					usage: Promise.resolve({ promptTokens: 0, completionTokens: 0 }),
				}
			},
		}
		const UI = {
			errorNoDb: 'err_db',
			errorNoChatDb: 'err_chat',
			packing_input: 'Packing...',
			refreshing_models: 'Refreshing...',
			building_prompt: 'Building...',
			injected_files_summary: 'injected',
			no_strategic_cascade: 'no_cascade',
			skipping_model_context_overflow: 'skip',
			prompt_details: 'prompt',
			trying_model: 'trying',
			streaming: 'streaming',
			streaming_finished: 'done',
			model_failed: 'Model {modelId} failed: {error}',
			errorSavingMeta: 'err_meta',
		}
		const session = {
			id: 'sess-stream-err',
			input: 'test',
			injectedFiles: new Map(),
			_currentModelIndex: 0,
			_currentDb: currentDb,
			_: { db, ai, t: (k, p = {}) => k.replace(/\{(\w+)\}/g, (_, x) => (p[x] !== undefined ? String(p[x]) : `{${x}}`)) },
			async logTrace() {},
			async packInput(v) { return v },
			async buildSystemPrompt() { return 'sys' },
		}
		const events = []
		for await (const intent of processInput(session, { messages: [], extraSystemMessages: [] }, UI, {})) {
			events.push(intent)
		}
		const failEv = events.find((e) => e.type === 'show' && String(e.message).includes('Model Qwen/Qwen4-35B-A3B@hetzner failed'))
		assert.ok(failEv)
		assert.ok(failEv.message.includes('401 Unauthorized: invalid HETZNER_API_TOKEN'))
	})

	it('processInput passes fallback: false to ai.streamText', async () => {
		let receivedOptions = null
		const db = {
			mounts: new Map(),
			async loadDocument(k) {
				if (k === '.agent/strategy' || k === '~/.agent/strategy') {
					return { cascadeQueue: ['Qwen4-35B@hetzner'] }
				}
				return null
			},
			async saveDocument() {},
		}
		const currentDb = {
			async loadDocument() { return null },
			async saveDocument() {},
			async saveFile() {},
		}
		const ai = {
			_modelsRefreshed: true,
			async streamText(_modelInfo, _messages, options = {}) {
				receivedOptions = options
				return {
					textStream: (async function* () { yield 'ok' })(),
					usage: Promise.resolve({ promptTokens: 1, completionTokens: 1 }),
				}
			},
		}
		const UI = {
			errorNoDb: 'err_db',
			errorNoChatDb: 'err_chat',
			packing_input: 'Packing...',
			refreshing_models: 'Refreshing...',
			building_prompt: 'Building...',
			injected_files_summary: 'injected',
			no_strategic_cascade: 'no_cascade',
			skipping_model_context_overflow: 'skip',
			prompt_details: 'prompt',
			trying_model: 'trying',
			streaming: 'streaming',
			streaming_finished: 'done',
			model_failed: 'Model {modelId} failed: {error}',
			errorSavingMeta: 'err_meta',
		}
		const session = {
			id: 'sess-fallback-false',
			input: 'test',
			injectedFiles: new Map(),
			_currentModelIndex: 0,
			_currentDb: currentDb,
			_: { db, ai, t: (k) => k },
			async logTrace() {},
			async packInput(v) { return v },
			async buildSystemPrompt() { return 'sys' },
		}
		for await (const _ of processInput(session, { messages: [], extraSystemMessages: [] }, UI, {})) {
			// consume
		}
		assert.equal(receivedOptions?.fallback, false)
	})
})
