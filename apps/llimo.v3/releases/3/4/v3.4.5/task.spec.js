import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { normalizeTargetName } from '../../../../src/domain/app/commands/ValidateCommand.js'
import { PromptBuilder } from '../../../../src/domain/app/chat/PromptBuilder.js'
import { LlimoApp, aggregateLocalStats, resolvePrivacyScore } from '../../../../src/domain/app/LlimoApp.js'

describe('Release v3.4.5 Contract', () => {
	it('normalizes command arguments inside @validate to bare command alias', () => {
		assert.equal(normalizeTargetName('@ls bin'), '@ls')
		assert.equal(normalizeTargetName('@get src/app.js'), '@get')
		assert.equal(normalizeTargetName('@search foo bar'), '@search')
		assert.equal(normalizeTargetName('src/app.js:10:5'), 'src/app.js')
	})

	it('includes explicit command boundary example and @validate rule in uk/en system.md', async () => {
		const fs = await import('node:fs/promises')
		for (const locale of ['uk', 'en']) {
			const md = await fs.readFile(`data/${locale}/system.md`, 'utf8')
			assert.ok(md.includes('---boundary:@ls---'), `${locale}/system.md should show ---boundary:@ls--- example`)
			assert.ok(/@ls\b/.test(md) && /@validate/.test(md), `${locale}/system.md should document @validate with command alias`)
		}
	})

	it('keeps default PromptBuilder prompt compact without auto-loading pipeline workflows', async () => {
		const dataDb = new DB({
			predefined: [
				['uk/system.md', 'SYS\n<!--WORKFLOWS_INDEX-->\n<!--TOOLS_MD-->'],
				['uk/workflows/nan0web.md', 'FULL NAN0WEB WORKFLOW CONTENT'],
				['uk/workflows/pipeline-no4-adapter.md', 'FULL PIPELINE ADAPTER CONTENT'],
			],
		})
		const db = new DB({ predefined: [['package.json', { name: '@nan0web/demo' }]] })
		db.mount('@data', dataDb)
		await db.connect()
		await dataDb.connect()

		const builder = new PromptBuilder({ db, commands: [] })
		const prompt = await builder.buildSystemPrompt('uk', { input: 'check bin/check-package.sh' })
		assert.ok(!prompt.includes('FULL NAN0WEB WORKFLOW CONTENT'), 'should not eager-load nan0web workflow')
		assert.ok(!prompt.includes('FULL PIPELINE ADAPTER CONTENT'), 'should not eager-load pipeline workflows')
		assert.ok(prompt.includes('nan0web.md'), 'should still keep workflow in compact index')
	})

	it('loads workflows when requested explicitly or with pipeline flag', async () => {
		const dataDb = new DB({
			predefined: [
				['uk/system.md', 'SYS\n<!--WORKFLOWS_INDEX-->'],
				['uk/workflows/nan0web.md', 'FULL NAN0WEB WORKFLOW CONTENT'],
				['uk/workflows/code-style.md', 'FULL STYLE CONTENT'],
			],
		})
		const db = new DB({ predefined: [['package.json', { name: '@nan0web/demo' }]] })
		db.mount('@data', dataDb)
		await db.connect()
		await dataDb.connect()

		const builder = new PromptBuilder({ db, commands: [] })
		const byWorkflow = await builder.buildSystemPrompt('uk', { workflow: ['code-style.md'] })
		assert.ok(byWorkflow.includes('FULL STYLE CONTENT'))
		assert.ok(!byWorkflow.includes('FULL NAN0WEB WORKFLOW CONTENT'))

		const byPipeline = await builder.buildSystemPrompt('uk', { pipeline: true })
		assert.ok(byPipeline.includes('FULL NAN0WEB WORKFLOW CONTENT'))
	})

	it('enriches models table and json output with LOCAL stats and PRIV (0-10) score', async () => {
		assert.equal(resolvePrivacyScore('ollama'), 10)
		assert.equal(resolvePrivacyScore('local'), 10)
		assert.equal(resolvePrivacyScore('hetzner'), 9)
		assert.ok(resolvePrivacyScore('openrouter') >= 0 && resolvePrivacyScore('openrouter') < 9)

		const stats = aggregateLocalStats([
			{ modelId: 'qwen-test', provider: 'hetzner', inputTokens: 100, outputTokens: 50, speed: 30, hallucinationRate: 0.25, cost: 0.01 },
			{ modelId: 'qwen-test', provider: 'hetzner', inputTokens: 50, outputTokens: 50, speed: 50, hallucinationRate: 0, cost: 0.02 },
		])
		assert.equal(stats.get('qwen-test@hetzner')?.calls, 2)
		assert.deepEqual(stats.get('qwen-test@hetzner')?.total, { input: 150, output: 100, cached: 0 })

		const fs = await import('node:fs/promises')
		const os = await import('node:os')
		const path = await import('node:path')
		const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'llimo-v345-'))
		try {
			await fs.writeFile(
				path.join(tmpDir, 'stats.jsonl'),
				JSON.stringify({ modelId: 'qwen-test', provider: 'hetzner', inputTokens: 100, outputTokens: 20, speed: 40, hallucinationRate: 0, cost: 0.001 }) + '\n',
				'utf8'
			)
			const db = new DB()
			await db.connect()
			const ai = {
				getModelsMap() {
					return new Map([
						['qwen-test@hetzner', { id: 'qwen-test', provider: 'hetzner', context_length: 32000 }],
						['local-m@ollama', { id: 'local-m', provider: 'ollama', context_length: 16000 }],
					])
				},
				async refreshModels() {},
			}
			const app = new LlimoApp({ command: 'models' }, { db, ai, t: (k) => k, statsBaseDir: tmpDir })
			// @ts-ignore — simulate ModelsModel subcommand
			app.command = new (LlimoApp.command.options[1])({ format: 'table' }, { db, ai, t: (k) => k })
			const events = []
			for await (const intent of app.run()) events.push(intent)
			const table = events.find((e) => e.type === 'render' && e.component === 'Table')
			assert.ok(table, 'expected Table render intent')
			assert.ok(table.props.columns.includes('LOCAL'))
			assert.ok(table.props.columns.includes('PRIV'))
			const hz = table.props.data.find((r) => r.MODEL === 'qwen-test')
			const ol = table.props.data.find((r) => r.MODEL === 'local-m')
			assert.equal(hz.LOCAL, '1c/0%')
			assert.equal(hz.PRIV, '9')
			assert.equal(ol.LOCAL, '-')
			assert.equal(ol.PRIV, '10')
		} finally {
			await fs.rm(tmpDir, { recursive: true, force: true })
		}
	})
})
