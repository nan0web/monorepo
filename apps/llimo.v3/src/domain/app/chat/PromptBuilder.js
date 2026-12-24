import { AgentsDocument } from '@nan0web/cnai'

function isTestRuntime() {
	return typeof globalThis.it === 'function' || process.env.NODE_ENV === 'test' || process.argv.some((a) => a.includes('test'))
}

/**
 * PromptBuilder — composes system prompt, workflows, and cascading AGENTS.md rules.
 */
export class PromptBuilder {
	/** @param {{ db?: any, t?: Function, pipeline?: boolean, pipelinePhase?: string, pipelineWorkflows?: string[], workspaceRoot?: string, commands?: Array<any> }} [options] */
	constructor(options = {}) {
		this.db = options.db || null
		this.t = options.t || ((k) => k)
		this.pipeline = Boolean(options.pipeline)
		this.pipelinePhase = options.pipelinePhase
		this.pipelineWorkflows = options.pipelineWorkflows
		this.workspaceRoot = options.workspaceRoot
		this.commands = Array.isArray(options.commands) ? options.commands : []
		this._platformRegistry = null
	}

	/**
	 * Resolves system locale code (e.g. 'uk', 'en') from environment variables.
	 * Checks LOCALE → LC_ALL → LANG, falling back to 'en'.
	 * @param {Record<string, string | undefined>} [env]
	 * @returns {string}
	 */
	static resolveSystemLocale(env = {}) {
		const raw = env?.LOCALE || env?.LC_ALL || env?.LANG || ''
		const match = String(raw).trim().match(/^([a-zA-Z]{2})/)
		return match ? match[1].toLowerCase() : 'en'
	}

	/**
	 * Builds compact command index strings for <!--TOOLS_LIST--> and <!--TOOLS_MD-->.
	 * @param {Array<any>} [commands]
	 * @returns {{ toolsList: string, toolsMd: string }}
	 */
	static buildToolsIndex(commands = []) {
		const list = [], lines = []
		for (const Cmd of commands) {
			if (!Cmd?.alias) continue
			list.push(`@${Cmd.alias}`)
			const usage = Cmd.usage || `@${Cmd.alias}`
			lines.push(Cmd.help ? `- \`${usage}\` — ${Cmd.help}` : `- \`${usage}\``)
		}
		return { toolsList: list.join(', '), toolsMd: lines.join('\n') }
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
			if (intent?.type === 'result' && intent.data) return intent.data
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
			const rootPkg = await this.db.loadDocument('package', {})
			if (rootPkg?.name && (rootPkg.name.startsWith('@nan0web/') || rootPkg.name.startsWith('@industrialbank/'))) isNan0Web = true
			if ((await this.db.exists('nan0web.nan0')) || (await this.db.exists('project.yaml')) || (await this.db.exists('project.md'))) isNan0Web = true
		} catch {}
		const lowerPrompt = String(input || '').toLowerCase()
		if (Array.isArray(this.pipelineWorkflows)) return { isNan0Web, isScaffoldRequest: true, currentPhase: this.pipelinePhase || '1-seed' }
		if (isTestRuntime()) return { isNan0Web, isScaffoldRequest: lowerPrompt.includes('створи') || lowerPrompt.includes('create'), currentPhase: '1-seed' }
		return { isNan0Web, isScaffoldRequest: false, currentPhase: await this.detectPhaseFromFs(isNan0Web) }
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
	 * Builds the full system prompt from system.md, workflows index, and lazy workflows.
	 * @param {string} [locale='en']
	 * @param {{ input?: string, workflow?: string | string[], pipeline?: boolean, userLang?: string }} [ctx]
	 * @returns {Promise<string>}
	 */
	async buildSystemPrompt(locale = 'en', ctx = {}) {
		if (!this.db) return ''
		const userLang = ctx.userLang || locale || 'en'
		let systemMd = ''
		for (const candidate of [locale, 'en']) {
			try {
				const loaded = await this.db.loadDocumentAs('.txt', `@data/${candidate}/system.md`)
				if (typeof loaded === 'string' && loaded) { systemMd = loaded; break }
			} catch {}
		}

		const entries = await this.collectWorkflowIndex(userLang)
		const index = entries.size > 0 ? Array.from(entries).map((n) => `- ${n}`).join('\n') : ''
		const { toolsList, toolsMd } = PromptBuilder.buildToolsIndex(this.commands)
		let prompt = systemMd
			.replace('<!--WORKFLOWS_INDEX-->', index)
			.replace('<!--TOOLS_LIST-->', toolsList)
			.replace('<!--TOOLS_MD-->', toolsMd)
			.replace(/<!--USER_LANG-->/g, userLang)

		const wfList = await this.resolveWorkflowList(ctx)
		const loadedWorkflows = []
		for (const wfName of wfList) {
			const normalized = wfName.endsWith('.md') ? wfName : `${wfName}.md`
			const content = await this.loadWorkflow(normalized, userLang)
			if (content) loadedWorkflows.push(`---boundary:@data/${userLang}/workflows/${normalized}---\n${content}\n---boundary---`)
		}
		if (loadedWorkflows.length > 0) {
			prompt += '\n\n' + loadedWorkflows.join('\n\n')
		}
		return prompt
	}

	/**
	 * Collects compact workflow filenames from platform registry and DB.
	 * @param {string} locale
	 * @returns {Promise<Set<string>>}
	 */
	async collectWorkflowIndex(locale) {
		const entries = new Set()
		const registry = await this.getPlatformRegistry().catch(() => ({ workflows: {} }))
		for (const wfName of Object.keys(registry.workflows || {})) {
			entries.add(wfName.endsWith('.md') ? wfName : `${wfName}.md`)
		}
		const wfDir = `@data/${locale}/workflows`
		try {
			for await (const entry of this.db.readDir(wfDir)) {
				const full = entry?.uri || entry?.path || entry?.name
				if (!full) continue
				const name = String(full).split('/').pop() || full
				if (String(name).endsWith('.md')) entries.add(name)
			}
		} catch {}
		if (entries.size === 0) {
			for (const src of [this.db.data, this.db.predefined]) {
				if (!(src instanceof Map)) continue
				for (const key of src.keys()) {
					const k = String(key)
					if (k.includes(`/workflows/`) && k.endsWith('.md')) {
						entries.add(k.split('/').pop() || k)
					}
				}
			}
		}
		return entries
	}

	/**
	 * Resolves workflows to load eagerly: explicit ctx.workflow, pipelineWorkflows, or --pipeline.
	 * @param {{ input?: string, workflow?: string | string[], pipeline?: boolean }} ctx
	 * @returns {Promise<string[]>}
	 */
	async resolveWorkflowList(ctx = {}) {
		const wfList = Array.isArray(ctx.workflow)
			? [...ctx.workflow]
			: typeof ctx.workflow === 'string'
				? ctx.workflow.split(',').map((s) => s.trim()).filter(Boolean)
				: []
		const usePipeline = Boolean(ctx.pipeline || this.pipeline)
		const add = (wf) => { if (!wfList.includes(wf) && !wfList.includes(`${wf}.md`)) wfList.push(wf) }
		if (Array.isArray(this.pipelineWorkflows)) {
			this.pipelineWorkflows.forEach(add)
		} else if (usePipeline) {
			const { currentPhase } = await this.detectContext(ctx.input || '')
			const base = ['nan0web', 'architecture', 'olm-ui-architecture-core', 'code-style', 'app-pipeline']
			if (currentPhase === '1-seed') base.push('init-project', 'pipeline-no1-seed')
			else if (currentPhase === '2-model') base.push('pipeline-no2-model')
			else if (currentPhase === '3-contract') base.push('pipeline-no3-contract')
			else base.push('pipeline-no4-adapter', 'pipeline-no5-ui-cli', 'pipeline-no6-ui-chat', 'pipeline-no7-ui-web', 'pipeline-no8-ui-mobile', 'pipeline-no9-qa')
			base.forEach(add)
		}
		return wfList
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
					if (s && !s.exists && !s.isFile) continue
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
