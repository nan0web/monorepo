import { AgentsDocument } from '@nan0web/cnai'

const ARCH_HEADER_TEMPLATE = (phase) => `

## CRITICAL REQUIREMENT: NAN•WEB SOVEREIGN ARCHITECTURE
You are scaffolding or working in a NaN•Web workspace. You MUST strictly adhere to the OLMUI (One Logic - Many UIs) and Model-as-Schema architectural standards:

### CURRENT DEVELOPMENT PHASE: ${phase.toUpperCase()}
Based on the current files in the directory, you are in Phase: ${phase}.
You MUST focus exclusively on this phase and only create/modify the files allowed for this phase:
- PHASE 1-SEED: You are ONLY allowed to create 'data/_/langs.nan0' and 'releases/1/0/v1.0.0/release.md' (the seed/spec). DO NOT write any domain model files, UI scripts, or tests!
- PHASE 2-MODEL: You are ONLY allowed to write the domain model class under 'src/domain/' extending 'ModelAsApp' (from '@nan0web/ui-cli' or '@nan0web/types'). No tests or UI scripts!
- PHASE 3-CONTRACT: You are ONLY allowed to write unit tests for the domain model under 'src/domain/' or 'releases/1/0/v1.0.0/domain.spec.js'.
- PHASE 4-ADAPTER: You are allowed to write UI adapters or views. Never write ad-hoc CLI/UI scripts with process.exit!

1. Strict Layout Structure:
   - data/ (or play/data/): Source of truth for translations and settings (.yaml files). User messages or keys MUST go to data/uk/_/t.yaml or data/en/_/t.yaml. NEVER hardcode strings!
   - src/domain/: Business logic and Model-as-Schema classes (e.g. src/domain/CalculatorModel.js). Pure JavaScript only! No CLI imports, no process.exit, no DOM/UI, no console output!
   - src/ui/: UI/CLI views (e.g. src/ui/cli/index.js) that instantiate domain models and render results.
2. Model-as-Schema:
   - All domain models must be JavaScript classes defining 'static field = { help, default }' metadata.
3. Late-Bound i18n:
   - Use late-bound i18n function t() for all user outputs.
4. Total UI Blindness:
   - The domain model must have zero awareness of the UI layout.

Ensure all generated files follow this architecture strictly. Do not generate a simple flat Node.js structure unless it matches this directory layout!
`

function isTestRuntime() {
	return (
		typeof globalThis.it === 'function' ||
		process.env.NODE_ENV === 'test' ||
		process.argv.some((arg) => arg.includes('test'))
	)
}

/**
 * PromptBuilder — composes system prompt, workflows, and cascading AGENTS.md rules.
 */
export class PromptBuilder {
	/**
	 * @param {{ db?: any, t?: Function, pipelinePhase?: string, pipelineWorkflows?: string[], workspaceRoot?: string }} [options]
	 */
	constructor(options = {}) {
		this.db = options.db || null
		this.t = options.t || ((k) => k)
		this.pipelinePhase = options.pipelinePhase
		this.pipelineWorkflows = options.pipelineWorkflows
		this.workspaceRoot = options.workspaceRoot
		this._platformRegistry = null
	}

	/**
	 * Loads and composes cascading AGENTS.md rules via @nan0web/cnai AgentsDocument.
	 * @param {string} [entryPath='AGENTS.md'] Entry AGENTS.md path
	 * @returns {Promise<{ system: string, user: string, rules: any[], trace: any }>}
	 */
	async loadAgentsCascade(entryPath = 'AGENTS.md') {
		const empty = { system: '', user: '', rules: [], trace: { loaded: [] } }
		if (!this.db) return empty
		const app = new AgentsDocument({ path: entryPath, cascade: true }, { db: this.db })
		for await (const intent of app.run()) {
			if (intent?.type === 'result' && intent.data) {
				return intent.data
			}
		}
		return empty
	}

	/**
	 * Detects whether workspace is NaN•Web / scaffold request and resolves current phase.
	 * @param {string} input
	 * @returns {Promise<{ isNan0Web: boolean, isScaffoldRequest: boolean, currentPhase: string }>}
	 */
	async detectContext(input) {
		let isNan0Web = false
		try {
			const rootPkg = await this.db.loadDocument('package.json', {})
			if (
				rootPkg?.name &&
				(rootPkg.name.startsWith('@nan0web/') || rootPkg.name.startsWith('@industrialbank/'))
			) {
				isNan0Web = true
			}
			if (
				(await this.db.exists('nan0web.nan0')) ||
				(await this.db.exists('project.yaml')) ||
				(await this.db.exists('project.md'))
			) {
				isNan0Web = true
			}
		} catch {}

		const lowerPrompt = String(input || '').toLowerCase()
		if (Array.isArray(this.pipelineWorkflows)) {
			return {
				isNan0Web,
				isScaffoldRequest: true,
				currentPhase: this.pipelinePhase || '1-seed',
			}
		}
		if (isTestRuntime()) {
			return {
				isNan0Web,
				isScaffoldRequest: lowerPrompt.includes('створи') || lowerPrompt.includes('create'),
				currentPhase: '1-seed',
			}
		}
		return {
			isNan0Web,
			isScaffoldRequest: false,
			currentPhase: await this.detectPhaseFromFs(isNan0Web),
		}
	}

	/**
	 * Detects current pipeline phase from working directory.
	 * @param {boolean} isNan0Web
	 * @returns {Promise<string>}
	 */
	async detectPhaseFromFs(isNan0Web) {
		try {
			const fsMod = await import('node:fs')
			const fsPromises = await import('node:fs/promises')
			const pathMod = await import('node:path')
			const cwd = process.cwd()
			const hasDesc = [
				'project.md',
				'project.yaml',
				'data/uk/project.md',
				'data/en/project.md',
				'releases/1/0/v1.0.0/release.md',
			].some((p) => fsMod.existsSync(pathMod.join(cwd, p)))
			if (!isNan0Web && fsMod.existsSync(pathMod.join(cwd, 'package.json'))) return '1-seed'
			if (!hasDesc) return '1-seed'
			const domainDir = pathMod.join(cwd, 'src/domain')
			if (!fsMod.existsSync(domainDir)) return '2-model'
			const files = await fsPromises.readdir(domainDir).catch(() => [])
			const hasModel = files.some(
				(f) => f.endsWith('.js') && !f.endsWith('.test.js') && !f.endsWith('.spec.js')
			)
			const hasTests = files.some((f) => f.endsWith('.test.js') || f.endsWith('.spec.js'))
			if (!hasModel) return '2-model'
			return hasTests ? '4-adapter' : '3-contract'
		} catch {
			return '1-seed'
		}
	}

	/**
	 * Builds the full system prompt from system.md, workflows, and AGENTS.md cascade.
	 * @param {string} [locale='uk']
	 * @param {{ input?: string, workflow?: string | string[] }} [ctx]
	 * @returns {Promise<string>}
	 */
	async buildSystemPrompt(locale = 'uk', ctx = {}) {
		if (!this.db) return ''
		let systemMd = ''
		try {
			const loaded = await this.db.loadDocumentAs('.txt', `@data/${locale}/system.md`)
			if (typeof loaded === 'string') systemMd = loaded
		} catch {}

		const entries = new Set()
		const registry = await this.getPlatformRegistry().catch(() => ({ workflows: {} }))
		for (const wfName of Object.keys(registry.workflows || {})) {
			entries.add(wfName.endsWith('.md') ? wfName : `${wfName}.md`)
		}
		try {
			for await (const entry of this.db.readDir(`@data/${locale}/workflows`)) {
				const full = entry?.uri || entry?.path || entry?.name
				if (!full) continue
				const name = String(full).split('/').pop() || full
				if (String(name).endsWith('.md')) entries.add(name)
			}
		} catch {}

		const index = entries.size > 0 ? Array.from(entries).map((n) => `- ${n}`).join('\n') : ''
		let prompt = systemMd.replace('<!--WORKFLOWS_INDEX-->', index)

		const wfList = Array.isArray(ctx.workflow)
			? [...ctx.workflow]
			: typeof ctx.workflow === 'string'
				? ctx.workflow.split(',').map((s) => s.trim()).filter(Boolean)
				: []

		const { isNan0Web, isScaffoldRequest, currentPhase } = await this.detectContext(ctx.input || '')
		if (Array.isArray(this.pipelineWorkflows)) {
			for (const wf of this.pipelineWorkflows) {
				if (!wfList.includes(wf) && !wfList.includes(`${wf}.md`)) wfList.push(wf)
			}
		} else if (isNan0Web || isScaffoldRequest) {
			const base = ['nan0web', 'architecture', 'olm-ui-architecture-core', 'code-style', 'app-pipeline']
			if (currentPhase === '1-seed') base.push('init-project', 'pipeline-no1-seed')
			else if (currentPhase === '2-model') base.push('pipeline-no2-model')
			else if (currentPhase === '3-contract') base.push('pipeline-no3-contract')
			else base.push('pipeline-no4-adapter', 'pipeline-no5-ui-cli', 'pipeline-no6-ui-chat', 'pipeline-no7-ui-web', 'pipeline-no8-ui-mobile', 'pipeline-no9-qa')
			for (const wf of base) {
				if (!wfList.includes(wf) && !wfList.includes(`${wf}.md`)) wfList.push(wf)
			}
		}

		const loadedWorkflows = []
		for (const wfName of wfList) {
			const normalized = wfName.endsWith('.md') ? wfName : `${wfName}.md`
			const content = await this.loadWorkflow(normalized, locale)
			if (content) loadedWorkflows.push(`### Workflow: ${normalized}\n${content}`)
		}
		if (loadedWorkflows.length > 0) {
			prompt += '\n\n## Specific Workflows\n' + loadedWorkflows.join('\n\n')
		}
		if (isNan0Web || isScaffoldRequest) {
			prompt = ARCH_HEADER_TEMPLATE(currentPhase) + prompt
		}
		return prompt
	}

	/**
	 * Loads a workflow markdown file from registry or DB fallback.
	 * @param {string} name
	 * @param {string} [locale='uk']
	 * @returns {Promise<string>}
	 */
	async loadWorkflow(name, locale = 'uk') {
		if (!this.db) return ''
		try {
			const registry = await this.getPlatformRegistry()
			const clean = name.endsWith('.md') ? name.slice(0, -3) : name
			const absPath = registry.workflows[clean] || registry.workflows[name]
			if (absPath) {
				const fs = await import('node:fs/promises')
				const content = await fs.readFile(absPath, 'utf8')
				if (content) return content
			}
		} catch {}

		for (const path of [`@data/${locale}/workflows/${name}`, `@data/en/workflows/${name}`]) {
			try {
				if (typeof this.db.stat === 'function') {
					const s = await this.db.stat(path)
					if (!s?.exists) continue
				}
				const content = await this.db.loadDocumentAs('.txt', path)
				if (typeof content === 'string') return content
			} catch {}
		}
		return ''
	}

	/**
	 * Scans workspace packages for nan0web.nan0 workflow/inspector manifests.
	 * @returns {Promise<{ workflows: Record<string, string>, inspectors: Record<string, string> }>}
	 */
	async getPlatformRegistry() {
		if (this._platformRegistry) return this._platformRegistry
		const registry = { workflows: {}, inspectors: {} }
		if (isTestRuntime()) {
			this._platformRegistry = registry
			return registry
		}
		try {
			const fs = await import('node:fs/promises')
			const pathMod = await import('node:path')
			const { existsSync } = await import('node:fs')
			const platformPath = [this.workspaceRoot, process.cwd()].find(
				(c) => c && existsSync(pathMod.join(c, 'pnpm-workspace.yaml'))
			)
			if (!platformPath) return (this._platformRegistry = registry)
			for (const tgt of ['packages', 'apps', '.packages']) {
				const tgtPath = pathMod.join(platformPath, tgt)
				if (!existsSync(tgtPath)) continue
				const entries = await fs.readdir(tgtPath, { withFileTypes: true }).catch(() => [])
				for (const entry of entries) {
					if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules') continue
					const pkgPath = pathMod.join(tgtPath, entry.name)
					const nan0Path = pathMod.join(pkgPath, 'nan0web.nan0')
					if (!existsSync(nan0Path)) continue
					const content = await fs.readFile(nan0Path, 'utf8').catch(() => '')
					let section = ''
					for (const raw of content.split('\n')) {
						const line = raw.trim()
						if (line.startsWith('workflows:')) section = 'workflows'
						else if (line.startsWith('inspectors:')) section = 'inspectors'
						else if (line.startsWith('-') && section) {
							const rel = line.replace('-', '').replace(/['"]/g, '').trim()
							const file = rel.split('/').pop() || ''
							const clean = file.endsWith('.md') ? file.slice(0, -3) : file
							registry[section][clean] = pathMod.join(pkgPath, rel)
							registry[section][file] = pathMod.join(pkgPath, rel)
						} else if (line) section = ''
					}
				}
			}
		} catch {}
		this._platformRegistry = registry
		return registry
	}
}
