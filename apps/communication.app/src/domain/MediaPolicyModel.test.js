import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { MediaPolicyModel } from '../index.js'

const VALID_SHA256 = 'a'.repeat(64)

describe('MediaPolicyModel — _.nan0 Theme, Media & Volumes', () => {
	it('loads defaults, validates and persists _.nan0 config via $db', async () => {
		const db = new DB()
		await db.connect()

		const policy = new MediaPolicyModel({ repo: '.' }, { db })
		const defaults = await policy.loadConfig()
		assert.equal(defaults.media.format, 'webp')
		assert.equal(defaults.media.quality, 75)
		assert.equal(defaults.media.audioFormat, 'opus')

		const saved = await policy.saveConfig({
			theme: {
				background: '#111827',
				font: 'Inter, sans-serif',
				palette: ['#22d3ee', '#f472b6'],
			},
			media: {
				format: 'webp',
				quality: 90,
				audioFormat: 'opus',
				cas: {
					algorithm: 'sha256',
					pointers: [VALID_SHA256],
				},
			},
			volumes: [
				{ id: 'r2-main', driver: 'r2', mountPath: 'r2://chat-media', status: 'ONLINE' },
				{ id: 'ssd-backup', driver: 'ssd', mountPath: '/mnt/ssd/chat', status: 'OFFLINE' },
			],
		})

		assert.equal(saved.theme.background, '#111827')
		assert.equal(saved.media.quality, 90)
		assert.deepEqual(saved.media.cas.pointers, [`sha256:${VALID_SHA256}`])
		assert.equal(saved.volumes.length, 2)

		const reloaded = await policy.loadConfig()
		assert.deepEqual(reloaded, saved)

		const configStat = await db.stat(policy.getConfigUri())
		assert.equal(Boolean(configStat && configStat.exists), true)
		const stored = await db.loadDocument(policy.getConfigUri(), null)
		assert.deepEqual(stored, saved)
	})

	it('rejects invalid WebP quality levels and unknown media/audio formats', async () => {
		const db = new DB()
		await db.connect()
		const policy = new MediaPolicyModel({ repo: '.' }, { db })

		for (const badQuality of [50, 80, 101, 'high']) {
			await assert.rejects(
				() => policy.saveConfig({ media: { format: 'webp', quality: badQuality } }),
				(err) => err.name === 'ModelError' || /quality/i.test(err.message),
			)
		}

		for (const badFormat of ['jpeg', 'mp4', 'png']) {
			await assert.rejects(
				() => policy.saveConfig({ media: { format: badFormat, quality: 75 } }),
				(err) => err.name === 'ModelError' || /format/i.test(err.message),
			)
		}

		await assert.rejects(
			() => policy.saveConfig({ media: { format: 'webp', quality: 75, audioFormat: 'mp3' } }),
			(err) => err.name === 'ModelError' || /audio/i.test(err.message),
		)
	})

	it('rejects invalid CAS sha256 pointers, unknown volume drivers, and invalid volume statuses', async () => {
		const db = new DB()
		await db.connect()
		const policy = new MediaPolicyModel({ repo: '.' }, { db })

		assert.throws(() => policy.formatCasPointer('not-a-sha256'), /sha256/i)

		await assert.rejects(
			() => policy.saveConfig({ volumes: [{ id: 'v1', driver: 'ftp', mountPath: '/tmp', status: 'ONLINE' }] }),
			/driver/i,
		)

		await assert.rejects(
			() => policy.saveConfig({ volumes: [{ id: 'v1', driver: 's3', mountPath: 's3://bucket', status: 'PENDING' }] }),
			/status/i,
		)
	})

	it('mounts external volumes and toggles ONLINE/OFFLINE status', async () => {
		const db = new DB()
		await db.connect()
		const policy = new MediaPolicyModel({ repo: '.' }, { db })

		await policy.mountVolume({ id: 's3-archive', driver: 's3', mountPath: 's3://nan0-archive', status: 'ONLINE' })
		const toggled = await policy.setVolumeStatus('s3-archive', 'OFFLINE')
		assert.equal(toggled.volumes[0].status, 'OFFLINE')

		await assert.rejects(() => policy.setVolumeStatus('missing', 'ONLINE'), /not found/i)
	})
})
