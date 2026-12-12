import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { DailyRetroApp } from './DailyRetroApp.js'
import { RetroScannerPort } from '../../ports/RetroScannerPort.js'

class StoryScanner extends RetroScannerPort {
	findGitRepos() {
		return ['/mock/src/nan.web']
	}
	collectRepoCommits() {
		return [
			{
				repo: 'nan.web',
				hash: 'd1e2f3a',
				date: new Date('2026-12-11T12:00:00+02:00'),
				logicalDay: '2026-12-11',
				subject: 'feat(retro): OLMUI migration',
				added: 42,
				deleted: 5,
				files: [{ path: 'src/domain/app/DailyRetroApp.js', added: 42, deleted: 5 }],
			},
		]
	}
	collectRepoDirty() {
		return null
	}
	collectModifiedFiles() {
		return []
	}
}

describe('DailyRetroApp (ModelAsApp)', () => {
	it('runs retrospective scan through In-Memory DB and emits progress + result', async () => {
		const db = new DB()
		await db.connect()

		const app = new DailyRetroApp(
			{ days: 2, roots: ['/mock/src'], json: true },
			{ db, scanner: new StoryScanner() }
		)

		const intents = []
		for await (const intent of app.run()) {
			intents.push(intent)
		}

		assert.ok(intents.some((i) => i?.type === 'progress'), 'emits progress intent')
		const res = intents.find((i) => i?.type === 'result')
		assert.ok(res?.data?.commits?.length === 1, 'returns collected commits')
	})
})
