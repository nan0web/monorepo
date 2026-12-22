import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { normalizeTargetName } from '../../../../src/domain/app/commands/ValidateCommand.js'
import { PromptBuilder } from '../../../../src/domain/app/chat/PromptBuilder.js'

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
		const db = new DB({
			predefined: [
				['package.json', { name: '@nan0web/demo' }],
				['@data/uk/system.md', 'SYS\n<!--WORKFLOWS_INDEX-->\n<!--TOOLS_MD-->'],
				['@data/uk/workflows/nan0web.md', 'FULL NAN0WEB WORKFLOW CONTENT'],
				['@data/uk/workflows/pipeline-no4-adapter.md', 'FULL PIPELINE ADAPTER CONTENT'],
			],
		})
		await db.connect()

		const builder = new PromptBuilder({ db, commands: [] })
		const prompt = await builder.buildSystemPrompt('uk', { input: 'check bin/check-package.sh' })
		assert.ok(!prompt.includes('FULL NAN0WEB WORKFLOW CONTENT'), 'should not eager-load nan0web workflow')
		assert.ok(!prompt.includes('FULL PIPELINE ADAPTER CONTENT'), 'should not eager-load pipeline workflows')
		assert.ok(prompt.includes('nan0web.md'), 'should still keep workflow in compact index')
	})
})
