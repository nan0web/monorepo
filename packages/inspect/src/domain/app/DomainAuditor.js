import { AuditorModel } from '../AuditorModel.js'
import { progress, result, show } from '@nan0web/ui'

/**
 * @typedef {Object} DomainError
 * @property {string} file File where the violation was found.
 * @property {string} error Error key for i18n.
 */

/**
 * DomainAuditor — Enforces Model-as-Schema strictness and domain isolation.
 */
export class DomainAuditor extends AuditorModel {
	static alias = 'domain'

	/** @type {Object<string, string>} UI messages for domain steps */
	static UI = {
		title: 'Domain Auditor',
		description:
			'Enforces Model-as-Schema strictness, constructor field types, and strict domain/UI isolation.',
		starting: 'Starting Domain Audit in {dir}...',
		scanning: 'Scanning for Model-as-Schema violations...',
		violation_found: 'Model class outside src/domain/ in {file}',
		class_field_found: 'Class field outside constructor in {file} (line {line})',
		raw_fs_found:
			'Direct fs import detected in domain file {file} (line {line}). Use injected db instead.',
		raw_path_found:
			'Direct path import detected in domain file {file} (line {line}). Use db methods instead.',
		explicit_extension_found:
			'Redundant explicit file extension in {method}("{path}") in {file} (line {line}). NaN0Web DB resolves formats polymorphically. Omit extension.',
		missing_model_options_jsdoc:
			'Missing or invalid constructor options JSDoc (expected Partial<ModelOptions> or ModelAsAppOptions) in {file} ({className}).',
		hardcoded_field_init:
			"Hardcoded initialization 'this.{field} = ...' over super(data, options) in {file} ({className}). Use '/** @type {...} Description */ this.{field}' declaration only.",
		duplicate_underscore_field:
			"Duplicate schema field 'this._.{field}' in constructor of {file} ({className}). Schema fields belong on 'this', not 'this._'.",
		bespoke_i18n_dir:
			"Bespoke i18n dictionary '{file}' is forbidden. Use data/_/t.nan0 and @nan0web/i18n (I18nDb) instead.",
		missing_i18n_data:
			"Package with ModelAsApp / static UI in '{file}' is missing data/_/t dictionary.",
		missing_i18n_dep:
			"Package with ModelAsApp / static UI is missing '@nan0web/i18n' dependency in package.json.",
		locale_branching_found:
			'Hardcoded locale branching in {file} (line {line}). Resolve translations via I18nDb / t() instead.',
		platform_not_detected: 'Platform not detected. Skipping domain checks.',
		domain_ok: 'Domain/UI separation: OK',
	}

	/**
	 * Runs the domain strictness audit.
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
	 */
	async *run() {
		const { t } = this._

		yield progress(
			t(DomainAuditor.UI.starting, { dir: this.dir }) || `Starting Domain Audit in ${this.dir}...`
		)
		yield progress(t(DomainAuditor.UI.scanning, {}) || 'Scanning for domain violations...')

		/** @type {DomainError[]} */
		const errors = []

		const gen = this.checkPlatformDomain(errors, t)
		let data = {}
		while (true) {
			const res = await gen.next()
			if (res.done) {
				data = res.value || {}
				break
			}
			yield res.value
		}

		return result({ ok: errors.length === 0, success: errors.length === 0, errors, ...data })
	}

	/**
	 * @abstract
	 * @param {DomainError[]} errors
	 * @param {import('@nan0web/i18n').TFunction} t
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
	 */
	async *checkPlatformDomain(errors, t) {
		yield show(t(DomainAuditor.UI.platform_not_detected), 'warn')
		return {}
	}
}
