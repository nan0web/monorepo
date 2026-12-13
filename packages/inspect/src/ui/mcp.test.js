import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { appendMcpCall, buildMcpCallEntry } from './mcp.js'

describe('MCP calls JSONL logging (nan0web-inspect)', () => {
	it('buildMcpCallEntry creates canonical record with required fields', () => {
		const entry = buildMcpCallEntry({
			server: 'nan0web-inspect',
			tool: 'inspect_domain',
			client: 'antigravity',
			cwd: '/Users/i/src/nan.web',
			ok: true,
			durationMs: 42,
			ts: '2026-11-25T14:00:00.000Z',
		})

		assert.deepEqual(entry, {
			ts: '2026-11-25T14:00:00.000Z',
			server: 'nan0web-inspect',
			tool: 'inspect_domain',
			client: 'antigravity',
			cwd: '/Users/i/src/nan.web',
			ok: true,
			durationMs: 42,
		})
	})

	it('appendMcpCall appends JSONL lines to target file', async () => {
		const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nan0-mcp-inspect-'))
		const logPath = path.join(tmpDir, '.nan0web', 'mcp-calls.jsonl')

		try {
			await appendMcpCall(
				{
					server: 'nan0web-inspect',
					tool: 'inspect_architecture',
					client: 'antigravity',
					cwd: '/tmp/proj',
					ok: true,
					durationMs: 15,
				},
				logPath
			)
			await appendMcpCall(
				{
					server: 'nan0web-inspect',
					tool: 'inspect_hygiene',
					client: 'claude-desktop',
					cwd: '/tmp/proj2',
					ok: false,
					durationMs: 8,
				},
				logPath
			)

			const raw = await fs.readFile(logPath, 'utf8')
			const lines = raw
				.trim()
				.split('\n')
				.map((l) => JSON.parse(l))

			assert.equal(lines.length, 2)
			assert.equal(lines[0].server, 'nan0web-inspect')
			assert.equal(lines[0].tool, 'inspect_architecture')
			assert.equal(lines[0].ok, true)
			assert.equal(typeof lines[0].ts, 'string')
			assert.equal(lines[1].tool, 'inspect_hygiene')
			assert.equal(lines[1].ok, false)
			assert.equal(lines[1].durationMs, 8)
		} finally {
			await fs.rm(tmpDir, { recursive: true, force: true })
		}
	})
})
