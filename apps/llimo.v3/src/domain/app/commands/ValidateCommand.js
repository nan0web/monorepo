import { result } from '@nan0web/ui'
import { Command } from './Command.js'

/**
 * Normalizes a boundary target name for @validate comparison.
 * Trims whitespace, strips leading './', and drops ':startLine:lineCount'.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeTargetName(raw) {
	let name = String(raw || '').trim()
	if (!name || name.startsWith('#')) return ''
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
		if (!file?.filename) continue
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
 * Formats a concise correction prompt when H_r exceeds maxHallucinationRate.
 * @param {{ hallucinationRate: number, missing: string[], unexpected: string[] }} report
 * @returns {string}
 */
export function buildValidationCorrectionPrompt(report) {
	const pct = (report.hallucinationRate * 100).toFixed(1)
	const parts = [`@validate mismatch (H_r = ${pct}%):`]
	if (report.missing.length > 0) parts.push(`- missing: ${report.missing.join(', ')}`)
	if (report.unexpected.length > 0) parts.push(`- unexpected: ${report.unexpected.join(', ')}`)
	parts.push('Re-emit your response with an exact ---boundary:@validate--- block listing every emitted target.')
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
