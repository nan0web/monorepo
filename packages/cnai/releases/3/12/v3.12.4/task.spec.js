import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { executeWithFallback, buildSdkParams } from '../../../../src/domain/core/AiFallback.js'
import { AI } from '../../../../src/domain/core/AI.js'
import { ModelInfo } from '../../../../src/domain/core/ModelInfo.js'
import { createAiProvider } from '../../../../src/domain/core/AiProviderFactory.js'
import hetznerInfo from '../../../../src/providers/hetzner.info.js'

describe('Release v3.12.4 Contract — Fallback Inversion, Stream Metadata & Hetzner', () => {
	it('1. executeWithFallback defaults to fallback=false and throws original error without switching models', async () => {
		const primary = new ModelInfo({ id: 'Qwen/Qwen4-35B-A3B', provider: 'hetzner' })
		const secondary = new ModelInfo({ id: 'zai-glm-4.7', provider: 'cerebras' })
		const called = []
		await assert.rejects(
			() =>
				executeWithFallback({
					model: primary,
					messages: [{ role: 'user', content: 'hi' }],
					getProvider: async () => ({}),
					buildFallbackQueue: (_t, tried) =>
						[secondary].filter((m) => !tried.has(`${m.id}@${m.provider}`)),
					blacklistModel: () => {},
					executor: async (_provider, m) => {
						called.push(`${m.id}@${m.provider}`)
						throw new Error('401 Unauthorized: hetzner')
					},
				}),
			/401 Unauthorized: hetzner/
		)
		assert.deepEqual(called, ['Qwen/Qwen4-35B-A3B@hetzner'])
	})

	it('2. executeWithFallback switches to fallback queue only when fallback=true is explicitly passed', async () => {
		const primary = new ModelInfo({ id: 'Qwen/Qwen4-35B-A3B', provider: 'hetzner' })
		const secondary = new ModelInfo({ id: 'zai-org/GLM-5.3', provider: 'hetzner' })
		const called = []
		const res = await executeWithFallback({
			model: primary,
			messages: [{ role: 'user', content: 'hi' }],
			getProvider: async () => ({}),
			buildFallbackQueue: (_t, tried) =>
				[secondary].filter((m) => !tried.has(`${m.id}@${m.provider}`)),
			blacklistModel: () => {},
			fallback: true,
			executor: async (_provider, m) => {
				called.push(`${m.id}@${m.provider}`)
				if (m.id === 'Qwen/Qwen4-35B-A3B') throw new Error('Model unavailable')
				return { text: 'ok' }
			},
		})
		assert.deepEqual(called, ['Qwen/Qwen4-35B-A3B@hetzner', 'zai-org/GLM-5.3@hetzner'])
		assert.equal(res.text, 'ok')
	})

	it('3. AI.streamText returns usedModel and usedProvider metadata', async () => {
		const { simulateReadableStream } = await import('ai')
		const ai = new AI()
		ai.getProvider = async () => {
			return (id) => ({
				specificationVersion: 'v2',
				provider: 'mock',
				modelId: id,
				supportedUrls: {},
				doStream: async () => ({
					stream: simulateReadableStream({
						chunks: [
							{ type: 'text-start', id: 'text-1' },
							{ type: 'text-delta', id: 'text-1', delta: 'hello' },
							{ type: 'text-end', id: 'text-1' },
							{
								type: 'finish',
								finishReason: 'stop',
								usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
							},
						],
					}),
				}),
			})
		}
		const model = new ModelInfo({ id: 'zai-org/GLM-5.3', provider: 'hetzner' })
		const res = await ai.streamText(model, [{ role: 'user', content: 'hi' }])
		for await (const _ of res.textStream) {
			// consume stream
		}
		assert.equal(res.usedModel, 'zai-org/GLM-5.3')
		assert.equal(res.usedProvider, 'hetzner')
	})

	it('4. buildSdkParams calls provider.chat(model.id) for hetzner', () => {
		const calls = []
		const mockProvider = Object.assign(
			(id) => {
				calls.push(['default', id])
				return { id }
			},
			{
				chat: (id) => {
					calls.push(['chat', id])
					return { id, mode: 'chat' }
				},
			}
		)
		const model = new ModelInfo({ id: 'zai-org/GLM-5.3', provider: 'hetzner' })
		const params = buildSdkParams(mockProvider, model, [{ role: 'user', content: 'hi' }])
		assert.deepEqual(calls, [['chat', 'zai-org/GLM-5.3']])
		assert.equal(params.model.mode, 'chat')
	})

	it('5. createAiProvider("hetzner") returns a chat-completions provider', async () => {
		const prev = process.env.HETZNER_API_TOKEN
		try {
			process.env.HETZNER_API_TOKEN = 'test-token'
			const provider = await createAiProvider('hetzner')
			const chatModel = provider('zai-org/GLM-5.3')
			assert.equal(chatModel.provider, 'openai.chat')
		} finally {
			if (prev !== undefined) process.env.HETZNER_API_TOKEN = prev
			else delete process.env.HETZNER_API_TOKEN
		}
	})

	it('6. hetzner.info.js has no freeModels and lists GLM 5.3, GLM 5.3 Flash, Qwen4 35B, and Aleph-Alpha models', () => {
		assert.deepEqual(hetznerInfo.freeModels, [])
		const flat = hetznerInfo.makeFlat(hetznerInfo.models)
		const ids = flat.map((m) => m.id)
		assert.ok(ids.some((id) => /glm.*5\.3$/i.test(id)), 'Expected GLM 5.3 in hetzner.info.js')
		assert.ok(
			ids.some((id) => /glm.*5\.3.*flash/i.test(id)),
			'Expected GLM 5.3 Flash in hetzner.info.js'
		)
		assert.ok(ids.some((id) => /qwen.*4.*35b/i.test(id)), 'Expected Qwen4 35B in hetzner.info.js')
		assert.ok(ids.includes('Aleph-Alpha/Bienenelfe-1'), 'Expected Aleph-Alpha/Bienenelfe-1 in hetzner.info.js')
		assert.ok(ids.includes('Aleph-Alpha/Kolibri-1'), 'Expected Aleph-Alpha/Kolibri-1 in hetzner.info.js')
	})
})
