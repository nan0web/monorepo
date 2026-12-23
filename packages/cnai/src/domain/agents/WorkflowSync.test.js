import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { WorkflowSync } from './WorkflowSync.js'

describe('WorkflowSync — nested skill tree recursion', () => {
	it('collects nested markdown files recursively with relative paths', async () => {
		const files = new Map([
			['@ws/docs/uk/workflows/cocodev/SKILL.md', '# CoCoDev SKILL'],
			['@ws/docs/uk/workflows/cocodev/01-intent/README.md', '# 01-intent'],
			['@ws/docs/uk/workflows/cocodev/03-model/ui-matrix/README.md', '# ui-matrix'],
			['@ws/docs/uk/workflows/cocodev-orchestrator/SKILL.md', '# Orchestrator'],
			['@app/assets/workflows/uk/cocodev/01-intent/README.md', '# Asset override ignored'],
			['@app/assets/workflows/uk/cocodev/07-sync/README.md', '# 07-sync from assets'],
			['@ws/docs/uk/workflows/cocodev/notes.txt', 'ignored non-md'],
		])

		/** @type {Record<string, Array<{ name: string, isDirectory: boolean, isFile: boolean }>>} */
		const dirs = {
			'@ws/docs/uk/workflows': [
				{ name: 'cocodev', isDirectory: true, isFile: false },
				{ name: 'cocodev-orchestrator', isDirectory: true, isFile: false },
			],
			'@ws/docs/uk/workflows/cocodev': [
				{ name: 'SKILL.md', isDirectory: false, isFile: true },
				{ name: 'notes.txt', isDirectory: false, isFile: true },
				{ name: '01-intent', isDirectory: true, isFile: false },
				{ name: '03-model', isDirectory: true, isFile: false },
			],
			'@ws/docs/uk/workflows/cocodev/01-intent': [
				{ name: 'README.md', isDirectory: false, isFile: true },
			],
			'@ws/docs/uk/workflows/cocodev/03-model': [
				{ name: 'ui-matrix', isDirectory: true, isFile: false },
			],
			'@ws/docs/uk/workflows/cocodev/03-model/ui-matrix': [
				{ name: 'README.md', isDirectory: false, isFile: true },
			],
			'@ws/docs/uk/workflows/cocodev-orchestrator': [
				{ name: 'SKILL.md', isDirectory: false, isFile: true },
			],
			'@app/assets/workflows/uk': [
				{ name: 'cocodev', isDirectory: true, isFile: false },
			],
			'@app/assets/workflows/uk/cocodev': [
				{ name: '01-intent', isDirectory: true, isFile: false },
				{ name: '07-sync', isDirectory: true, isFile: false },
			],
			'@app/assets/workflows/uk/cocodev/01-intent': [
				{ name: 'README.md', isDirectory: false, isFile: true },
			],
			'@app/assets/workflows/uk/cocodev/07-sync': [
				{ name: 'README.md', isDirectory: false, isFile: true },
			],
		}

		const mockDb = {
			listDir: async (dir) => dirs[dir] || [],
			loadDocument: async (uri) => files.get(uri) ?? null,
		}

		const sync = new WorkflowSync({}, { db: mockDb })
		const result = await sync.collectWorkflows('uk', '@nan0/cnai/assets')
		const byName = new Map(result.map((f) => [f.name, f]))

		assert.equal(byName.get('cocodev/SKILL.md')?.content, '# CoCoDev SKILL')
		assert.equal(byName.get('cocodev/01-intent/README.md')?.content, '# 01-intent')
		assert.equal(byName.get('cocodev/03-model/ui-matrix/README.md')?.content, '# ui-matrix')
		assert.equal(byName.get('cocodev-orchestrator/SKILL.md')?.content, '# Orchestrator')
		assert.equal(byName.get('cocodev/07-sync/README.md')?.content, '# 07-sync from assets')
		assert.equal(byName.has('cocodev/notes.txt'), false)
	})

	it('fetches nested directories recursively in fetchLocaleDir', async () => {
		const saved = new Map()
		const mockDb = {
			saveDocument: async (uri, content) => {
				saved.set(uri, content)
			},
		}

		const responses = {
			'https://api.github.com/repos/nan0web/cnai/contents/docs/uk/workflows?ref=main': [
				{ type: 'file', name: 'check.md', download_url: 'https://raw.example/check.md' },
				{ type: 'dir', name: 'cocodev' },
			],
			'https://api.github.com/repos/nan0web/cnai/contents/docs/uk/workflows/cocodev?ref=main': [
				{ type: 'file', name: 'SKILL.md', download_url: 'https://raw.example/SKILL.md' },
				{ type: 'dir', name: '01-intent' },
			],
			'https://api.github.com/repos/nan0web/cnai/contents/docs/uk/workflows/cocodev/01-intent?ref=main': [
				{ type: 'file', name: 'README.md', download_url: 'https://raw.example/01-README.md' },
			],
			'https://raw.example/check.md': '# check',
			'https://raw.example/SKILL.md': '# SKILL',
			'https://raw.example/01-README.md': '# 01-intent',
		}

		const mockFetch = async (url) => {
			const payload = responses[url]
			if (!payload) return { ok: false, json: async () => [], text: async () => '' }
			return {
				ok: true,
				json: async () => payload,
				text: async () => String(payload),
			}
		}

		const sync = new WorkflowSync({}, { db: mockDb, fetch: /** @type {any} */ (mockFetch) })
		const fetched = await sync.fetchLocaleDir(
			{ owner: 'nan0web', repo: 'cnai', branch: 'main' },
			'uk',
			'@nan0/cnai/assets'
		)

		const names = fetched.map((f) => f.name).sort()
		assert.deepEqual(names, ['check.md', 'cocodev/01-intent/README.md', 'cocodev/SKILL.md'])
		assert.equal(saved.get('@nan0/cnai/assets/workflows/uk/cocodev/01-intent/README.md'), '# 01-intent')
	})
})
