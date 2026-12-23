import { AuditorModel } from '@nan0web/inspect'
import { progress, show, result } from '@nan0web/ui'
import { extract } from '../extract.js'

const EXCLUDE_DIRS = [
	'.git',
	'.nan0web',
	'node_modules',
	'dist',
	'build',
	'out',
	'target',
	'vendor',
	'.cache',
	'test',
	'tests',
	'play',
	'types',
	'examples',
	'scripts',
	'releases',
	'data',
	'docs',
	'coverage',
	'tmp',
]

/**
 * I18nInspector — Validates i18n compliance across the project.
 * Scans for translation keys and verifies they exist in the vocabulary.
 */
export class I18nInspector extends AuditorModel {
	static alias = 'i18n'
	static UI = {
		title: 'i18n Standard Audit',
		scanning: 'Scanning {dir} for i18n compliance...',
		missing_keys: 'Found {count} potentially missing i18n keys.',
		untranslated_key: 'Key "{key}" in {file} is not found in vocabulary "{locale}".',
		missing_base_vocab: 'Base vocabulary data/_/t is missing.',
		missing_langs: 'Languages config data/_/langs is missing or empty.',
		parity_missing_key: 'Locale "{locale}" is missing key "{key}" from base vocabulary.',
		ok: 'i18n standards: OK',
	}

	/**
	 * @param {any} data
	 * @param {any} options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
	}

	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const { db, t } = /** @type {any} */ (this._)
		const locale = /** @type {any} */ (this._).locale || 'uk'
		const targetDir = this.dir || '.'
		let absDir = targetDir
		if (!absDir.startsWith('@') && !absDir.startsWith('/') && !absDir.startsWith('~')) {
			absDir = `@app/${absDir.replace(/^\.\//, '')}`
		}
		// Ensure no trailing slash for consistent readDir behavior
		if (absDir.endsWith('/') && absDir.length > 1) {
			absDir = absDir.slice(0, -1)
		}

		yield progress(t(I18nInspector.UI.scanning, { dir: absDir }))

		const allFiles = []
		const collect = async (dir) => {
			try {
				// We use depth: 0 to prevent internal recursion in db.readDir
				// and handle it manually to skip excluded directories effectively.
				for await (const entry of db.readDir(dir, { depth: 0, includeDirs: true })) {
					const entryName = entry.name
					if (!entryName || entryName.startsWith('.') || EXCLUDE_DIRS.includes(entryName)) {
						continue
					}

					const fullPath =
						entry.path || (dir.endsWith('/') ? `${dir}${entryName}` : `${dir}/${entryName}`)
					const isDir = entry.stat?.isDirectory || entry.isDirectory

					if (isDir) {
						await collect(fullPath)
					} else if (/\.(js|ts|jsx|tsx)$/.test(entryName) && !entryName.includes('.test.')) {
						allFiles.push(fullPath)
					}
				}
			} catch (e) {
				// Silently skip
			}
		}

		await collect(absDir)
		yield progress(t(I18nInspector.UI.scanning, { dir: `${absDir} (${allFiles.length} files)` }))

		// Load base & locale vocabulary and check parity
		const resolve = (rel) =>
			db.resolveSync ? db.resolveSync(absDir, rel) : `${absDir === '/' ? '' : absDir}/${rel}`
		const baseDoc = await db.loadDocument(resolve('data/_/t')).catch(() => null)
		const baseVocab = this._toVocabMap(baseDoc)
		const vocabDoc = await db.loadDocument(resolve(`data/${locale}/_/t`)).catch(() => null)
		const vocabulary = { ...baseVocab, ...this._toVocabMap(vocabDoc) }
		const vocabKeys = new Set(Object.keys(vocabulary))

		let missingCount = 0
		for await (const intent of this._checkParity(resolve, db, t, baseDoc, baseVocab)) {
			missingCount++
			yield intent
		}
		let processed = 0

		for (const file of allFiles) {
			processed++

			const fileLabel = file.length > 50 ? '...' + file.substring(file.length - 47) : file
			yield progress(
				t(I18nInspector.UI.scanning, { dir: `${fileLabel} [${processed}/${allFiles.length}]` })
			)

			const doc = await db.loadDocument(file).catch(() => null)
			const content =
				typeof doc === 'object' && doc ? doc.content || doc.value || '' : String(doc || '')

			if (typeof content === 'string') {
				const isModelFile = file.includes('/domain/') || file.endsWith('Model.js')
				const keys = extract(content, { onlyCalls: !isModelFile })
				for (const key of keys) {
					if (!vocabKeys.has(key)) {
						missingCount++
						yield show(t(I18nInspector.UI.untranslated_key, { key, file, locale }), 'error')
					}
				}
			}
		}

		if (missingCount > 0) {
			return result({ success: false, errors: missingCount })
		}

		yield show(t(I18nInspector.UI.ok, {}), 'success')
		return result({ success: true })
	}

	/**
	 * Normalizes a loaded DB document into a flat key-value vocabulary map.
	 * @param {any} doc
	 * @returns {Record<string, any>}
	 */
	_toVocabMap(doc) {
		if (!doc || typeof doc !== 'object') return {}
		const raw = doc.value || doc.content || doc
		return raw && typeof raw === 'object' ? raw : {}
	}

	/**
	 * Checks presence of data/_/t, data/_/langs, and key parity across locales.
	 * @param {(rel: string) => string} resolve
	 * @param {any} db
	 * @param {import('@nan0web/types').TFunction} t
	 * @param {any} baseDoc
	 * @param {Record<string, any>} baseVocab
	 */
	async *_checkParity(resolve, db, t, baseDoc, baseVocab) {
		if (!baseDoc || typeof baseDoc !== 'object') {
			yield show(t(I18nInspector.UI.missing_base_vocab, {}), 'error')
			return
		}
		const langsDoc = await db.loadDocument(resolve('data/_/langs')).catch(() => null)
		const rawLangs = langsDoc?.value || langsDoc?.content || langsDoc
		const langs = Array.isArray(rawLangs) ? rawLangs : []
		if (langs.length === 0) {
			yield show(t(I18nInspector.UI.missing_langs, {}), 'error')
			return
		}
		const baseKeys = Object.keys(baseVocab).filter((k) => !k.startsWith('$'))
		for (const item of langs) {
			const loc = typeof item === 'string' ? item : item?.locale || item?.value
			if (!loc || loc === 'en') continue
			const locDoc = await db.loadDocument(resolve(`data/${loc}/_/t`)).catch(() => null)
			const locVocab = this._toVocabMap(locDoc)
			for (const key of baseKeys) {
				if (!(key in locVocab)) {
					yield show(t(I18nInspector.UI.parity_missing_key, { locale: loc, key }), 'error')
				}
			}
		}
	}
}
