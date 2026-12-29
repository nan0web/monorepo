import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import { StrictBoundaryInterpreter } from '../../../../src/utils/StrictBoundaryInterpreter.js'
import { WorkflowCommand } from '../../../../src/domain/app/commands/WorkflowCommand.js'
import { SearchCommand } from '../../../../src/domain/app/commands/SearchCommand.js'

async function drainGenerator(gen) {
	const yields = []
	while (true) {
		const { value, done } = await gen.next()
		if (done) return { yields, ret: value }
		yields.push(value)
	}
}

describe('llimo.v3 v3.6.0 contract', () => {
	it('StrictBoundaryInterpreter.normalizeBoundaries splits glued boundary tags', () => {
		assert.equal(typeof StrictBoundaryInterpreter.normalizeBoundaries, 'function')
		const raw = '---boundary:@ls---\nsrc/\n---boundary------boundary:@get---\nsrc/a.js\n---boundary---'
		const normalized = StrictBoundaryInterpreter.normalizeBoundaries(raw)
		assert.ok(!normalized.includes('---boundary------boundary:'), `Still glued: ${normalized}`)
		assert.ok(normalized.includes('---boundary---\n---boundary:@get---'))
	})

	it('WorkflowCommand normalizes prefixed/extensionless names and passes session lang', async () => {
		const calls = []
		const chat = {
			lang: 'uk',
			_: { t: (k) => k },
			constructor: {
				UI: {
					loading_workflow: 'loading',
					workflow_loaded: 'loaded',
					workflow_not_found: 'not_found',
				},
			},
			async loadWorkflow(name, locale) {
				calls.push({ name, locale })
				return '# Code style rules'
			},
		}
		const cmd = new WorkflowCommand(chat, { content: '@data/en/workflows/code-style\narchitecture' })
		const { ret } = await drainGenerator(cmd.run())
		assert.equal(calls.length, 2)
		assert.deepEqual(calls[0], { name: 'code-style.md', locale: 'uk' })
		assert.deepEqual(calls[1], { name: 'architecture.md', locale: 'uk' })
		const out = ret?.data || []
		assert.ok(out[0].content.startsWith('---boundary:@data/uk/workflows/code-style.md---'))
		assert.ok(out[1].content.startsWith('---boundary:@data/uk/workflows/architecture.md---'))
	})

	it('SearchCommand uses @nan0web/cnai instead of deprecated @nan0web/ai', async () => {
		const src = await readFile(
			path.resolve('src/domain/app/commands/SearchCommand.js'),
			'utf8'
		)
		assert.ok(src.includes('@nan0web/cnai'), 'SearchCommand must import @nan0web/cnai')
		assert.ok(!src.includes("import('@nan0web/ai')"), 'SearchCommand must not import deprecated @nan0web/ai')
	})

	it('SearchCommand formats Projection fields (source, slice, totalTokens, content) and reports mode/root', async () => {
		const fakeChat = {
			_: {
				workspaceRoot: '/tmp/fake-workspace',
			},
			searchIntentFactory: () => ({
				async *run() {
					yield {
						type: 'result',
						data: [
							{
								source: 'src/domain/app/LlimoApp.js',
								slice: [10, 25],
								totalTokens: 120,
								content: 'export class LlimoApp {}',
							},
						],
					}
				},
			}),
		}
		const cmd = new SearchCommand(fakeChat, { content: 'LlimoApp' })
		const { ret } = await drainGenerator(cmd.run())
		const finalMsg = String(ret?.data || '')
		assert.ok(finalMsg.includes('src/domain/app/LlimoApp.js'), finalMsg)
		assert.ok(finalMsg.includes('10-25') || finalMsg.includes('10..25'), finalMsg)
		assert.ok(finalMsg.includes('120'), finalMsg)
		assert.ok(finalMsg.includes('export class LlimoApp {}'), finalMsg)
		assert.ok(/vector/i.test(finalMsg), `Expected vector mode indicator: ${finalMsg}`)
		assert.ok(finalMsg.includes('/tmp/fake-workspace'), `Expected workspace root: ${finalMsg}`)
	})

	it('SearchCommand refuses silent recursive traversal of home directory (~)', async () => {
		const fakeChat = {
			_: { workspaceRoot: os.homedir(), homeDir: os.homedir() },
		}
		const cmd = new SearchCommand(fakeChat, { content: 'something\n~' })
		const { ret } = await drainGenerator(cmd.run())
		const finalMsg = String(ret?.data || '')
		assert.ok(/home|~/i.test(finalMsg), `Expected explicit warning about home dir: ${finalMsg}`)
	})

	it('truncateOutput applies head + tail truncation for long stdout/stderr', async () => {
		const { truncateOutput } = await import('../../../../src/utils/truncateOutput.js')
		const lines = Array.from({ length: 200 }, (_, i) => `line-${i + 1}`)
		const truncated = truncateOutput(lines.join('\n'), { headLines: 5, tailLines: 5, maxChars: 1000 })
		assert.ok(truncated.includes('line-1'), 'Must keep head')
		assert.ok(truncated.includes('line-5'), 'Must keep head end')
		assert.ok(truncated.includes('line-196'), 'Must keep tail start')
		assert.ok(truncated.includes('line-200'), 'Must keep tail')
		assert.ok(!truncated.includes('line-100'), 'Must omit middle')
		assert.ok(/omitted/i.test(truncated), 'Must indicate omitted lines/chars')
	})

	it('system.md clarifies @title is emitted on first reply even with read-only commands and exempt from @validate', async () => {
		const en = await readFile(path.resolve('data/en/system.md'), 'utf8')
		const uk = await readFile(path.resolve('data/uk/system.md'), 'utf8')
		assert.ok(en.includes('@title') && /validate/i.test(en) && /exempt|exclude|without/i.test(en))
		assert.ok(uk.includes('@title') && /validate/i.test(uk) && /без|не включ|окремо/i.test(uk))
	})
})
