import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PromptBuilder } from './PromptBuilder.js'
import { ChatSessionModel } from '../ChatSessionModel.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.resolve(__dirname, '../../../..')

function createMockDb(systemFiles) {
	return {
		async loadDocument() { return {} },
		async exists() { return false },
		async loadDocumentAs(_ext, uri) {
			return systemFiles[uri] || ''
		},
		async *readDir() {},
	}
}

describe('PromptBuilder system.md v3 contract', () => {
	const forbidden = ['nan.web', 'ModelAsApp', 't.yaml', 'node play/', 'Object.assign']

	it('enforces bilingual parity, neutrality, command sync, and token budgets', async () => {
		const en = await fs.readFile(path.join(appRoot, 'data/en/system.md'), 'utf8')
		const uk = await fs.readFile(path.join(appRoot, 'data/uk/system.md'), 'utf8')
		const db = createMockDb({
			'@data/en/system.md': en,
			'@data/uk/system.md': uk,
		})
		const builder = new PromptBuilder({ db, commands: ChatSessionModel.commands })

		const enPrompt = await builder.buildSystemPrompt('en')
		const ukPrompt = await builder.buildSystemPrompt('uk')

		for (const [locale, prompt] of [['en', enPrompt], ['uk', ukPrompt]]) {
			assert.ok(!/<!--[^>]+-->/.test(prompt), `${locale}: unresolved placeholder found`)
			for (const banned of forbidden) {
				assert.ok(!prompt.includes(banned), `${locale}: forbidden token "${banned}" found`)
			}
			for (const Cmd of ChatSessionModel.commands) {
				assert.ok(prompt.includes(`@${Cmd.alias}`), `${locale}: missing @${Cmd.alias} in TOOLS_MD`)
			}
			assert.ok(prompt.includes('<<<<<<< SEARCH'), `${locale}: missing SEARCH/REPLACE docs`)
			assert.ok(prompt.includes('---boundary:@ls---'), `${locale}: missing @ls boundary example`)
			assert.ok(prompt.includes('---boundary:@validate---'), `${locale}: missing @validate docs`)
			assert.ok(prompt.includes('startLine:lineCount'), `${locale}: missing line-range docs`)
		}

		const enTokens = Math.ceil(enPrompt.length / 3.5)
		const ukTokens = Math.ceil(ukPrompt.length / 3)
		assert.ok(enTokens <= 1000, `en prompt token budget exceeded: ${enTokens}`)
		assert.ok(ukTokens <= 2000, `uk prompt token budget exceeded: ${ukTokens}`)
	})

	it('loads workflows lazily only when requested via workflow or pipeline flag', async () => {
		const db = createMockDb({
			'@data/uk/system.md': 'SYS\n<!--WORKFLOWS_INDEX-->',
			'@data/uk/workflows/nan0web.md': 'NAN0WEB_BODY',
			'@data/uk/workflows/code-style.md': 'STYLE_BODY',
		})
		const builder = new PromptBuilder({ db, commands: [] })

		const compact = await builder.buildSystemPrompt('uk', { input: 'check src' })
		assert.ok(!compact.includes('NAN0WEB_BODY'))
		assert.ok(!compact.includes('STYLE_BODY'))

		const explicit = await builder.buildSystemPrompt('uk', { workflow: ['code-style.md'] })
		assert.ok(explicit.includes('STYLE_BODY'))
		assert.ok(!explicit.includes('NAN0WEB_BODY'))

		const piped = await builder.buildSystemPrompt('uk', { pipeline: true })
		assert.ok(piped.includes('NAN0WEB_BODY'))
		assert.ok(piped.includes('STYLE_BODY'))
	})
})
