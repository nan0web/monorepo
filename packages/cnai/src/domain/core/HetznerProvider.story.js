import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ModelProvider } from './ModelProvider.js'
import { AI } from './AI.js'
import HetznerInfo from '../../providers/hetzner.info.js'

describe('Scenario: Hetzner AI Inference Integration (OLMUI)', () => {
	it('1. ModelProvider recognizes "hetzner" as an available provider', () => {
		assert.ok(ModelProvider.AvailableProviders.includes('hetzner'))
	})

	it('2. ModelProvider validates Hetzner API key / token', () => {
		const originalToken = process.env.HETZNER_API_TOKEN
		const originalKey = process.env.HETZNER_API_KEY
		try {
			delete process.env.HETZNER_API_TOKEN
			delete process.env.HETZNER_API_KEY
			assert.equal(ModelProvider.hasApiKey('hetzner'), false)
			assert.throws(() => ModelProvider.validateApiKey('hetzner'), /HETZNER_API_TOKEN/)

			process.env.HETZNER_API_TOKEN = 'test-token-123'
			assert.equal(ModelProvider.hasApiKey('hetzner'), true)
			assert.doesNotThrow(() => ModelProvider.validateApiKey('hetzner'))
		} finally {
			if (originalToken !== undefined) process.env.HETZNER_API_TOKEN = originalToken
			else delete process.env.HETZNER_API_TOKEN
			if (originalKey !== undefined) process.env.HETZNER_API_KEY = originalKey
			else delete process.env.HETZNER_API_KEY
		}
	})

	it('3. hetzner.info has no freeModels and maps static models via makeFlat', () => {
		assert.deepEqual(HetznerInfo.freeModels, [])
		const flatModels = HetznerInfo.makeFlat(HetznerInfo.models)
		assert.ok(Array.isArray(flatModels))
		assert.ok(flatModels.length >= 6)

		const qwen = flatModels.find((m) => m.id === 'Qwen/Qwen4-35B-A3B')
		assert.ok(qwen)
		assert.equal(qwen.provider, 'hetzner')
		assert.equal(qwen.volume, 35e9)
		assert.equal(qwen.supports_tools, true)
		assert.ok(qwen.pricing.prompt > 0)

		const bienenelfe = flatModels.find((m) => m.id === 'Aleph-Alpha/Bienenelfe-1')
		assert.ok(bienenelfe)
		assert.equal(bienenelfe.context_length, 262_144)
	})

	it('4. AI instantiates OpenAI-compatible chat provider for Hetzner', async () => {
		const originalToken = process.env.HETZNER_API_TOKEN
		try {
			process.env.HETZNER_API_TOKEN = 'mock-hetzner-token'
			const ai = new AI()
			const provider = await ai.getProvider('hetzner')
			assert.ok(typeof provider === 'function')
			const model = provider('zai-org/GLM-5.3')
			assert.ok(model)
			assert.equal(model.modelId, 'zai-org/GLM-5.3')
			assert.equal(model.provider, 'openai.chat')
		} finally {
			if (originalToken !== undefined) process.env.HETZNER_API_TOKEN = originalToken
			else delete process.env.HETZNER_API_TOKEN
		}
	})

	it('5. hetzner.info deduplicates case and alias variants (baai/BAAI, qwen/Qwen, z-ai/zai-org)', () => {
		const raw = [
			{ id: 'baai/bge-m3', context_length: 8192 },
			{ id: 'BAAI/bge-m3', context_length: 8192 },
			{ id: 'qwen/qwen4-35b-a3b', context_length: 1048576 },
			{ id: 'Qwen/Qwen4-35B-A3B', context_length: 1048576 },
			{ id: 'z-ai/glm-5.3', context_length: 1048576 },
			{ id: 'zai-org/GLM-5.3', context_length: 1048576 },
			{ id: 'z-ai/glm-5.3-flash', context_length: 1048576 },
			{ id: 'zai-org/GLM-5.3-Flash', context_length: 1048576 },
			{ id: 'Aleph-Alpha/Bienenelfe-1', context_length: 262144 },
		]
		const flat = HetznerInfo.makeFlat(raw)
		assert.equal(flat.length, 5)
		const ids = flat.map((m) => m.id)
		assert.ok(ids.includes('BAAI/bge-m3'))
		assert.ok(ids.includes('Qwen/Qwen4-35B-A3B'))
		assert.ok(ids.includes('zai-org/GLM-5.3'))
		assert.ok(ids.includes('zai-org/GLM-5.3-Flash'))
		assert.ok(ids.includes('Aleph-Alpha/Bienenelfe-1'))

		const qwen4 = flat.find((m) => m.id === 'Qwen/Qwen4-35B-A3B')
		assert.ok(qwen4.pricing.speed > 0)
		assert.ok(qwen4.scores && typeof qwen4.scores === 'object')
		assert.ok(qwen4.scores.mmluPro > 0)
	})
})
