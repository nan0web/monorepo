import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { ChatSessionModel } from '../../../../src/domain/app/ChatSessionModel.js'
import { StrictBoundaryInterpreter } from '../../../../src/utils/StrictBoundaryInterpreter.js'
import { formatValidationSummary, buildValidationCorrectionPrompt } from '../../../../src/domain/app/commands/ValidateCommand.js'

describe('Release v3.4.1 Contract', () => {
	it('parses inline boundary with hyphens and bare boundary @cmd block', () => {
		const inline = 'Update.---boundary:bin/check-package.sh---echo ok---boundary---'
		const r1 = StrictBoundaryInterpreter.parse(inline)
		assert.equal(r1.isValid, true)
		assert.equal(r1.files[0]?.filename, 'bin/check-package.sh')

		const bareCmd = 'Run cmd.---boundary---\n@get bin/check-package.sh\n---boundary---'
		const r2 = StrictBoundaryInterpreter.parse(bareCmd)
		assert.equal(r2.isValid, true)
		assert.equal(r2.files[0]?.filename, '@get')
		assert.equal(r2.files[0]?.content, 'bin/check-package.sh')
	})

	it('separates concise UI hallucination summary from full-response LLM correction prompt', () => {
		const report = { hallucinationRate: 1, missing: [], unexpected: ['bin/check-package.sh'] }
		const uiText = formatValidationSummary(report)
		assert.equal(uiText, 'Hallucination rate 100%\n- unexpected: bin/check-package.sh')
		assert.ok(!uiText.includes('Re-emit'))

		const llmPrompt = buildValidationCorrectionPrompt(report)
		assert.ok(llmPrompt.includes('---boundary:@validate---'))
		assert.ok(!llmPrompt.includes('ENTIRE response'))
	})

	it('resends prompt.md on --continue when last response has only @validate and no actionable blocks', async () => {
		const db = new DB()
		const localDb = new DB({
			predefined: [
				['.agent/strategy', { cascadeQueue: ['working-model'], skipValidate: true }],
				['current', { id: 'sess-1', date: '2026-05-28' }],
			],
		})
		const chatDb = new DB({
			predefined: [
				['sess-1/prompt.md', 'Follow @todo comments bin/check-package.sh'],
				['sess-1/response.md', '---boundary:@validate---\nbin/check-package.sh\n---boundary---'],
				['sess-1/messages.jsonl', []],
			],
		})
		const currentDb = new DB({ predefined: [
			['prompt.md', 'Follow @todo comments bin/check-package.sh'],
			['response.md', '---boundary:@validate---\nbin/check-package.sh\n---boundary---'],
			['messages.jsonl', []],
		] })
		db.mount('', localDb)
		db.mount('@local', localDb)
		db.mount('@chat', chatDb)
		db.mount('@current', currentDb)
		await db.connect()
		await localDb.connect()
		await chatDb.connect()
		await currentDb.connect()

		let askedInputBeforeStream = false
		let sentPrompt = ''
		const mockAi = {
			async streamText(_model, messages) {
				sentPrompt = messages.at(-1)?.content || ''
				return {
					textStream: (async function* () {
						yield '---boundary:out.txt---\ndone\n---boundary---'
					})(),
					usage: Promise.resolve({ promptTokens: 10, completionTokens: 5 }),
				}
			},
		}
		const mockOs = {
			async exists() { return false },
			async readFile() { return '' },
			async writeFile() {},
		}

		const model = new ChatSessionModel(
			{ id: 'sess-1', continue: true },
			{ db, ai: mockAi, os: /** @type {any} */ (mockOs), t: (k, v) => (v ? String(k).replace(/\{(\w+)\}/g, (_, a) => v[a]) : k) }
		)
		const gen = model.run()
		let nextVal
		while (true) {
			const { value, done } = await gen.next(nextVal)
			if (value?.type === 'ask') {
				if (value.field === 'input') {
					if (!sentPrompt) askedInputBeforeStream = true
					nextVal = { value: undefined, cancelled: true }
				} else {
					nextVal = { value: false, cancelled: false }
				}
			} else {
				nextVal = undefined
			}
			if (done) break
		}

		assert.equal(askedInputBeforeStream, false, 'Should resend prompt.md before asking for new input')
		assert.equal(sentPrompt, 'Follow @todo comments bin/check-package.sh')
	})
})
