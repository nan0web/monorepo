import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { AiStrategyModel } from '../../../../src/domain/strategy/AiStrategyModel.js'
import * as ValidateModule from '../../../../src/domain/app/commands/ValidateCommand.js'
import { InputPacker } from '../../../../src/domain/app/chat/InputPacker.js'
import { PromptBuilder } from '../../../../src/domain/app/chat/PromptBuilder.js'
import { processInput } from '../../../../src/domain/app/chat/SessionStreamLoop.js'
import { GetCommand } from '../../../../src/domain/app/commands/GetCommand.js'
import { LsCommand } from '../../../../src/domain/app/commands/LsCommand.js'
import { SearchCommand } from '../../../../src/domain/app/commands/SearchCommand.js'
import { HelpCommand } from '../../../../src/domain/app/commands/HelpCommand.js'
import { WorkflowCommand } from '../../../../src/domain/app/commands/WorkflowCommand.js'

const t = (tpl, vars = {}) => String(tpl).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))

async function drain(gen) {
	while (true) {
		const step = await gen.next()
		if (step.done) return step.value
	}
}

function createFakeChat(overrides = {}) {
	const files = new Map([['src/app.js', 'export const ok = true\n']])
	const savedDocs = new Map()
	const savedFiles = new Map()
	const db = new DB()
	db.loadDocument = async (key) => savedDocs.get(key) ?? null
	db.saveDocument = async (key, val) => { savedDocs.set(key, val); return true }
	db.saveFile = async (key, val) => { savedFiles.set(key, val); return true }
	db.writeDocument = async (key, val) => { savedDocs.set(key, val); return true }
	db.loadDocumentAs = async (_ext, key) => (key === '@data/uk/workflows/code-style.md' ? '# Code Style\n' : '')
	db.readDir = async function* () {}

	const os = {
		exists: async (p) => files.has(p),
		readFile: async (p) => files.get(p) ?? '',
		executeCommand: async () => ({ code: 0, stdout: '', stderr: '' }),
	}

	const session = {
		constructor: {
			UI: {
				loading_workflow: 'loading {name}',
				workflow_loaded: 'loaded {name}',
				workflow_not_found: 'not found {name}',
			},
		},
		id: 'sess-350',
		input: '',
		model: 'mock@test',
		injectedFiles: new Map(),
		commandsRegistry: new Map([['get', GetCommand], ['ls', LsCommand], ['help', HelpCommand]]),
		_currentDb: db,
		_: { db, ai: null, os, t },
		logTrace: async () => {},
		packInput: async (text) => text,
		buildSystemPrompt: async () => 'System prompt',
		resolvePaths: async (p) => (files.has(p) ? [{ path: p, isDb: false }] : []),
		loadWorkflow: async (name) => (name === 'code-style.md' ? '# Code Style\n' : ''),
		...overrides,
	}
	return { session, db, savedDocs, savedFiles, os }
}

describe('Release v3.5.0 contract specs — symmetric boundary protocol & deferred @validate', () => {
	describe('1. Deferred @validate formatting & strategy default', () => {
		it('formats compact validation note with missing and unexpected lists', () => {
			assert.equal(typeof ValidateModule.formatValidationNote, 'function')
			const note = ValidateModule.formatValidationNote({
				hallucinationRate: 1,
				missing: ['@get', '@ls'],
				unexpected: ['@bash'],
			})
			assert.equal(note, 'missing: @get, @ls\nunexpected: @bash')
		})

		it('defaults AiStrategyModel.hallucinationAction to "defer"', () => {
			const model = new AiStrategyModel()
			assert.equal(model.hallucinationAction, 'defer')
			assert.equal(AiStrategyModel.hallucinationAction.default, 'defer')
		})

		it('keeps legacy retry_then_fallback policy configurable in AiStrategyModel', () => {
			const model = new AiStrategyModel({ hallucinationAction: 'retry_then_fallback' })
			assert.equal(model.hallucinationAction, 'retry_then_fallback')
		})

		it('defers @validate mismatch instead of auto-retrying, then prepends ---boundary:@validate--- before ---boundary:user--- on next send', async () => {
			const recordedCalls = []
			const responses = [
				'---boundary:@validate---\n@get\n@ls\n---boundary---',
				'---boundary:@validate---\n@answer\n---boundary---\n---boundary:@answer---\nDone.\n---boundary---',
			]
			const ai = {
				findModel: () => ({ id: 'mock', provider: 'test', context_length: 65000 }),
				streamText: async (_model, messages) => {
					recordedCalls.push(messages)
					const text = responses.shift() || ''
					return {
						textStream: (async function* () { yield text })(),
						usage: Promise.resolve({ promptTokens: 10, completionTokens: 10 }),
					}
				},
			}
			const { session } = createFakeChat({ input: 'First prompt' })
			session._.ai = ai
			const ctx = { messages: [], extraSystemMessages: [], agentIterations: 0 }
			const UI = {
				errorNoDb: 'no db',
				errorNoChatDb: 'no chat db',
				packing_input: 'packing',
				injected_files_summary: 'injected',
				no_strategic_cascade: 'no cascade',
				refreshing_models: 'refresh',
				building_prompt: 'building',
				skipping_model_context_overflow: 'overflow',
				prompt_details: 'details',
				trying_model: 'trying',
				streaming: 'streaming',
				streaming_finished: 'done',
				metrics_summary: 'metrics',
				model_failed: 'failed',
			}

			// Turn 1: model emits @validate with @get/@ls but omits the actual blocks
			await drain(processInput(session, ctx, UI, {}))
			assert.equal(recordedCalls.length, 1, 'must NOT trigger an immediate automatic retry')
			assert.ok(ctx.pendingValidationNote, 'must store validation mismatch note for the next user turn')
			assert.match(ctx.pendingValidationNote, /missing: @get, @ls/)

			// Turn 2: next user message carries the deferred @validate block before user block
			session.input = 'Second prompt'
			await drain(processInput(session, ctx, UI, {}))
			assert.equal(recordedCalls.length, 2)
			const lastUserMsg = recordedCalls[1][recordedCalls[1].length - 1].content
			assert.match(
				lastUserMsg,
				/---boundary:@validate---\nmissing: @get, @ls\n---boundary---\n---boundary:user---\nSecond prompt\n---boundary---/
			)
			assert.equal(ctx.pendingValidationNote, null, 'must clear deferred note after sending it')
		})
	})

	describe('2. InputPacker outputs boundary blocks instead of Markdown headings', () => {
		it('packInput wraps positional files in ---boundary:<path>--- without #### headings or code fences', async () => {
			const files = new Map([['src/a.js', 'const a = 1']])
			const packer = new InputPacker({
				os: { exists: async (p) => files.has(p), readFile: async (p) => files.get(p) },
				positionals: ['src/a.js'],
			})
			const packed = await packer.packInput('Review this file')
			assert.ok(packed.includes('---boundary:src/a.js---\nconst a = 1\n---boundary---'))
			assert.ok(!packed.includes('#### ['))
			assert.ok(!packed.includes('```js'))
		})

		it('packStrictFiles wraps matched files in ---boundary:<path>---', async () => {
			const files = new Map([['src/b.js', 'export const b = 2']])
			const packer = new InputPacker({
				os: { exists: async (p) => files.has(p), readFile: async (p) => files.get(p) },
			})
			const { text, missing } = await packer.packStrictFiles(['src/b.js'])
			assert.deepEqual(missing, [])
			assert.equal(text, '---boundary:src/b.js---\nexport const b = 2\n---boundary---')
		})

		it('expandChecklistLine wraps resolved file content in ---boundary:<path>---', async () => {
			const files = new Map([['src/c.js', 'export const c = 3']])
			const packer = new InputPacker({
				os: { exists: async (p) => files.has(p), readFile: async (p) => files.get(p) },
			})
			const lines = await packer.expandChecklistLine('- [File C](src/c.js)', new Set())
			assert.equal(lines.join('\n'), '---boundary:src/c.js---\nexport const c = 3\n---boundary---')
		})
	})

	describe('3. Workflows use ---boundary:@data/<locale>/workflows/<name>---', () => {
		it('PromptBuilder wraps loaded workflows with @data/<locale>/workflows/<name> boundary', async () => {
			const db = new DB()
			db.loadDocumentAs = async (_ext, key) => {
				if (key === '@data/uk/system.md') return 'SYS'
				if (key === '@data/uk/workflows/code-style.md') return 'Use tabs.'
				return ''
			}
			db.stat = async (key) => ({ exists: key === '@data/uk/workflows/code-style.md', isFile: true })
			db.readDir = async function* () {}
			const builder = new PromptBuilder({ db })
			const prompt = await builder.buildSystemPrompt('uk', { workflow: ['code-style.md'] })
			assert.ok(prompt.includes('---boundary:@data/uk/workflows/code-style.md---\nUse tabs.\n---boundary---'))
			assert.ok(!prompt.includes('## Specific Workflows'))
			assert.ok(!prompt.includes('### Workflow:'))
		})

		it('WorkflowCommand wraps loaded workflow content with @data/<locale>/workflows/<name> boundary', async () => {
			const { session } = createFakeChat()
			session.locale = 'uk'
			const cmd = new WorkflowCommand(/** @type {any} */ (session), /** @type {any} */ ({ filename: '@workflow', content: 'code-style.md' }))
			const res = await drain(cmd.run())
			assert.equal(res.data.length, 1)
			assert.equal(
				res.data[0].content,
				'---boundary:@data/uk/workflows/code-style.md---\n# Code Style\n\n---boundary---'
			)
		})
	})

	describe('4. Agent commands return ---boundary:@<alias>--- blocks', () => {
		it('GetCommand returns output wrapped in ---boundary:@get---', async () => {
			const { session } = createFakeChat()
			const cmd = new GetCommand(/** @type {any} */ (session), /** @type {any} */ ({ filename: '@get', content: 'src/app.js' }))
			const res = await drain(cmd.run())
			assert.ok(res.data.startsWith('---boundary:@get---\n'))
			assert.ok(res.data.trimEnd().endsWith('\n---boundary---'))
			assert.ok(!res.data.includes('### Command:'))
		})

		it('LsCommand returns output wrapped in ---boundary:@ls---', async () => {
			const { session } = createFakeChat()
			const cmd = new LsCommand(/** @type {any} */ (session), /** @type {any} */ ({ filename: '@ls', content: 'nonexistent-dir' }))
			const res = await drain(cmd.run())
			assert.ok(res.data.startsWith('---boundary:@ls---\n'))
			assert.ok(res.data.trimEnd().endsWith('\n---boundary---'))
			assert.ok(!res.data.includes('### Command:'))
		})

		it('SearchCommand returns output wrapped in ---boundary:@search---', async () => {
			const { session } = createFakeChat()
			const cmd = new SearchCommand(/** @type {any} */ (session), /** @type {any} */ ({ filename: '@search', content: '' }))
			const res = await drain(cmd.run())
			assert.ok(res.data.startsWith('---boundary:@search---\n'))
			assert.ok(res.data.trimEnd().endsWith('\n---boundary---'))
			assert.ok(!res.data.includes('### Command:'))
		})

		it('HelpCommand returns output wrapped in ---boundary:@help---', async () => {
			const { session } = createFakeChat()
			const cmd = new HelpCommand(/** @type {any} */ (session), /** @type {any} */ ({ filename: '@help', content: 'get' }))
			const res = await drain(cmd.run())
			assert.ok(res.data.startsWith('---boundary:@help---\n'))
			assert.ok(res.data.trimEnd().endsWith('\n---boundary---'))
			assert.ok(!res.data.includes('### Command:'))
		})
	})

	describe('5. Dual language options (--llm-lang / --lang) & updated system.md', () => {
		it('ChatSessionModel defines llmLang (default "en") and lang (from env LOCALE/LC_ALL/LANG)', async () => {
			const { ChatSessionModel } = await import('../../../../src/domain/app/ChatSessionModel.js')
			assert.equal(ChatSessionModel.llmLang.default, 'en')
			assert.equal(typeof ChatSessionModel.lang.default, 'function')
			const session = new ChatSessionModel({ llmLang: 'uk', lang: 'en' })
			assert.equal(session.llmLang, 'uk')
			assert.equal(session.lang, 'en')
		})

		it('PromptBuilder.resolveSystemLocale parses LOCALE, LC_ALL, LANG with fallback', () => {
			assert.equal(typeof PromptBuilder.resolveSystemLocale, 'function')
			assert.equal(PromptBuilder.resolveSystemLocale({ LOCALE: 'uk_UA.UTF-8' }), 'uk')
			assert.equal(PromptBuilder.resolveSystemLocale({ LC_ALL: 'en_US.UTF-8' }), 'en')
			assert.equal(PromptBuilder.resolveSystemLocale({ LANG: 'uk.UTF-8' }), 'uk')
			assert.equal(PromptBuilder.resolveSystemLocale({}), 'en')
		})

		it('PromptBuilder loads system.md using llmLang and injects userLang into <!--USER_LANG-->', async () => {
			const db = new DB()
			db.loadDocumentAs = async (_ext, key) => {
				if (key === '@data/en/system.md') return 'EN SYS. Write @title and @error reasons in <!--USER_LANG-->.'
				if (key === '@data/uk/system.md') return 'UK SYS. Пиши @title і @error мовою <!--USER_LANG-->.'
				return ''
			}
			db.readDir = async function* () {}
			const builder = new PromptBuilder({ db })
			const enPrompt = await builder.buildSystemPrompt('en', { userLang: 'uk' })
			assert.ok(enPrompt.startsWith('EN SYS.'))
			assert.ok(enPrompt.includes('in uk.'))
			const ukPrompt = await builder.buildSystemPrompt('uk', { userLang: 'en' })
			assert.ok(ukPrompt.startsWith('UK SYS.'))
			assert.ok(ukPrompt.includes('мовою en.'))
		})

		it('data/en/system.md and data/uk/system.md document user language rule and deferred boundary format', async () => {
			const fs = await import('node:fs/promises')
			const path = await import('node:path')
			const appRoot = path.resolve(import.meta.dirname, '../../../../')
			const en = await fs.readFile(path.join(appRoot, 'data/en/system.md'), 'utf8')
			const uk = await fs.readFile(path.join(appRoot, 'data/uk/system.md'), 'utf8')
			assert.ok(en.includes('@title') && en.includes('@error') && en.includes('<!--USER_LANG-->'))
			assert.ok(uk.includes('@title') && uk.includes('@error') && uk.includes('<!--USER_LANG-->'))
			assert.ok(en.includes('---boundary:@validate---'))
			assert.ok(uk.includes('---boundary:@validate---'))
			assert.ok(en.includes('---boundary:user---'))
			assert.ok(uk.includes('---boundary:user---'))
		})
	})
})
