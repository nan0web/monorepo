import { ModelAsApp, progress, show, result } from '@nan0web/ui'
import { ArchitectureAuditor } from './ArchitectureAuditor.js'
import { ProcessPort } from '../../ports/ProcessPort.js'

/**
 * GateApp — Fast fail-fast iteration pipeline: Scope (git diff) -> release:spec -> test:changed -> nan0inspect.
 */
export class GateApp extends ModelAsApp {
	static alias = 'gate'

	static UI = {
		title: '🚧 CoCoDev Gate',
		starting: 'Running Gate in {dir}...',
		stage: 'Stage {step}: {label}',
		passed: 'Gate passed in {ms}ms',
		failed: 'Gate failed at {stage}',
		fixScope: 'Check working tree with git status --short',
		fixSpec: 'Fix failing contract in task.spec.js',
		fixTest: 'Fix failing unit tests',
	}

	static dir = {
		help: 'Target directory',
		type: 'string',
		default: '.',
		positional: true,
	}

	static fast = {
		help: 'Run only local package tests instead of workspace test:changed',
		type: 'boolean',
		default: true,
	}

	/**
	 * @param {Partial<GateApp>} [data={}]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions> & { runner?: (cmd: string, cwd: string) => Promise<{ ok: boolean, stdout: string, stderr: string }>, processPort?: ProcessPort }} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Target directory */ this.dir
		/** @type {boolean} Fast local mode */ this.fast
		/** @type {import('../config/InspectConfig.js').InspectConfig | undefined} Injected inspect configuration */
		this.config = data.config
		/** @type {((cmd: string, cwd: string) => Promise<{ ok: boolean, stdout: string, stderr: string }>) | undefined} Injected command runner */
		this.$runner = options.runner
		/** @type {ProcessPort} Injected platform process port */
		this.$process = options.processPort || new ProcessPort()
	}

	/**
	 * Executes a shell command via injected runner or ProcessPort.
	 * @param {string} cmd
	 * @returns {Promise<{ ok: boolean, stdout: string, stderr: string }>}
	 * @private
	 */
	async _exec(cmd) {
		const cwd = this.dir || '.'
		if (this.$runner) return this.$runner(cmd, cwd)
		return this.$process.run(cmd, cwd)
	}

	/**
	 * Runs fail-fast Gate stages.
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const { t } = this._
		const startedAt = Date.now()
		yield progress(t(GateApp.UI.starting, { dir: this.dir }))

		const testCmd = this.fast ? 'pnpm run test' : 'pnpm run test:changed'
		const stages = [
			{ id: 'scope', cmd: 'git diff --name-only HEAD', fix: t(GateApp.UI.fixScope) },
			{ id: 'release:spec', cmd: 'pnpm run release:spec', fix: t(GateApp.UI.fixSpec) },
			{ id: 'test', cmd: testCmd, fix: t(GateApp.UI.fixTest) },
		]

		for (let i = 0; i < stages.length; i++) {
			const s = stages[i]
			yield progress(t(GateApp.UI.stage, { step: i + 1, label: s.id }))
			const res = await this._exec(s.cmd)
			if (!res.ok) {
				const errLine = `${this.dir}:1 | ${s.id} | ${s.fix}`
				yield show(errLine, 'error')
				if (res.stderr) yield show(res.stderr.trim().split('\n')[0], 'error')
				return result({ ok: false, stage: s.id, formattedErrors: [errLine] }, false)
			}
		}

		yield progress(t(GateApp.UI.stage, { step: 4, label: 'nan0inspect' }))
		const auditor = new ArchitectureAuditor({ dir: this.dir, config: this.config }, this._)
		const gen = auditor.run()
		let step = await gen.next()
		while (!step.done) {
			yield step.value
			step = await gen.next()
		}
		const auditData = step.value?.data || step.value || { ok: true }
		if (!auditData.ok) {
			return result({ ok: false, stage: 'nan0inspect', ...auditData }, false)
		}

		const ms = Date.now() - startedAt
		yield show(t(GateApp.UI.passed, { ms }), 'success')
		return result({ ok: true, durationMs: ms, formattedErrors: [] }, true)
	}
}
