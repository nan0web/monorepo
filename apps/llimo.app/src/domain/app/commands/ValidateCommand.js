import { result } from '@nan0web/ui'
import { Command } from './Command.js'

export const READ_ONLY_COMMANDS = new Set(['@get', '@ls', '@search', '@workflow', '@help'])
export const METADATA_BLOCKS = new Set(['@title'])

/**
 * Returns true when parsed boundary blocks contain only read-only discovery commands
 * (plus optional @validate / metadata blocks), so they should execute without blocking on H_r mismatch.
 * @param {Array<{ filename?: string }>} files
 * @returns {boolean}
 */
export function isReadOnlyDiscovery(files) {
	if (!Array.isArray(files) || files.length === 0) return false
	const hasReadOnly = files.some((f) => f?.filename && READ_ONLY_COMMANDS.has(f.filename))
	if (!hasReadOnly) return false
	return files.every((f) => !f?.filename || f.filename === '@validate' || METADATA_BLOCKS.has(f.filename) || READ_ONLY_COMMANDS.has(f.filename))
}

/**
 * Normalizes a boundary target name for @validate comparison.
 * Trims whitespace, strips leading './', keeps bare command alias for '@cmd args',
 * and drops ':startLine:lineCount'.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeTargetName(raw) {
	let name = String(raw || '').trim()
	if (!name || name.startsWith('#')) return ''
	if (name.startsWith('@')) return name.split(/\s+/)[0]
	if (name.startsWith('./')) name = name.slice(2)
	const rangeMatch = name.match(/^(.+):\d+:\d+$/)
	if (rangeMatch) name = rangeMatch[1]
	return name.trim()
}

/**
 * Computes Jaccard dissimilarity hallucination rate H_r between declared (@validate)
 * and actual parsed boundary targets.
 * @param {string[]} declaredNames
 * @param {string[]} actualNames
 * @param {boolean} [skipValidate=false]
 * @returns {{ hallucinationRate: number, missing: string[], unexpected: string[], declared: string[], actual: string[] }}
 */
export function computeHallucinationRate(declaredNames, actualNames, skipValidate = false) {
	const setA = new Set(declaredNames.map(normalizeTargetName).filter(Boolean))
	const setB = new Set(actualNames.map(normalizeTargetName).filter(Boolean))

	const missing = [...setA].filter((x) => !setB.has(x))
	const unexpected = [...setB].filter((x) => !setA.has(x))
	const unionSize = new Set([...setA, ...setB]).size

	let hallucinationRate = 0
	if (setA.size === 0 && setB.size === 0) {
		hallucinationRate = 0
	} else if (setA.size === 0 && setB.size > 0) {
		hallucinationRate = skipValidate ? 0 : 1
	} else if (unionSize > 0) {
		hallucinationRate = (missing.length + unexpected.length) / unionSize
	}

	return {
		hallucinationRate: Number(hallucinationRate.toFixed(6)),
		missing,
		unexpected,
		declared: [...setA],
		actual: [...setB],
	}
}

/**
 * Evaluates @validate block consistency against all parsed boundary targets.
 * @param {Array<{ filename?: string, content?: string }>} files
 * @param {boolean} [skipValidate=false]
 * @returns {{ hallucinationRate: number, missing: string[], unexpected: string[], declared: string[], actual: string[] }}
 */
export function evaluateValidation(files, skipValidate = false) {
	const declared = []
	const actual = []
	for (const file of files || []) {
		if (!file?.filename || METADATA_BLOCKS.has(file.filename)) continue
		if (file.filename === '@validate') {
			const cmd = new ValidateCommand(/** @type {any} */ (null), /** @type {any} */ (file))
			declared.push(...cmd.getTargets())
		} else {
			actual.push(file.filename)
		}
	}
	return computeHallucinationRate(declared, actual, skipValidate)
}

/**
 * Formats a compact deferred @validate note prepended before the next user message.
 * @param {{ hallucinationRate?: number, missing?: string[], unexpected?: string[] }} report
 * @returns {string}
 */
export function formatValidationNote(report) {
	const parts = []
	if (Array.isArray(report?.missing) && report.missing.length > 0) parts.push(`missing: ${report.missing.join(', ')}`)
	if (Array.isArray(report?.unexpected) && report.unexpected.length > 0) parts.push(`unexpected: ${report.unexpected.join(', ')}`)
	return parts.join('\n')
}

/**
 * Formats a concise human-readable summary for CLI output when H_r exceeds maxHallucinationRate.
 * @param {{ hallucinationRate: number, missing: string[], unexpected: string[] }} report
 * @returns {string}
 */
export function formatValidationSummary(report) {
	const pct = Math.round(report.hallucinationRate * 100)
	const parts = [`Hallucination rate ${pct}%`]
	if (report.missing.length > 0) parts.push(`- missing: ${report.missing.join(', ')}`)
	if (report.unexpected.length > 0) parts.push(`- unexpected: ${report.unexpected.join(', ')}`)
	return parts.join('\n')
}

/**
 * Formats a concise correction prompt when H_r exceeds maxHallucinationRate.
 * @param {{ hallucinationRate: number, missing: string[], unexpected: string[] }} report
 * @returns {string}
 */
export function buildValidationCorrectionPrompt(report) {
	const parts = ['@validate mismatch:']
	if (report.missing.length > 0) parts.push(`- listed in @validate but missing from response: ${report.missing.join(', ')}`)
	if (report.unexpected.length > 0) parts.push(`- present in response but missing from @validate: ${report.unexpected.join(', ')}`)
	parts.push(
		'Resend the corrected ---boundary:@validate--- block together with EVERY emitted block listed in @validate (exact file paths or bare command aliases like @answer, @ls, @get). One block per item, each ---boundary--- on its own line, no text outside blocks.'
	)
	return parts.join('\n')
}

export class ValidateCommand extends Command {
	static alias = 'validate'
	static help = 'Declare all emitted file and command targets for self-check'
	static usage = '@validate'
	static example = '---boundary:@validate---\nsrc/app.js\n@get\n---boundary---'

	/**
	 * Parses declared target names from the @validate block content.
	 * @returns {string[]}
	 */
	getTargets() {
		return this.content
			.split(/\r?\n/)
			.map(normalizeTargetName)
			.filter(Boolean)
	}

	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		return result({ declared: this.getTargets() })
	}
}
