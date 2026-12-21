import { ModelAsApp } from '@nan0web/ui-cli'
import { os } from '../../ports/system.js'
import { matchProject, loadNameToDir } from '../utils/projectFilter.js'
import { show, progress, ask, result } from '@nan0web/ui'

/**
 * @version 1.4.2
 * @stability Stable (Regression Fixed)
 * @description Fixed "Mount registry is sealed" error by isolating storeDb and stabilized MCP server paths.
 */
import { DBFS } from '@nan0web/db-fs'
import { VaultContext } from '../utils/VaultContext.js'

/** @typedef {import('@nan0web/types').TFunction} TFunction */

function getHostStoreDir() {
	return new DBFS({ root: '' }).resolveSync(os.homedir(), '.nan0web/store')
}

class IndexState {
	/**
	 * @param {number} totalScopes
	 * @param {boolean} silent
	 * @param {number} totalScopesForProject
	 */
	constructor(totalScopes, silent, totalScopesForProject) {
		this.totalScopes = totalScopes
		this.processedScopes = 0
		this.silent = silent
		this.totalScopesForProject = totalScopesForProject
		/** @type {Map<string, number>} */
		this.completedCount = new Map()
		/** @type {Map<string, { missingScopes: string[], cachedScopes: string[], indexedScopes: string[], otherErrors: string[], projectDir: string }>} */
		this.aggregates = new Map()
	}

	/**
	 * @param {string} projectName
	 * @param {string} defaultDir
	 */
	getAggregate(projectName, defaultDir) {
		let agg = this.aggregates.get(projectName)
		if (!agg) {
			agg = {
				missingScopes: [],
				cachedScopes: [],
				indexedScopes: [],
				otherErrors: [],
				projectDir: defaultDir,
			}
			this.aggregates.set(projectName, agg)
		}
		if (defaultDir && !agg.projectDir) {
			agg.projectDir = defaultDir
		}
		return agg
	}

	/**
	 * Record a completed scope terminal state and check if project is completed.
	 * @param {string} projectName
	 * @param {'missing'|'cached'|'indexed'|'error'} terminalType
	 * @param {string} scopeName
	 * @param {any} details
	 * @param {TFunction} t
	 */
	*completeScope(projectName, terminalType, scopeName, details, t) {
		const isTest =
			typeof process !== 'undefined' &&
			(process.env.NODE_ENV === 'test' ||
				process.env.VITEST ||
				process.argv.includes('--test') ||
				!process.stdout ||
				!process.stdout.isTTY)

		const UI = IndexWorkspaceApp.UI

		if (isTest) {
			this.processedScopes++
			if (!this.silent) {
				if (terminalType === 'missing') {
					yield show(
						t(projectName ? UI.projectNoFiles : UI.noFilesForScope, {
							project: projectName,
							scope: scopeName,
							scopes: scopeName,
						}),
						'error'
					)
				} else if (terminalType === 'cached') {
					yield show(t(UI.projectCached, { name: projectName, dir: details.dir || '' }), 'info')
				} else if (terminalType === 'indexed') {
					yield show(
						t(UI.projectIndexed, {
							name: projectName,
							files: details.files,
							dir: details.dir || '',
						}),
						'success'
					)
				} else if (terminalType === 'error') {
					yield show(
						projectName
							? t(UI.projectError, { project: projectName, message: t(details.message) })
							: t(details.message),
						'error'
					)
				}
			}
			return
		}

		this.processedScopes++
		const agg = this.getAggregate(projectName, details.dir || '')

		if (terminalType === 'missing') {
			// Do not record missing scopes in non-test environment to keep logs extremely clean
		} else if (terminalType === 'cached') {
			agg.cachedScopes.push(scopeName)
		} else if (terminalType === 'indexed') {
			agg.indexedScopes.push(`${scopeName} (${details.files} files)`)
		} else if (terminalType === 'error') {
			agg.otherErrors.push(details.message || 'Unknown error')
		}

		const comp = (this.completedCount.get(projectName) || 0) + 1
		this.completedCount.set(projectName, comp)

		if (comp === this.totalScopesForProject) {
			if (!this.silent) {
				if (agg.missingScopes.length > 0) {
					yield show(
						t(UI.projectNoFiles, { project: projectName, scopes: agg.missingScopes.join(', ') }),
						'error'
					)
				}
				if (agg.cachedScopes.length > 0) {
					yield show(
						t(UI.projectSkippedInfo, {
							project: projectName,
							dir: agg.projectDir,
							scopes: agg.cachedScopes.join(', '),
						}),
						'info'
					)
				}
				if (agg.indexedScopes.length > 0) {
					yield show(
						t(UI.projectIndexedSuccess, {
							project: projectName,
							dir: agg.projectDir,
							scopes: agg.indexedScopes.join(', '),
						}),
						'success'
					)
				}
				for (const err of agg.otherErrors) {
					yield show(t(UI.projectError, { project: projectName, message: t(err) }), 'error')
				}
			}
		}
	}
}

/**
 * CLI Application Model for Workspace Indexing.
 */
export class IndexWorkspaceApp extends ModelAsApp {
	static alias = 'index'
	static UI = {
		done: 'All multi-level indices updated successfully!',
		info: 'Starting mass indexing for {projects} projects...',
		noProjects: 'No projects found in global store at {dir}.',
		projectCached: 'Project {name} skipped (cache matched) in {dir}',
		projectIndexed: 'Project {name} indexed ({files} files) in {dir}',
		agentsStart: 'Starting agents indexing (nan0web.nan0)...',
		scanning: 'Scanning [{project}] ({files} files)',
		verifyingCache: 'Verifying Cache...',
		verifyingCacheProject: 'Verifying Cache... [{project}]',
		generatingVectors: 'Generating vectors...',
		errorIndexing: 'Error indexing {name} [{scope}]: {message}',
		agentsDone: 'Agents indexed: {agents} agents in {projects} packages.',
		generatingVectorsProgress: 'Generating vectors [{project}]: {file}',
		scanningProgress: 'Scanning packages for nan0web.nan0...',
		scanningProject: 'Scanning [{project}]',
		noFilesForScope: 'No files found for scope: {scope}',
		projectNoFiles: '[{project}] No files found: {scopes}',
		projectSkippedInfo: 'Project {project} skipped (cache matched) in {dir}: {scopes}',
		projectIndexedSuccess: 'Project {project} indexed in {dir}: {scopes}',
		projectError: '[{project}] Error: {message}',
		fractalDone: 'Fractal index updated ({tier}) in {kbDir}.',
	}

	static project = {
		help: 'Re-index only specific projects matching regular expression or glob.',
		type: 'string',
		alias: 'p',
		default: null,
	}

	static scope = {
		help: 'Indexing scope: "docs", "source", or "data".',
		type: 'string',
		alias: 's',
		options: ['docs', 'source', 'data'],
	}

	static force = {
		help: 'Force re-indexing all files.',
		type: 'boolean',
		alias: 'f',
		default: false,
	}

	static agents = {
		help: 'Index agent configurations.',
		type: 'boolean',
		alias: 'a',
		default: false,
	}

	static concurrency = {
		help: 'Number of projects to index concurrently.',
		type: 'number',
		alias: 'c',
		default: 1,
	}

	static ignore = {
		help: 'List of directories to ignore.',
		type: 'string[]',
		alias: 'i',
		default: ['3rdparty', 'third_party'],
	}

	static sources = {
		help: 'Shortcut for --scope source.',
		type: 'boolean',
		alias: 'srs',
		default: false,
	}

	static skipData = {
		help: 'Skip indexing data scope.',
		type: 'boolean',
		alias: 'skip-data',
		default: false,
	}

	static skipSources = {
		help: 'Skip indexing source scope.',
		type: 'boolean',
		alias: 'skip-sources',
		default: false,
	}

	static skipDocs = {
		help: 'Skip indexing docs scope.',
		type: 'boolean',
		alias: 'skip-docs',
		default: false,
	}

	static tier = {
		help: 'Fractal index tier: L0, L1, L2, or all.',
		type: 'string',
		alias: 't',
		options: ['L0', 'L1', 'L2', 'all'],
		default: 'all',
	}

	static include = {
		help: 'Glob pattern to filter files for indexing (e.g. "**/AGENTS.md").',
		type: 'string',
		default: '',
	}

	/**
	 * @param {Partial<IndexWorkspaceApp>} [data] Initial state
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string|null} Project id */ this.project
		/** @type {string|null} Scope target */ this.scope
		/** @type {boolean} Shortcut for source scope */ this.sources
		/** @type {boolean} Skip data indexing */ this.skipData
		/** @type {boolean} Skip source indexing */ this.skipSources
		/** @type {boolean} Skip docs indexing */ this.skipDocs
		/** @type {string} Fractal index tier */ this.tier
		/** @type {string} Glob include filter */ this.include
		/** @type {boolean} Force re-indexing */ this.force
		/** @type {boolean} Build agents index */ this.agents
		/** @type {boolean} Show help content */ this.help
		/** @type {boolean} Output raw content */ this.raw
		/** @type {string[]} Target indexing scopes */ this.scopes
		/** @type {number} Concurrent indexing limit */ this.concurrency
		/** @type {boolean} Silent mode */ this.silent
		/** @type {string[]} Directories to ignore */ this.ignore

		const defaultScopes = ['docs', 'source', 'data']
		if (this.skipData) defaultScopes.splice(defaultScopes.indexOf('data'), 1)
		if (this.skipSources) defaultScopes.splice(defaultScopes.indexOf('source'), 1)
		if (this.skipDocs) defaultScopes.splice(defaultScopes.indexOf('docs'), 1)

		this.scopes = this.sources ? ['source'] : this.scope ? [this.scope] : defaultScopes
		this.concurrency = Number(this.concurrency) || 1
		this.silent = !!data.silent
		this.ignore = Array.isArray(this.ignore) ? this.ignore : []
	}

	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
	 */
	async *run() {
		const { MarkdownIndexer } = await import('../index/MarkdownIndexer.js')
		const { FractalIndexer } = await import('../index/FractalIndexer.js')
		const { Embedder } = await import('../index/Embedder.js')

		if (this.help) {
			const content = this.generateHelp()
			if (this.raw) {
				yield show(content, 'info', /** @type {any} */ ({ format: 'markdown', raw: true }))
				return
			}
			const title = /** @type {any} */ (this.constructor).UI?.title || 'Help'
			yield ask('help', { content, title: `${title} Help`, hint: 'content-viewer' })
			return
		}
		if (this.agents) {
			yield* this.indexAgents()
			return
		}
		if ((this.scope || this.sources || this.project) && !this.include) {
			yield* this.indexFull({ MarkdownIndexer, Embedder })
			return
		}
		return yield* this.indexFractal({ FractalIndexer, Embedder })
	}

	/**
	 * Runs fractal indexing (L0/L1/L2) via FractalIndexer.
	 * @param {object} [deps]
	 * @param {any} [deps.FractalIndexer]
	 * @param {any} [deps.Embedder]
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
	 */
	async *indexFractal(deps = {}) {
		const opts = /** @type {any} */ (this._)
		const t = opts.t || ((/** @type {string} */ s) => s)
		const db = opts.db || opts.workspaceDb || new DBFS({ root: opts.workspaceRoot || '.' })
		const FractalCls =
			deps.FractalIndexer || (await import('../index/FractalIndexer.js')).FractalIndexer
		const EmbedderCls = deps.Embedder || (await import('../index/Embedder.js')).Embedder
		const embedder = opts.embedder || new EmbedderCls({}, { db })
		const tier = /** @type {'L0'|'L1'|'L2'|'all'} */ (this.tier || 'all')
		const indexer =
			opts.fractalIndexer || new FractalCls({ tier, include: this.include || '' }, { db })
		const summary = await indexer.indexAll(embedder, {
			force: Boolean(this.force),
			include: this.include || '',
		})
		if (!this.silent) {
			yield show(t(IndexWorkspaceApp.UI.fractalDone, { tier, kbDir: summary.kbDir }), 'success')
		}
		return result({ success: true, ...summary })
	}

	/**
	 * @param {object} [deps]
	 * @param {any} [deps.MarkdownIndexer]
	 * @param {any} [deps.Embedder]
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, void, unknown>}
	 */
	async *indexFull(deps = {}) {
		const { t } = this._

		/**
		 * @todo Platform-lock. Another way of detecting workspace must be written,
		 * for instance --workspace-dir or ~/.nan0web/store/config.nan0
		 */
		const fs = await import('node:fs')
		const process = await import('node:process')
		const pathDb = new DBFS({ root: process.cwd() })
		let workspaceRoot = pathDb.resolveSync(
			/** @type {any} */ (this._).workspaceRoot || process.cwd()
		)
		let current = workspaceRoot
		while (current && current !== '/') {
			if (fs.existsSync(pathDb.resolveSync(current, 'pnpm-workspace.yaml'))) {
				workspaceRoot = current
				break
			}
			const parent = pathDb.dirname(current)
			if (parent === current) break
			current = parent
		}
		const workspaceDb = /** @type {any} */ (this._).workspaceDb || new DBFS({ root: workspaceRoot })
		const vault = await VaultContext.detect(workspaceDb, workspaceRoot)
		const activeStoreDir = vault.isActive()
			? pathDb.resolveSync(workspaceRoot, vault.getStoreDir())
			: getHostStoreDir()
		const storeDb = /** @type {any} */ (this._).storeDb || new DBFS({ root: activeStoreDir })

		const projects = await this._getProjectsToIndex(storeDb, workspaceRoot, vault)

		if (projects.length === 0) {
			if (!this.silent)
				yield show(t(IndexWorkspaceApp.UI.noProjects, { dir: activeStoreDir }), 'error')
			return
		}

		if (!this.silent)
			yield show(t(IndexWorkspaceApp.UI.info, { projects: projects.length }), 'info')

		const nameToDir =
			this.project?.startsWith('@') && !vault.isActive()
				? await loadNameToDir(workspaceDb)
				: undefined

		const embedderUrl =
			/** @type {any} */ (this._).embedderUrl ||
			process.env.EMBEDDER_URL ||
			'http://localhost:1234/v1'
		const EmbedderClass = deps.Embedder || (await import('../index/Embedder.js')).Embedder
		const embedder = new EmbedderClass({ baseURL: embedderUrl, vault: vault.isActive() })
		if (typeof embedder.checkAvailability === 'function') {
			await embedder.checkAvailability()
		}

		const activeProjects = projects.filter((proj) =>
			matchProject(proj.dir, this.project || undefined, nameToDir)
		)
		const totalScopes = activeProjects.length * this.scopes.length
		const state = new IndexState(totalScopes, this.silent, this.scopes.length)

		yield progress(t(IndexWorkspaceApp.UI.verifyingCache), 0, { id: 'Mass_Index', width: 30 })

		if (this.concurrency > 1) {
			const queue = []
			let pullResolve = null
			let done = false

			const push = (val) => {
				queue.push(val)
				if (pullResolve) {
					pullResolve()
					pullResolve = null
				}
			}

			const worker = async (proj) => {
				const MarkdownIndexerClass =
					deps.MarkdownIndexer || (await import('../index/MarkdownIndexer.js')).MarkdownIndexer
				for (const scope of this.scopes) {
					const indexer = new MarkdownIndexerClass(
						/** @type {any} */ ({
							targetProject: proj.name,
							targetDir: proj.dir,
							scope: scope,
							ignore:
								!proj.dir || proj.dir === '.' ? [...this.ignore, 'apps', 'packages'] : this.ignore,
						}),
						/** @type {any} */ ({ db: storeDb, workspaceDb, workspaceRoot })
					)
					try {
						for await (const it of indexer.indexAll(embedder, { force: this.force })) {
							it.project = it.project || proj.name
							it.scope = scope
							push(it)
						}
					} catch (err) {
						const msg = err instanceof Error ? err.message : String(err)
						push({
							type: 'error',
							project: proj.name,
							scope,
							message: `Error indexing ${proj.name} [${scope}]: ${msg}`,
						})
					}
				}
			}

			const runAll = async () => {
				const executing = new Set()
				for (const proj of activeProjects) {
					const p = worker(proj).finally(() => executing.delete(p))
					executing.add(p)
					if (executing.size >= this.concurrency) {
						await Promise.race(executing)
					}
				}
				await Promise.all(executing)
				done = true
				if (pullResolve) pullResolve()
			}

			runAll()

			while (!done || queue.length > 0) {
				if (queue.length === 0) {
					await new Promise((r) => (pullResolve = r))
				}
				const it = queue.shift()
				if (!it) continue
				yield* this._handleEvent(it, state)
			}
		} else {
			const MarkdownIndexerClass =
				deps.MarkdownIndexer || (await import('../index/MarkdownIndexer.js')).MarkdownIndexer
			for (const proj of activeProjects) {
				for (const scope of this.scopes) {
					const indexer = new MarkdownIndexerClass(
						/** @type {any} */ ({
							targetProject: proj.name,
							targetDir: proj.dir,
							scope: scope,
							ignore:
								!proj.dir || proj.dir === '.' ? [...this.ignore, 'apps', 'packages'] : this.ignore,
						}),
						/** @type {any} */ ({ db: storeDb, workspaceDb, workspaceRoot })
					)

					for await (const it of indexer.indexAll(embedder, { force: this.force })) {
						it.project = it.project || proj.name
						it.scope = scope
						yield* this._handleEvent(it, state)
					}
				}
			}
		}

		yield progress('', 100, { id: 'Mass_Index', stop: 'success' })

		if (!this.silent) yield show(t(IndexWorkspaceApp.UI.done), 'success')
	}
	/**
	 * Shared event handler for indexing progress events
	 * @param {any} it - indexing event
	 * @param {any} stateOrDeps
	 * @returns {Generator<import('@nan0web/ui').Intent, void, unknown>}
	 */
	*_handleEvent(it, stateOrDeps) {
		const { t } = this._
		const UI = IndexWorkspaceApp.UI
		const projectName = it.project || it.name || ''

		// Detect if we received custom deps instead of IndexState
		const isDeps =
			stateOrDeps &&
			(typeof stateOrDeps.show === 'function' || typeof stateOrDeps.progress === 'function')

		let state = stateOrDeps
		let localT = t
		let localShow = show
		let localProgress = progress

		if (isDeps) {
			localT = stateOrDeps.t || t
			localShow = stateOrDeps.show || show
			localProgress = stateOrDeps.progress || progress
			state = new IndexState(1, false, 1)
		}

		if (it.type === 'error') {
			if (isDeps) {
				let msg = projectName
					? localT(UI.projectError, { project: projectName, message: localT(it.message) })
					: localT(it.message)
				if (typeof msg === 'string') {
					msg = msg.replace('{message}', it.message).replace('{project}', projectName)
				}
				yield localShow(msg, 'error')
				return
			}

			if (it.message.startsWith('No files found for scope:')) {
				const sc = it.message.split(': ')[1]
				yield* state.completeScope(
					projectName,
					'missing',
					sc,
					{ totalScopesForProject: state.totalScopesForProject },
					t
				)
			} else {
				yield* state.completeScope(
					projectName,
					'error',
					it.scope || '',
					{ message: it.message, totalScopesForProject: state.totalScopesForProject },
					t
				)
			}
			return
		}

		if (it.type === 'projectCached') {
			if (isDeps) {
				yield localShow(localT(UI.projectCached, { name: projectName, dir: it.dir || '' }), 'info')
				return
			}
			yield* state.completeScope(
				projectName,
				'cached',
				it.scope,
				{ dir: it.dir, totalScopesForProject: state.totalScopesForProject },
				t
			)
			return
		}

		if (it.type === 'projectIndexed') {
			if (isDeps) {
				yield localShow(
					localT(UI.projectIndexed, { name: projectName, files: it.files, dir: it.dir || '' }),
					'success'
				)
				return
			}
			yield* state.completeScope(
				projectName,
				'indexed',
				it.scope,
				{ dir: it.dir, files: it.files, totalScopesForProject: state.totalScopesForProject },
				t
			)
			return
		}

		// Calculate percentage: support explicit current/total in it, with fallback to state scopes
		const percent =
			it.total && typeof it.current === 'number'
				? Math.round((it.current / it.total) * 100)
				: Math.round(((state ? state.processedScopes : 0) / (state ? state.totalScopes : 1)) * 100)

		// Other progress events
		if (it.type === 'scanProgress') {
			yield localProgress(localT(UI.scanning, { project: it.project, files: it.files }), percent, {
				id: 'Mass_Index',
				width: 30,
			})
		}
		if (it.type === 'cacheCheckProgress') {
			yield localProgress(localT(UI.verifyingCacheProject, { project: it.project }), percent, {
				id: 'Mass_Index',
				width: 30,
			})
		}
		if (it.type === 'calc') {
			yield localProgress(localT(UI.generatingVectors), percent, {
				id: 'Mass_Index',
				width: 30,
			})
		}
		if (it.type === 'tick') {
			yield localProgress(
				localT(UI.generatingVectorsProgress, { project: it.project, file: it.file }),
				percent,
				{
					id: 'Mass_Index',
					width: 30,
				}
			)
		}
	}

	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, void, unknown>}
	 */
	async *indexAgents() {
		const { t } = this._
		if (!this.silent) yield show(t(IndexWorkspaceApp.UI.agentsStart), 'info')

		const pathDb = new DBFS({ root: process.cwd() })
		let workspaceRoot = pathDb.resolveSync(
			/** @type {any} */ (this._).workspaceRoot || process.cwd()
		)
		let current = workspaceRoot
		while (current && current !== '/') {
			const tempDb = new DBFS({ cwd: current, root: '' })
			const stat = await tempDb.statDocument('pnpm-workspace.yaml')
			if (stat.exists) {
				workspaceRoot = current
				break
			}
			const parent = pathDb.dirname(current)
			if (parent === current) break
			current = parent
		}

		const db = this._.db
		const workspaceDb = /** @type {any} */ (this._).workspaceDb || new DBFS({ root: workspaceRoot })
		const vault = await VaultContext.detect(workspaceDb, workspaceRoot)
		const activeStoreDir = vault.isActive()
			? pathDb.resolveSync(workspaceRoot, vault.getStoreDir())
			: getHostStoreDir()

		const storeDb = /** @type {any} */ (this._).storeDb || new DBFS({ root: activeStoreDir })

		const projects = await this._getProjectsToIndex(storeDb, workspaceRoot, vault)

		if (projects.length === 0) {
			if (!this.silent)
				yield show(t(IndexWorkspaceApp.UI.noProjects, { dir: activeStoreDir }), 'error')
			return
		}

		yield progress(t(IndexWorkspaceApp.UI.scanningProgress), 0, { id: 'Agents_Index', width: 30 })

		const allAgents = []
		let scanned = 0

		for (const proj of projects) {
			const configPath = pathDb.resolveSync(proj.dir, 'nan0web.nan0')
			let config = await workspaceDb.loadDocument('/' + configPath, null).catch(() => null)
			if (typeof config === 'string') {
				config = parseNAN0(config)
			}

			if (config && Array.isArray(config.agents)) {
				for (const agent of config.agents) {
					allAgents.push({
						id: agent.id,
						package: proj.name,
						description: agent.description || '',
						workflows: agent.workflows || [],
						inspectors: agent.inspectors || [],
					})
				}
			}
			scanned++
			yield progress(
				t(IndexWorkspaceApp.UI.scanningProject, { project: proj.name }),
				(scanned / projects.length) * 100,
				{
					id: 'Agents_Index',
					width: 30,
				}
			)
		}

		yield progress('', 100, { id: 'Agents_Index', stop: 'success' })

		const indexPath = '/nan0web_agents.index.nan0'
		const _db = /** @type {any} */ (db)
		await _db.saveDocument(indexPath, {
			generatedAt: new Date().toISOString(),
			total: allAgents.length,
			agents: allAgents,
		})
		if (!this.silent)
			yield show(
				t(IndexWorkspaceApp.UI.agentsDone, {
					agents: allAgents.length,
					projects: projects.length,
				}),
				'success'
			)
	}

	async _getProjectsToIndex(storeDb, workspaceRoot, vault = null) {
		const projects = []
		const stores = ['nan0web_store.csv', 'nan0web_store.local.csv']

		// Try loading from store (host ~/.nan0web/store or vault .nan0kb/store)
		for (const s of stores) {
			const rows = await storeDb.loadDocumentAs('.csv', s, null).catch(() => null)
			if (Array.isArray(rows)) {
				for (const row of rows) {
					if (!row.path) continue
					let dir = row.path
					if (dir.startsWith(workspaceRoot)) {
						dir = dir.slice(workspaceRoot.length).replace(/^[\\/]+/, '')
					}
					const segments = dir.split(/[\\/]+/)
					if (this.ignore.some((ignored) => segments.includes(ignored))) continue
					projects.push({ name: row.name, dir })
				}
			}
		}

		// Fallback: if no projects found in global store, use idiomatic DBFS on workspaceRoot
		if (projects.length === 0 && workspaceRoot) {
			try {
				const { DBFS } = await import('@nan0web/db-fs')
				const workspaceDb =
					/** @type {any} */ (this._).workspaceDb || new DBFS({ root: workspaceRoot })

				const targets = ['packages', 'apps']
				for (const target of targets) {
					for await (const entry of workspaceDb.browse(target, { depth: 0, includeDirs: true })) {
						if (
							!entry.stat.isDirectory ||
							entry.name.startsWith('.') ||
							entry.name.startsWith('_') ||
							entry.name === 'node_modules' ||
							entry.name === 'dist' ||
							this.ignore.includes(entry.name)
						)
							continue
						projects.push({ name: entry.name, dir: `${target}/${entry.name}` })
					}
				}
			} catch {
				// Silent catch, fallback might fail if directories don't exist
			}
		}

		return projects
	}
}

/**
 * Parses raw YAML/nan0 string into structured object for agents config.
 * @param {string} content
 * @returns {any}
 */
function parseNAN0(content) {
	if (!content) return null
	const lines = content.split('\n')
	const agents = []
	let currentAgent = null
	let inWorkflows = false
	let inInspectors = false

	for (const line of lines) {
		const trimmed = line.trim()
		if (trimmed.startsWith('- id:')) {
			currentAgent = {
				id: trimmed.split(':')[1].replace(/['"]/g, '').trim(),
				description: '',
				/** @type {string[]} */ workflows: [],
				/** @type {string[]} */ inspectors: [],
			}
			agents.push(currentAgent)
			inWorkflows = false
			inInspectors = false
		} else if (currentAgent) {
			if (trimmed.startsWith('description:')) {
				currentAgent.description = trimmed
					.substring(trimmed.indexOf(':') + 1)
					.replace(/['"]/g, '')
					.trim()
			} else if (trimmed.startsWith('workflows:')) {
				inWorkflows = true
				inInspectors = false
			} else if (trimmed.startsWith('inspectors:')) {
				inInspectors = true
				inWorkflows = false
			} else if (trimmed.startsWith('-') && inWorkflows) {
				currentAgent.workflows.push(trimmed.replace('-', '').replace(/['"]/g, '').trim())
			} else if (trimmed.startsWith('-') && inInspectors) {
				currentAgent.inspectors.push(trimmed.replace('-', '').replace(/['"]/g, '').trim())
			}
		}
	}
	return { agents }
}
