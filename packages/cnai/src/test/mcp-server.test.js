import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { appendMcpCall, buildMcpCallEntry } from '../domain/apps/McpServerApp.js'

describe('MCP calls JSONL logging (nan0web-knowledge)', () => {
	it('buildMcpCallEntry creates canonical record with required fields', () => {
		const entry = buildMcpCallEntry({
			server: 'nan0web-knowledge',
			tool: 'search_knowledge_base',
			client: 'antigravity',
			cwd: '/Users/i/src/nan.web',
			ok: true,
			durationMs: 123,
			ts: '2026-11-25T14:00:00.000Z',
		})

		assert.deepEqual(entry, {
			ts: '2026-11-25T14:00:00.000Z',
			server: 'nan0web-knowledge',
			tool: 'search_knowledge_base',
			client: 'antigravity',
			cwd: '/Users/i/src/nan.web',
			ok: true,
			durationMs: 123,
		})
	})

	it('appendMcpCall appends JSONL lines to target file', async () => {
		const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nan0-mcp-ai-'))
		const logPath = path.join(tmpDir, '.nan0web', 'mcp-calls.jsonl')

		try {
			await appendMcpCall(
				{
					server: 'nan0web-knowledge',
					tool: 'get_snippet',
					client: 'antigravity',
					cwd: '/tmp/proj',
					ok: true,
					durationMs: 5,
				},
				logPath
			)

			const raw = await fs.readFile(logPath, 'utf8')
			const lines = raw
				.trim()
				.split('\n')
				.map((l) => JSON.parse(l))

			assert.equal(lines.length, 1)
			assert.equal(lines[0].server, 'nan0web-knowledge')
			assert.equal(lines[0].tool, 'get_snippet')
			assert.equal(lines[0].ok, true)
			assert.equal(lines[0].durationMs, 5)
			assert.equal(typeof lines[0].ts, 'string')
		} finally {
			await fs.rm(tmpDir, { recursive: true, force: true })
		}
	})
})
