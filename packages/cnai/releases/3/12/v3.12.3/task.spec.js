import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { WorkflowSync } from '../../../../src/domain/agents/WorkflowSync.js'

describe('Release v3.12.3: WorkflowSync nested skill tree', () => {
	it('reads nested markdown files recursively via readDirIntoMap', async () => {
		const files = new Map([
			['@app/workflows/uk/cocodev/SKILL.md', '# CoCoDev'],
			['@app/workflows/uk/cocodev/01-intent/README.md', '# Intent'],
		])
		const dirs = {
			'@app/workflows/uk': [{ name: 'cocodev', isDirectory: true, isFile: false }],
			'@app/workflows/uk/cocodev': [
				{ name: 'SKILL.md', isDirectory: false, isFile: true },
				{ name: '01-intent', isDirectory: true, isFile: false },
			],
			'@app/workflows/uk/cocodev/01-intent': [
				{ name: 'README.md', isDirectory: false, isFile: true },
			],
		}
		const mockDb = {
			listDir: async (dir) => dirs[dir] || [],
			loadDocument: async (uri) => files.get(uri) ?? null,
		}
		const sync = new WorkflowSync({}, { db: mockDb })
		const target = new Map()
		await sync.readDirIntoMap('@app/workflows/uk', 'uk', target)
		assert.deepEqual([...target.keys()].sort(), [
			'cocodev/01-intent/README.md',
			'cocodev/SKILL.md',
		])
	})
})
