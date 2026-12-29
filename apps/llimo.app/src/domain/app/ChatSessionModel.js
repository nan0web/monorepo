import { randomUUID } from 'node:crypto'
import { show, ask, result, ModelAsApp } from '@nan0web/ui'
import DBFS from '@nan0web/db-fs'
import { AiModelAsApp } from './AiModelAsApp.js'
import { AiStrategyModel } from '../strategy/AiStrategyModel.js'
import { StrictBoundaryInterpreter } from '../../utils/StrictBoundaryInterpreter.js'
import { Command, GetCommand, LsCommand, SearchCommand, WorkflowCommand, ValidateCommand, HelpCommand } from './commands/index.js'
import { PromptBuilder } from './chat/PromptBuilder.js'
import { InputPacker } from './chat/InputPacker.js'
import { TestRunner } from './chat/TestRunner.js'
import { applyPatch as applyDiffPatch, processFileChanges } from './chat/FileChangeProcessor.js'
import { processInput, processRequests, loadSessionHistory, logTrace, formatSessionSummary } from './chat/SessionStreamLoop.js'
import { resolveContinueState } from './chat/SessionContinue.js'
import { MESSAGE_SLICE_HELP } from './chat/MessageSlice.js'
import { resolveChatHistorySubcommand } from './chat/ChatHistoryCommands.js'
import { isGlobPattern } from './chat/InputPacker.js'

const looksLikeFilePath = (v) => { const s = String(v || '').trim(); return Boolean(s && !s.includes('\n') && (s.startsWith('@') || s.includes('/') || s.includes('\\') || /\.[a-z0-9]{1,10}$/i.test(s) || isGlobPattern(s))) }

/**
 * ChatSessionModel — thin OLMUI orchestrator delegating to chat/* modules.
 */
const normalizeSessionData = (data) => {
	if (!data || typeof data !== 'object') return data
	const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
	return { ...data, date: data.date || today, ...(data.prompt ? { input: String(data.prompt) } : {}) }
}

export class ChatSessionModel extends AiModelAsApp {
	static alias = 'chat'
	static commands = [GetCommand, LsCommand, SearchCommand, WorkflowCommand, ValidateCommand, HelpCommand]
	static UI = {
		welcome: 'LLiMo Chat Session: {id} ({date})',
		welcome_continue: 'LLiMo Chat Session (continue): {id} ({date})',
		errorNoAi: 'AI engine not injected',
		errorNoDb: 'DB not injected',
		errorNoChatDb: 'Chat DB not injected',
		errorSavingMeta: 'Error saving meta',
		confirm_execute_command: 'Do you want to execute command: {command}?',
		confirm_save_files: 'Do you want to save the modified files?',
		files_to_save: 'Files to save:',
		no_strategic_cascade: 'All models in the strategic cascade queue failed.',
		continue_loading: 'Continuing from session: {id}',
		continue_replay: 'Replaying response from previous session...',
		continue_healing: 'Previous response had format error. Requesting model to reformat...',
		continue_resend: 'Re-sending last prompt to model...',
		continue_no_session: 'No previous session found to continue.',
		continue_no_messages: 'No messages found in session.',
		continue_from_message: 'Continuing from message #{index} ({role}): {preview}',
		select_message_help: 'Select message to continue from:',
		invalid_from_index: 'Invalid --from {from}. Available messages: 1..{max}.',
		trying_model: '{modelId}',
		model_failed: 'Model {modelId} failed: {error}',
		file_changes_discarded: 'File changes discarded.',
		saved_file: 'Saved file: {filename}',
		syntax_error: 'Syntax error in file {filename}: {error}',
		files_not_saved: '{count} file(s) with errors were not saved',
		loading_workflow: 'Loading workflow: {name}',
		workflow_loaded: 'Workflow loaded: {name}',
		workflow_not_found: 'Workflow not found: {name}',
		executing_command: 'Executing command: {command}...',
		command_succeeded: 'Command succeeded: {output}',
		command_failed: 'Command failed with code {code}:\n{output}',
		skipped_command: 'Skipped execution of command: {command}',
		executing_test_suite: 'Executing test suite...',
		tests_passed: 'Tests passed: {output}',
		tests_failed: 'Tests failed: {output}',
		running_linter: 'Running linter/formatter...',
		lint_passed: 'Lint passed: {output}',
		lint_failed: 'Lint failed: {output}',
		running_validator: 'Running project validator...',
		validator_passed: 'Project validator passed: {output}',
		validator_failed: 'Project validator failed: {output}',
		streaming: 'Streaming...',
		streaming_finished: 'Streaming finished',
		packing_input: 'Packing messages...',
		refreshing_models: 'Refreshing models info...',
		building_prompt: 'Packing system instructions...',
		injected_files_summary: 'Injected {count} files into context ({bytes})',
		session_logs_saved: 'Session logs saved: {path}',
		file_not_found: 'Файл не знайдено: {paths}',
		prompt_details: 'Prompt: {bytes} bytes (~{tokens}T)',
		metrics_summary: 'Prompt {promptTokens}T | Completion {completionTokens}T | Cache {cacheTokens} | {speedPrompt} / {speedCompletion}T/s | {duration}s | ${cost}',
		skipping_model_context_overflow: 'Skipping model {modelId}: estimated prompt tokens ({estimatedTokens}) exceeds model context limit ({contextLimit})',
		run_tests_option: 'Run tests (pnpm test)',
		run_lint_option: 'Run linter/formatter check (npm run lint)',
		run_validate_option: 'Run project validators (pnpm test:validate)',
		continue_session_option: 'Continue chat session',
		verification_help: 'Select post-generation verification action:',
		auto_verify_running: 'Auto-verify: running tests...',
		auto_verify_passed: 'Auto-verify: tests passed on attempt {attempt}/{max}',
		auto_verify_failed: 'Auto-verify: tests failed (attempt {attempt}/{max}) with {failCount} error(s). Sending errors back to model.',
		auto_verify_exhausted: 'Auto-verify: maximum retries ({max}) exhausted. Manual intervention required.',
		auto_verify_progress: 'Progress detected: failures decreased from {prev} to {curr}. Extending retries.',
		auto_verify_degradation: 'TDD degradation or stagnation: failures did not decrease (previous: {prev}, current: {curr}, degradation count: {degradationCount}/{maxDegradations}).',
		auto_verify_switching_model: 'Switching active model in strategic cascade queue to: {modelId}',
		auto_verify_aborted_degradation: 'TDD healing aborted due to continuous degradation/stagnation.',
		auto_verify_prompt: 'Previous test run failed (attempt {attempt}/{max}):\n```\n{errors}\n```\nPlease fix the code based on the error output above.',
		llmErrorFormatValidation: 'Your previous response failed format validation: {error}.\n\nPlease reformat your ENTIRE response using the strict boundary format. Every file must be wrapped in boundary blockes:\n---boundary:filename---\n ...\n ---boundary---\n Do NOT use markdown code blocks for files tool, only use markdown when it is a file content you need to response with.',
	}

	static id = { help: 'Unique identifier for the chat session', default: null, type: 'string' }
	static date = { help: 'Date of chat', default: null, type: Date }
	static input = { help: 'Initial input prompt or path to file', default: '', type: 'text', positional: true }
	static prompt = { help: 'Explicit text prompt', alias: 'p', default: '', type: 'string' }
	static model = { help: 'AI model override for the session', default: '' }
	static llmLang = { help: 'Language for system prompt sent to LLM (en | uk)', default: 'en', type: 'string' }
	static lang = { help: 'User language for UI, @title, @error and workflows (defaults to LOCALE/LC_ALL/LANG)', default: () => PromptBuilder.resolveSystemLocale(typeof process !== 'undefined' ? process.env : {}), type: 'string' }
	static logsPath = { help: 'Absolute path to the directory hosting the chat artifacts', default: '' }
	static status = { help: 'Current status of the execution: active, ok, failed', default: 'active' }
	static communication = { help: 'Communication format: boundary', default: 'boundary' }
	static workflow = { help: 'Specific workflows to load', alias: 'w', multiple: true, type: 'string', default: () => [] }
	static autoVerify = { help: 'Automatically run tests after file save and retry on failure', alias: 'a', type: 'boolean', default: false }
	static maxRetries = { help: 'Maximum number of auto-verify retry cycles', type: 'number', default: 3 }
	static continue = { help: 'Continue from previous failed/interrupted session', alias: 'c', type: 'boolean', default: false }
	static from = { help: 'Continue session from message number (1-based)', alias: 'f', type: 'number', default: 0 }
	static messages = { help: 'List messages in session and select where to continue from', alias: 'm', type: 'boolean', default: false }
	static msg = { help: MESSAGE_SLICE_HELP, default: '', type: 'string' }
	static out = { help: 'Output file path for chat export', default: '', type: 'string' }
	static format = { help: 'Output format: md or txt', default: '', type: 'string' }
	static all = { help: 'Apply action to all sessions', type: 'boolean', default: false }
	static verbose = { help: 'Show session logs path and verbose details', alias: 'v', type: 'boolean', default: true }
	static refreshModels = { help: 'Force refresh models cache from remote providers', type: 'boolean', default: false }

	/**
	 * @param {Partial<ChatSessionModel> | Record<string, any>} [data]
	 * @param {Partial<import('./AiModelAsApp.js').AiModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(normalizeSessionData(data), options)
		/** @type {boolean} Force refresh models cache */ this.refreshModels
		/** @type {Array<typeof Command>} Available chat commands */ this.commands
		/** @type {string | null} Unique identifier for the chat session */ this.id
		/** @type {Date | string | null} Date of chat */ this.date
		/** @type {string} Initial input prompt or path to file */ this.input
		/** @type {string} Explicit text prompt */ this.prompt
		/** @type {string} AI model override for the session */ this.model
		/** @type {string} Language for system prompt sent to LLM */ this.llmLang
		/** @type {string} User language for UI, @title, @error and workflows */ this.lang
		/** @type {string} Absolute path to the directory hosting the chat artifacts */ this.logsPath
		/** @type {string} Current status of the execution */ this.status
		/** @type {string} Communication format */ this.communication
		/** @type {string[]} Specific workflows to load */ this.workflow
		/** @type {boolean} Automatically run tests after file save and retry on failure */ this.autoVerify
		/** @type {number} Maximum number of auto-verify retry cycles */ this.maxRetries
		/** @type {boolean} Continue from previous failed or interrupted session */ this.continue
		/** @type {number} Continue session from message number */ this.from
		/** @type {boolean} List messages in session and select where to continue from */ this.messages
		/** @type {string} Message slice filter */ this.msg
		/** @type {string} Output file path for chat export */ this.out
		/** @type {string} Output format (md or txt) */ this.format
		/** @type {boolean} Apply action to all sessions */ this.all
		/** @type {boolean} Show session logs path and verbose details */ this.verbose
		/** @type {Map<string, number>} Injected files and their byte sizes */ this.injectedFiles = new Map()
		/** @type {Map<string, typeof Command>} Registered chat boundary commands */ this.commandsRegistry = new Map()
		for (const cmd of ChatSessionModel.commands) this.commandsRegistry.set(cmd.alias, cmd)
		this.statsBaseDir = /** @type {any} */ (options).statsBaseDir
		this.savedFiles = []
		this._currentModelIndex = 0
		this._previousFailCount = Infinity
		this._degradationCount = 0
		this._tddAttempts = 0
		this._promptBuilder = new PromptBuilder({ ...this._, commands: ChatSessionModel.commands })
		this._inputPacker = new InputPacker({ db: this._.db, os: this._.os, positionals: this._positionals, injectedFiles: this.injectedFiles })
		this._testRunner = new TestRunner({ db: this._.db, os: this._.os, positionals: this._positionals })
		this._explicitPrompt = Boolean(this.prompt)
		const h = resolveChatHistorySubcommand({ input: this.input, _positionals: this._positionals, msg: this.msg, out: this.out, format: this.format, all: this.all })
		this._historyCommand = h ? new h.Model(h.subData, options) : null
	}

	buildSystemPrompt(locale = this.llmLang || 'en') { return this._promptBuilder.buildSystemPrompt(locale, { input: this.input, workflow: this.workflow, userLang: this.lang || 'uk' }) }
	loadWorkflow(name, locale = this.lang || 'uk') { return this._promptBuilder.loadWorkflow(name, locale) }
	getPlatformRegistry() { return this._promptBuilder.getPlatformRegistry() }
	resolvePaths(relativePath) { return this._inputPacker.resolvePaths(relativePath) }
	packInput(input) { this._inputPacker.positionals = this._positionals; return this._inputPacker.packInput(input) }
	formatOneLineSummary(text) { return this._testRunner.formatOneLineSummary(text) }
	runShortestPathTests(files) { this._testRunner.positionals = this._positionals; return this._testRunner.runShortestPathTests(files) }
	getCorrespondingTestFiles(files) { return this._testRunner.getCorrespondingTestFiles(files) }
	detectTestRunner() { return this._testRunner.detectTestRunner() }
	runTestFile(runner, file) { return this._testRunner.runTestFile(runner, file) }
	countFailures(output) { return this._testRunner.countFailures(output) }
	extractErrors(output) { return this._testRunner.extractErrors(output) }
	isStackTraceOrErrorLine(line) { return this._testRunner.isStackTraceOrErrorLine(line) }
	loadSessionHistory(sessionDb) { return loadSessionHistory(sessionDb) }
	logTrace(event) { return logTrace(this._currentDb, event) }
	processInput(ctx) { return processInput(this, ctx, ChatSessionModel.UI, ChatSessionModel.input) }
	processFileChanges(parsed) { return processFileChanges(this, parsed, ChatSessionModel.UI) }
	processRequests(parsed, modifiedFiles, ctx) { return processRequests(this, parsed, modifiedFiles, ctx, ChatSessionModel.UI) }
	static applyPatch(original, patchText) { return applyDiffPatch(original, patchText) }
	resetTddState() { this._tddAttempts = 0; this._previousFailCount = Infinity; this._degradationCount = 0; this._currentModelIndex = 0 }

	async *runAutoVerify(modifiedFiles, ctx) {
		const { t, db } = this._; let maxRetries = this.maxRetries || 3
		if (!this._tddAttempts) { this._tddAttempts = 0; this._previousFailCount = Infinity; this._degradationCount = 0 }
		this._tddAttempts++; yield show(t(ChatSessionModel.UI.auto_verify_running), 'info')
		const testResult = await this.runShortestPathTests(modifiedFiles)
		await this.logTrace({ type: 'auto_verify', attempt: this._tddAttempts, max: maxRetries, success: testResult.success, failCount: testResult.failCount })
		if (testResult.success) {
			yield show(t(ChatSessionModel.UI.auto_verify_passed, { attempt: this._tddAttempts, max: maxRetries }), 'success')
			this.resetTddState(); this.input = ''; return ctx.singleShot || this.autoVerify ? 'break' : 'continue'
		}
		const errors = this.extractErrors(testResult.output), failCount = testResult.failCount || 1
		yield show(t(ChatSessionModel.UI.auto_verify_failed, { attempt: this._tddAttempts, max: maxRetries, failCount }), 'warn')
		let modelSwitched = false
		if (this._previousFailCount === Infinity) this._previousFailCount = failCount
		else if (failCount < this._previousFailCount) {
			this.maxRetries = ++maxRetries; this._degradationCount = 0
			yield show(t(ChatSessionModel.UI.auto_verify_progress, { prev: this._previousFailCount, curr: failCount }), 'info')
			this._previousFailCount = failCount
		} else {
			this._degradationCount++
			yield show(t(ChatSessionModel.UI.auto_verify_degradation, { prev: this._previousFailCount, curr: failCount, degradationCount: this._degradationCount, maxDegradations: 2 }), 'warn')
			if (this._degradationCount >= 2) { yield show(t(ChatSessionModel.UI.auto_verify_aborted_degradation), 'error'); this.resetTddState(); return 'break' }
			const strategy = await AiStrategyModel.loadFromDb(db), queue = this.model ? [this.model] : strategy.cascadeQueue
			if (this._currentModelIndex + 1 < queue.length && !this.model) { yield show(t(ChatSessionModel.UI.auto_verify_switching_model, { modelId: queue[++this._currentModelIndex] }), 'info'); modelSwitched = true }
		}
		if (this._tddAttempts >= maxRetries && !modelSwitched) { yield show(t(ChatSessionModel.UI.auto_verify_exhausted, { max: maxRetries }), 'error'); this.resetTddState(); return 'break' }
		this.input = t(ChatSessionModel.UI.auto_verify_prompt, { attempt: this._tddAttempts, max: maxRetries, errors }); ctx.singleShot = false; return 'continue'
	}

	async *runVerificationMenu() {
		const { t, os } = this._
		if (!(await os?.exists?.('package.json'))) return
		let scripts = null; try { scripts = JSON.parse(await os.readFile('package.json')).scripts || {} } catch {}
		const actions = [new VerificationActionModel({ key: 'test', cmd: 'pnpm test', labelKey: 'run_tests_option', runningKey: 'executing_test_suite', passedKey: 'tests_passed', failedKey: 'tests_failed' }, this._), new VerificationActionModel({ key: 'lint', cmd: 'pnpm run lint || npm run lint', labelKey: 'run_lint_option', runningKey: 'running_linter', passedKey: 'lint_passed', failedKey: 'lint_failed' }, this._), new VerificationActionModel({ key: 'validate', cmd: 'pnpm test:validate || npm run test:validate', labelKey: 'run_validate_option', runningKey: 'running_validator', passedKey: 'validator_passed', failedKey: 'validator_failed' }, this._)].filter((a) => !scripts || scripts[a.key === 'validate' ? 'test:validate' : a.key])
		if (!actions.length) return
		while (true) {
			const options = [...actions.map((a) => ({ title: t(ChatSessionModel.UI[a.labelKey]), value: a.key })), { title: t(ChatSessionModel.UI.continue_session_option), value: 'continue' }]
			const choice = yield ask('select', { help: t(ChatSessionModel.UI.verification_help), options, default: 'continue' })
			if (choice.cancelled || choice.value === 'continue') break
			const action = actions.find((a) => a.key === choice.value)
			if (!action) continue
			const res = /** @type {any} */ (yield* action.run())
			if ((res?.type === 'result' ? res.data : res)?.success) break
		}
	}

	async *run() {
		if (this._historyCommand) return yield* this._historyCommand.run()
		const { t, ai, db } = this._
		if (!ai) throw new Error(t(ChatSessionModel.UI.errorNoAi)); if (!db) throw new Error(t(ChatSessionModel.UI.errorNoDb))
		const chatDb = db.mounts.get('@chat'); if (!chatDb) throw new Error(t(ChatSessionModel.UI.errorNoChatDb))
		await db.connect()

		if (this.prompt) { this.input = String(this.prompt); this._explicitPrompt = true } else if (!this._explicitPrompt) {
			const pos = Array.isArray(this._positionals) ? this._positionals.filter((x) => typeof x === 'string' && x.trim()) : []
			const targets = !String(this.input || '').includes('\n') && pos.length > 0 ? pos : (this.input && looksLikeFilePath(this.input) ? [this.input] : [])
			if (targets.length > 0) {
				const strict = await this._inputPacker.packStrictFiles(targets)
				if (strict.missing.length > 0) {
					yield show(t(ChatSessionModel.UI.file_not_found, { paths: strict.missing.join(', ') }), 'error')
					return result({ status: 'error', error: 'file_not_found', missing: strict.missing })
				}
			}
		}

		const current = (await db.loadDocument('@local/current')) ?? {}
		current.id = this.id || current.id || randomUUID(); current.date = current.date ? new Date(current.date) : new Date()
		this.id = current.id; this.date = current.date; await db.saveDocument('@local/current', current)
		this._currentDb = db.mounts.get('@current') || new DBFS({ cwd: chatDb.location(''), root: current.id })
		const isContinue = Boolean(this.continue || this.from > 0 || this.messages)
		yield show(t(isContinue ? ChatSessionModel.UI.welcome_continue : ChatSessionModel.UI.welcome, { id: this.id, date: this.date.toLocaleString() }), 'success')
		const ctx = { singleShot: !!this.input, extraSystemMessages: [], agentIterations: 0, messages: [] }; let pendingReplayAnswer = null
		if (isContinue) { const cont = yield* resolveContinueState(this, ctx, ChatSessionModel.UI); if (cont?.abortResult) return cont.abortResult; pendingReplayAnswer = cont?.pendingReplayAnswer ?? null }
		if (this.verbose && typeof this._currentDb?.location === 'function') yield show(t(ChatSessionModel.UI.session_logs_saved, { path: this._currentDb.location('') }), 'info')
		while (true) {
			const answer = pendingReplayAnswer ?? (yield* this.processInput(ctx)); pendingReplayAnswer = null
			if (answer === false) break; if (answer === true) continue
			ctx.messages.push({ role: 'assistant', content: answer })
			const parsed = StrictBoundaryInterpreter.parse(answer), fileActions = yield* this.processFileChanges(parsed)
			if (fileActions === false) { this.input = ''; continue }
			const modifiedFiles = Array.isArray(fileActions) ? fileActions : []
			if (modifiedFiles.length) this.savedFiles = [...(this.savedFiles || []), ...modifiedFiles]
			const reqActions = yield* this.processRequests(parsed, modifiedFiles, ctx)
			if (reqActions === false) continue; if (reqActions && typeof reqActions === 'object' && reqActions.type === 'result') return reqActions
			if (this.autoVerify && modifiedFiles.length > 0) { const out = yield* this.runAutoVerify(modifiedFiles, ctx); if (out === 'break') break; if (out === 'continue') continue }
			this.input = ''; if (ctx.singleShot) break
		}
		if (this._sessionStats?.calls > 0) yield show(formatSessionSummary(this._sessionStats), 'info')
		return result({ status: 'ok', id: this.id, savedFiles: this.savedFiles || [] })
	}
}
export function applyPatch(original, patchText) { return applyDiffPatch(original, patchText) }

export class VerificationActionModel extends ModelAsApp {
	/**
	 * @param {Partial<VerificationActionModel> | Record<string, any>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) { super(data, options); Object.assign(this, { key: data.key, cmd: data.cmd, labelKey: data.labelKey, runningKey: data.runningKey, passedKey: data.passedKey, failedKey: data.failedKey }) }
	async *run() {
		const { os, t } = /** @type {any} */ (this._); yield show(t(ChatSessionModel.UI[this.runningKey]), 'info')
		const out = await os.executeCommand(this.cmd), summary = this.formatOneLineSummary(out.stdout || out.stderr || '')
		if (out.code === 0) { yield show(t(ChatSessionModel.UI[this.passedKey], { output: summary }), 'success'); return result({ status: 'ok', success: true }) }
		yield show(t(ChatSessionModel.UI[this.failedKey], { output: summary }), 'error'); return result({ status: 'error', success: false })
	}
	formatOneLineSummary(text) {
		const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
		return lines.find((l) => /(?:tests\s+\d+|pass\s+\d+|fail\s+\d+|failed\s+\d+|duration_ms\s+\d+|testsPassed|testsFailed|errors)/i.test(l)) || lines[0] || 'Unknown output'
	}
}
