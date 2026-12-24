import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import TestDir, { DBFS } from './test.js'

const testDir = new TestDir('dbfs-nan0-roundtrip')

describe('DBFS .nan0 round-trip contract (saveDocument -> loadDocument without extension)', () => {
	/** @type {DBFS} */
	let dbfs
	/** @type {DB} */
	let memdb

	beforeEach(async () => {
		testDir.erase()
		dbfs = new DBFS({ root: testDir.root })
		await dbfs.connect()
		memdb = new DB()
		await memdb.connect()
	})

	afterEach(async () => {
		await dbfs.disconnect()
		await memdb.disconnect()
	})

	/**
	 * @param {string} key
	 * @param {any} data
	 */
	async function assertRoundTripMatchesMemDB(key, data) {
		await memdb.saveDocument(key, data)
		const memLoaded = await memdb.loadDocument(key)

		await dbfs.saveDocument(key, data)
		const dbfs2 = new DBFS({ root: testDir.root })
		await dbfs2.connect()
		const fsLoaded = await dbfs2.loadDocument(key)
		await dbfs2.disconnect()

		assert.deepStrictEqual(memLoaded, data)
		assert.deepStrictEqual(fsLoaded, memLoaded)
	}

	it('preserves Array<[string, object]> tuples identically to in-memory DB', async () => {
		await assertRoundTripMatchesMemDB('cache/models-tuples', {
			updatedAt: 1000,
			models: [
				[
					'meta-llama/llama-3.3:free@hetzner',
					{
						id: 'meta-llama/llama-3.3:free',
						provider: 'hetzner',
						context_length: 1048576,
						pricing: {
							prompt: 0.06,
							completion: 0.33,
							speed: 92,
						},
					},
				],
				[
					'qwen/qwen-2.5@ollama',
					{
						id: 'qwen/qwen-2.5',
						provider: 'ollama',
						context_length: 32768,
						pricing: {
							prompt: 0,
							completion: 0,
							speed: 120,
						},
					},
				],
			],
		})
	})

	it('preserves Array<object> with nested objects identically to in-memory DB', async () => {
		await assertRoundTripMatchesMemDB('cache/models-objects', {
			updatedAt: 1000,
			models: [
				{
					cacheKey: 'id@provider',
					id: 'llama-3.3-70b',
					provider: 'hetzner',
					pricing: {
						prompt: 0.06,
						completion: 0.33,
						speed: 92,
					},
				},
			],
		})
	})

	it('preserves Array<object> when first key is a nested object, array, or multiline string', async () => {
		await assertRoundTripMatchesMemDB('cache/models-nested-first', {
			updatedAt: 1000,
			models: [
				{
					pricing: {
						prompt: 0.06,
						completion: 0.33,
						speed: 92,
					},
					cacheKey: 'id@provider',
					id: 'llama-3.3-70b',
					provider: 'hetzner',
				},
				{
					tags: ['fast', 'open-weights'],
					id: 'qwen-2.5',
					provider: 'ollama',
				},
				{
					description: 'Line one\nLine two',
					id: 'multiline-model',
				},
			],
		})
	})

	it('preserves Array<[string, object]> when tuple object starts with nested object', async () => {
		await assertRoundTripMatchesMemDB('cache/models-tuple-nested-first', {
			updatedAt: 1000,
			models: [
				[
					'id@provider',
					{
						pricing: {
							prompt: 0.06,
							completion: 0.33,
							speed: 92,
						},
						id: 'llama-3.3-70b',
						provider: 'hetzner',
					},
				],
			],
		})
	})
})
