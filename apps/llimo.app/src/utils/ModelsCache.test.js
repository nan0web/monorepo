import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { ModelInfo } from '@nan0web/cnai'
import {
	ensureModelsLoaded,
	resolveModelsCacheKey,
	serializeModelsMap,
} from './ModelsCache.js'

describe('ModelsCache serialization & safe hidden path', () => {
	it('strips internal _ options and functions from serialized models cache', () => {
		const info = new ModelInfo(
			{
				id: 'zai-glm-4.7',
				provider: 'cerebras',
				context_length: 30000,
				pricing: { prompt: 0, completion: 0, speed: 50 },
				architecture: { modality: 'text->text' },
			},
			{ t: (k) => k, db: null, plugins: {} }
		)
		const map = new Map([['zai-glm-4.7@cerebras', info]])
		const serialized = serializeModelsMap(map)
		assert.equal(serialized.length, 1)
		const entry = serialized[0]
		assert.equal('_' in entry, false, 'root entry must not contain _')
		assert.equal('_' in (entry.pricing || {}), false, 'pricing must not contain _')
		assert.equal('_' in (entry.architecture || {}), false, 'architecture must not contain _')
		assert.equal(entry.provider, 'cerebras')
		assert.equal(entry.pricing?.speed, 50)
	})

	it('resolves cache key to hidden directory rather than project root', () => {
		const homeDb = { mounts: new Map([['~', {}], ['@local', {}]]) }
		assert.equal(resolveModelsCacheKey(homeDb), '~/models-cache')

		const localDb = { mounts: new Map([['@local', {}]]) }
		assert.equal(resolveModelsCacheKey(localDb), '@local/models-cache')

		const rootOnlyDb = { mounts: new Map([['', {}]]) }
		assert.equal(resolveModelsCacheKey(rootOnlyDb), '.llimo/models-cache')
	})

	it('persists clean models without _ through ensureModelsLoaded', async () => {
		const db = new DB()
		await db.connect()
		const info = new ModelInfo(
			{ id: 'qwen-test', provider: 'hetzner', context_length: 262144 },
			{ t: (k) => k }
		)
		const ai = {
			_models: new Map(),
			getModelsMap() { return this._models },
			setModels(entries) { this._models = new Map(entries) },
			async refreshModels() { this._models.set('qwen-test@hetzner', info) },
		}
		await ensureModelsLoaded(ai, db)
		const saved = await db.loadDocument('.llimo/models-cache')
		assert.ok(Array.isArray(saved?.models))
		assert.equal('_' in saved.models[0], false)
	})
})
