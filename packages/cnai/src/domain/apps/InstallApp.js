import { ModelAsApp, result, show, progress, render } from '@nan0web/ui'
import { EditorDetector } from '../utils/EditorDetector.js'
import { WorkflowSync } from '../agents/WorkflowSync.js'
import { SkillManifest } from '../agents/SkillManifest.js'

/**
 * InstallApp — Cross-Editor Installer for @nan0web/ai (MCP servers & Skills).
 */
export class InstallApp extends ModelAsApp {
	static alias = 'install'

	static UI = {
		title: 'NaN0•Web AI Installer',
		description:
			'Detects installed AI editors, registers nan0web-knowledge MCP server safely, and syncs skills.',
		discovering: 'Scanning for installed AI environments...',
		installing: 'Configuring {editor}...',
		installed: 'Configured {editor} at {path}',
		skills_synced: 'Synced {count} skill(s) for {editor} in {dir}',
		rule_synced: 'Synced global cascade rule for {editor} at {path}',
		complete: 'Installation complete: {count} environment(s) updated.',
		editor: 'Editor',
		status: 'Status',
		config_path: 'Config Path',
		configured: 'Configured',
		not_detected: 'Not Detected',
	}

	static global = {
		type: 'boolean',
		help: 'Install skills globally to user home directory instead of local workspace',
		alias: 'g',
		default: false,
	}

	static mcp = {
		type: 'boolean',
		help: 'Register nan0web-knowledge MCP server in detected editors',
		default: true,
	}

	static skills = {
		type: 'boolean',
		help: 'Sync workflow skills into detected editors',
		default: true,
	}

	static rules = {
		type: 'boolean',
		help: 'Sync global cascade AGENTS.md rule into detected editors',
		default: true,
	}

	static lang = {
		type: 'string',
		help: 'Target locale for workflows (e.g. uk, en)',
		alias: 'l',
		default: '',
	}

	static remote = {
		type: 'boolean',
		help: 'Fetch latest workflows from GitHub into local cache',
		default: false,
	}

	static storeLegacy = {
		type: 'boolean',
		help: 'Keep legacy skills removed from the active source',
		default: false,
	}

	/**
	 * @param {Partial<InstallApp>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {boolean} Install skills globally */ this.global
		/** @type {boolean} Register MCP server */ this.mcp
		/** @type {boolean} Sync skills */ this.skills
		/** @type {boolean} Sync global cascade rule */ this.rules
		/** @type {string} Target locale */ this.lang
		/** @type {boolean} Fetch remote workflows */ this.remote
		/** @type {boolean} Keep legacy skills */ this.storeLegacy
		/** @type {typeof fetch} Injected fetch implementation */ this.$fetch =
			/** @type {any} */ (options).fetch || globalThis.fetch
		/** @type {Record<string, string | undefined>} Injected environment variables */ this.$env =
			/** @type {any} */ (options).env || process.env
	}

	/**
	 * Returns canonical nan0web-knowledge MCP server declaration.
	 * @returns {Record<string, object>}
	 */
	getMcpServers() {
		const mcpPath = this.$db.location('@app/bin/mcp-server.js')
		return {
			'nan0web-knowledge': {
				command: 'node',
				args: [mcpPath],
			},
		}
	}

	/**
	 * Safely merges nan0web-knowledge MCP configuration into target editor config.
	 * @param {import('../utils/EditorDetector.js').EditorDef} editor
	 * @param {EditorDetector} detector
	 * @returns {Promise<boolean>}
	 */
	async configureMcp(editor, detector) {
		const existing = (await this.$db.loadDocument(editor.configUri).catch(() => ({}))) || {}
		const updated = detector.mergeMcpServers(existing, editor.type, this.getMcpServers())
		await this.$db.saveDocument(editor.configUri, updated)
		return true
	}

	/**
	 * Syncs resolved workflows into the target editor directory and removes legacy skills.
	 * @param {import('../utils/EditorDetector.js').EditorDef} editor
	 * @param {import('../agents/WorkflowSync.js').WorkflowFile[]} workflows
	 * @param {string[]} [legacyNames]
	 * @returns {Promise<{ count: number, removed: number, targetDir: string | null }>}
	 */
	async syncSkills(editor, workflows, legacyNames = []) {
		const targetDir = this.global ? editor.globalSkillsDir : editor.localSkillsDir
		if (!targetDir) {
			return { count: 0, removed: 0, targetDir: null }
		}

		let count = 0
		for (const wf of workflows) {
			const destUri = this.$db.resolveSync(targetDir, wf.name)
			await this.$db.saveDocument(destUri, wf.content)
			count++
		}

		let removed = 0
		if (!this.storeLegacy && typeof this.$db.dropDocument === 'function') {
			for (const name of legacyNames) {
				const destUri = this.$db.resolveSync(targetDir, name)
				const dropped = await this.$db.dropDocument(destUri).catch(() => false)
				if (dropped) removed++
			}
		}

		return { count, removed, targetDir }
	}

	/**
	 * Returns canonical global cascade AGENTS.md rule content.
	 * @returns {string}
	 */
	getGlobalRuleContent() {
		return [
			'---',
			'trigger: always_on',
			'description: Обовʼязковий каскадний протокол читання AGENTS.md та воркфлоу перед будь-якою дією',
			'---',
			'',
			'# Обовʼязковий старт сесії: Каскад AGENTS.md',
			'',
			'Перед будь-якою іншою дією агент зобовʼязаний:',
			'1. Прочитати `AGENTS.md` у поточному workspace і перевірити його `frontmatter`.',
			'2. Поки у `frontmatter` є поле `parent:` — каскадом читати `../AGENTS.md` відносно директорії поточного файлу аж до $L_0$ (де `parent` відсутній).',
			'3. Визначити за лінивим індексом релевантні воркфлоу для поточної задачі, прочитати їх і слідувати всім правилам.',
			'4. Лише після завершення кроків 1–3 переходити до виконання задачі.',
			'5. При першому вході в будь-яку піддиректорію чи інший домен (`src/*`, `we/*`, `env/*`, `arch/*`, `apps/*`, `packages/*`, тощо) — перевірити наявність `AGENTS.md` у цільовій директорії та повторити каскад `../AGENTS.md` до $L_0$ перед будь-якою дією в ній.',
			'',
		].join('\n')
	}

	/**
	 * Syncs global cascade AGENTS.md rule into the target editor.
	 * @param {import('../utils/EditorDetector.js').EditorDef} editor
	 * @returns {Promise<string | null>}
	 */
	async syncGlobalRule(editor) {
		if (!editor.globalRuleUri) {
			return null
		}
		await this.$db.saveDocument(editor.globalRuleUri, this.getGlobalRuleContent())
		return editor.globalRuleUri
	}

	/**
	 * Prepares workflows, remote cache, and legacy skill list before editor loop.
	 * @returns {Promise<{ workflows: import('../agents/WorkflowSync.js').WorkflowFile[], legacyNames: string[], previous: Map<string, import('../agents/SkillManifest.js').ManifestEntry>, manifestUri: string, manifest: SkillManifest, locale: string }>}
	 */
	async prepareWorkflows() {
		const baseUri = this.global ? '@nan0/cnai' : '@ws/.nan0web/cnai'
		const cacheUri = `${baseUri}/assets`
		const manifestUri = `${baseUri}/manifest.jsonl`
		const sync = new WorkflowSync({}, { db: this.$db, fetch: this.$fetch })
		const manifest = new SkillManifest({}, { db: this.$db })
		const locale = await sync.resolveLocale(this.lang, this.$env)

		const remoteFiles = this.remote ? await sync.fetchRemote(locale, cacheUri) : []
		const localFiles = await sync.collectWorkflows(locale, cacheUri)
		const byName = new Map(localFiles.map((w) => [w.name, w]))
		for (const rf of remoteFiles) {
			if (!byName.has(rf.name) || !byName.get(rf.name)?.source.startsWith('@ws/docs')) {
				byName.set(rf.name, rf)
			}
		}
		const workflows = Array.from(byName.values())
		const previous = await manifest.load(manifestUri)
		const currentNames = new Set(workflows.map((w) => w.name))
		const legacyNames = this.storeLegacy ? [] : manifest.computeLegacy(previous, currentNames)
		return { workflows, legacyNames, previous, manifestUri, manifest, locale }
	}

	/**
	 * Run the installer.
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const { t } = this._
		yield progress(t(InstallApp.UI.discovering))

		const detector = new EditorDetector({}, { db: this.$db })
		const editors = await detector.discoverEditors()
		const syncState = this.skills ? await this.prepareWorkflows() : null
		let updatedCount = 0

		for (const editor of editors) {
			if (!editor.detected) continue

			yield progress(t(InstallApp.UI.installing, { editor: editor.name }))

			if (this.mcp) {
				await this.configureMcp(editor, detector)
				yield show(
					t(InstallApp.UI.installed, { editor: editor.name, path: editor.configUri }),
					'success'
				)
			}

			if (this.skills && syncState) {
				const { count, targetDir } = await this.syncSkills(
					editor,
					syncState.workflows,
					syncState.legacyNames
				)
				if (count > 0 && targetDir) {
					yield show(
						t(InstallApp.UI.skills_synced, { count, editor: editor.name, dir: targetDir }),
						'info'
					)
				}
			}

			if (this.rules && editor.globalRuleUri) {
				const rulePath = await this.syncGlobalRule(editor)
				if (rulePath) {
					yield show(t(InstallApp.UI.rule_synced, { editor: editor.name, path: rulePath }), 'info')
				}
			}

			updatedCount++
		}

		if (syncState && syncState.workflows.length > 0 && updatedCount > 0) {
			const now = new Date().toISOString()
			const merged = new Map(this.storeLegacy ? syncState.previous : [])
			for (const w of syncState.workflows) {
				merged.set(w.name, {
					name: w.name,
					locale: w.locale,
					hash: SkillManifest.hashContent(w.content),
					updatedAt: now,
				})
			}
			await syncState.manifest.save(syncState.manifestUri, Array.from(merged.values()))
		}

		const colEditor = t(InstallApp.UI.editor)
		const colStatus = t(InstallApp.UI.status)
		const colConfigPath = t(InstallApp.UI.config_path)
		const statusConfigured = `✅ ${t(InstallApp.UI.configured)}`
		const statusNotDetected = `⚪ ${t(InstallApp.UI.not_detected)}`

		const tableData = editors.map((e) => ({
			[colEditor]: e.name,
			[colStatus]: e.detected ? statusConfigured : statusNotDetected,
			[colConfigPath]: e.configUri,
		}))

		const pkg = await this.$db.loadDocument('@app/package', {}).catch(() => ({}))
		const version = pkg?.version ? ` v${pkg.version}` : ''

		yield render('Table', {
			UI: `${t(InstallApp.UI.title)}${version}`,
			columns: [colEditor, colStatus, colConfigPath],
			data: tableData,
			interactive: false,
		})

		yield show(t(InstallApp.UI.complete, { count: updatedCount }), 'success')

		return result({
			status: 'ok',
			updatedCount,
			editors,
		})
	}
}
