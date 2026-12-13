import { ModelAsApp, result, show, render } from '@nan0web/ui'
import { ArchitectureAuditor } from './ArchitectureAuditor.js'
import { ReleaseAuditor } from './ReleaseAuditor.js'
import { StackDetector } from '../StackDetector.js'
import { JsAuditorDiscovery } from './js/JsAuditorDiscovery.js'

const AUDITOR_RULES = {
	domain: [
		{
			key: 'model_location',
			level: 'error',
			desc: 'Model subclasses must reside in src/domain/ or src/app/',
		},
		{
			key: 'raw_fs / raw_path / platform_import',
			level: 'error',
			desc: 'Forbids node:fs, node:path, child_process, os, http in src/domain/ (use this.$db / src/ports/)',
		},
		{
			key: 'class_field',
			level: 'error',
			desc: 'Forbids ES class fields outside constructor in Model subclasses',
		},
		{
			key: 'missing_constructor_field',
			level: 'error',
			desc: 'Every static schema field must be declared as /** @type {T} Description */ this.<field> in constructor',
		},
		{
			key: 'missing_field_description',
			level: 'warn',
			desc: 'Every this.<field> in Model constructor must have a JSDoc description after @type (rules.missing_field_description)',
		},
		{
			key: 'missing_model_options_jsdoc',
			level: 'warn',
			desc: 'Model / ModelAsApp constructor must type data with Partial<Model> and options with Partial<ModelOptions> / Partial<ModelAsAppOptions>',
		},
		{
			key: 'hardcoded_field_init',
			level: 'error',
			desc: 'Forbids hardcoded initialization (this.field = ...) over super(data, options) in Model constructor',
		},
		{
			key: 'duplicate_underscore_field',
			level: 'error',
			desc: 'Forbids duplicating Model schema fields into this._.<field> in constructor',
		},
		{
			key: 'explicit_db_extension',
			level: 'warn',
			desc: 'Warns on explicit .nan0/.yaml/.json extensions in db.saveDocument/loadDocument',
		},
	],
	phase: [
		{
			key: 'phase.seed',
			level: 'error',
			desc: 'Requires package.json, README.md, and src/index.js',
		},
		{
			key: 'phase.design',
			level: 'error',
			desc: 'Requires project.md and domain models in src/domain/',
		},
		{
			key: 'phase.stable',
			level: 'error',
			desc: 'Requires unit tests (*.test.js) and play/ sandbox',
		},
		{
			key: 'phase.production',
			level: 'error',
			desc: 'Requires types/*.d.ts, ProvenDocs, and clean test:all',
		},
	],
	hygiene: [
		{
			key: 'scripts.test / build / lint / test:all',
			level: 'error',
			desc: 'Verifies mandatory npm scripts and prebuild cleanup in package.json',
		},
		{
			key: 'knip / .npmignore',
			level: 'warn',
			desc: 'Checks dead-code detection script and package publish hygiene',
		},
	],
	exports: [
		{
			key: 'src/index.js',
			level: 'error',
			desc: 'Verifies main package gateway and named exports',
		},
		{
			key: 'src/domain/index.js',
			level: 'error',
			desc: 'Verifies domain facade exports when src/domain/ exists',
		},
		{
			key: 'package.json#exports',
			level: 'error',
			desc: 'Validates exports map and types/*.d.ts declarations',
		},
	],
	verification: [
		{ key: 'tests_exist', level: 'error', desc: 'Requires *.test.js or *.story.js files' },
		{
			key: 'describe_it_style',
			level: 'error',
			desc: 'Enforces describe/it blocks over flat test() calls',
		},
		{
			key: 'playground / provendoc / snapshots',
			level: 'warn',
			desc: 'Checks play/ sandbox, src/docs/README.md.js, and snapshots/',
		},
	],
	circular: [
		{
			key: 'circular_deps',
			level: 'error',
			desc: 'Detects circular import chains in source files via madge',
		},
	],
	release: [
		{
			key: 'release_artifacts',
			level: 'error',
			desc: 'Validates task.md, task.spec.js, and user.md in active releases/',
		},
	],
}

/**
 * ListAuditorsApp — Lists registered auditors and their descriptions/scopes.
 */
export class ListAuditorsApp extends ModelAsApp {
	static alias = 'list'

	static detail = {
		type: 'boolean',
		help: 'Show detailed information about each auditor and its inspect.config.nan0 key',
		default: false,
	}

	static target = {
		type: 'string',
		help: 'Specific auditor alias or class name to inspect',
		default: '',
	}

	static UI = {
		title: '📋 Registered Architecture Auditors',
		description: 'Catalog of registered auditors, aliases, and architectural responsibilities.',
		header_alias: 'Config Key',
		header_name: 'Auditor',
		header_description: 'Description',
	}

	/**
	 * @param {Partial<ListAuditorsApp>} [data={}]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Target directory */ this.dir
		/** @type {boolean} Show detailed auditor info */ this.detail
		/** @type {string} Specific auditor alias or name */ this.target
	}

	/**
	 * Collects all available auditors resolved for the target platform.
	 * @returns {Promise<Array<{ alias: string, name: string, title: string, description: string, options: string[] }>>}
	 */
	async _collectAuditors() {
		let platform = 'js'
		if (this._.db) {
			const detected = await StackDetector.detectPlatform(this._.db, this.dir || '.')
			if (detected !== 'unknown') platform = detected
		}

		const baseAuditors = new Set([
			ArchitectureAuditor,
			...(ArchitectureAuditor.command.options || []),
			ReleaseAuditor,
		])

		if (platform === 'js' && this._.db) {
			try {
				const discovery = new JsAuditorDiscovery({ dir: this.dir || '.' }, this._)
				const external = await discovery.discover(this.dir || '.')
				for (const ext of external) baseAuditors.add(ext)
			} catch {
				// Ignore discovery errors when listing
			}
		}

		const auditorsMap = new Map()
		for (const AuditorClass of baseAuditors) {
			const alias = String(AuditorClass.alias || '')
			if (!alias) continue
			if (platform === 'js' && AuditorClass.name.startsWith('Py')) continue
			if (platform === 'python' && AuditorClass.name.startsWith('Js')) continue
			const ActualClass =
				(await ArchitectureAuditor.getAuditorClass(AuditorClass, platform)) || AuditorClass
			const name = ActualClass.name
			const parentClass = Object.getPrototypeOf(ActualClass)
			const title =
				ActualClass.UI?.title || AuditorClass.UI?.title || parentClass?.UI?.title || name
			const description =
				ActualClass.UI?.description ||
				AuditorClass.UI?.description ||
				parentClass?.UI?.description ||
				AuditorClass.command?.help ||
				title
			const optionKeys = Object.keys(ActualClass).filter(
				(k) =>
					!['alias', 'UI', 'prototype', 'length', 'name'].includes(k) &&
					typeof ActualClass[k] === 'object' &&
					ActualClass[k] !== null &&
					'help' in ActualClass[k]
			)
			const existing = auditorsMap.get(alias)
			if (!existing || name.startsWith(platform === 'js' ? 'Js' : 'Py')) {
				auditorsMap.set(alias, { alias, name, title, description, options: optionKeys })
			}
		}

		return Array.from(auditorsMap.values())
	}

	/**
	 * Run the listing subcommand.
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const auditors = await this._collectAuditors()

		if (this.target) {
			const needle = String(this.target).trim().toLowerCase()
			const found = auditors.find(
				(a) => a.alias.toLowerCase() === needle || a.name.toLowerCase() === needle
			)
			if (!found) {
				yield show(`Unknown auditor: ${this.target}`, 'error')
				return result({ ok: false, auditors: [] })
			}
			yield show(`🔍 ${found.name} (${found.title})`, 'info')
			yield show(`   Config Key (inspect.config.nan0): ${found.alias}`, 'info')
			yield show(`   Description: ${found.description}`, 'info')
			const rules = AUDITOR_RULES[found.alias] || []
			if (rules.length > 0) {
				yield show('   Checks & Rules:', 'info')
				for (const r of rules) {
					yield show(`     • [${r.level}] ${r.key} — ${r.desc}`, 'info')
				}
			}
			if (found.options.length > 0) {
				yield show(`   CLI Options: ${found.options.join(', ')}`, 'info')
			}
			yield show(
				`   Config Example (inspect.config.nan0): skip: { ${found.alias}: "reason" }`,
				'info'
			)
			return result({ ok: true, auditors: [found] })
		}

		const tableData = auditors.map((a) => ({
			'Config Key': a.alias || '-',
			Auditor: a.name,
			Description: a.description || a.title,
		}))

		yield render('Table', {
			UI: ListAuditorsApp.UI.title,
			columns: ['Config Key', 'Auditor', 'Description'],
			data: tableData,
			interactive: false,
		})

		if (this.detail) {
			for (const a of auditors) {
				const opts = a.options.length > 0 ? ` | Options: ${a.options.join(', ')}` : ''
				yield show(
					`• ${a.name} (inspect.config.nan0: "${a.alias}") — ${a.description}${opts}`,
					'info'
				)
			}
		}

		return result({
			ok: true,
			auditors,
		})
	}
}
