import { show } from '@nan0web/ui'
import { VerboseMetric, VerboseToken } from './VerboseMetric.js'

/**
 * Formats token counts into compact human-readable form (e.g. 12400 -> 12.4k).
 * @param {number} count
 * @returns {string}
 */
function formatTokens(count) {
	const value = Number(count || 0)
	if (value >= 1000) return `${(value / 1000).toFixed(1)}k`
	return String(Math.round(value))
}

/**
 * Formats token throughput rate.
 * @param {number} tokens
 * @param {number} seconds
 * @returns {string}
 */
function formatRate(tokens, seconds) {
	const sec = Number(seconds || 0)
	if (sec <= 0) return '0'
	const rate = Number(tokens || 0) / sec
	if (rate >= 1000) return `${(rate / 1000).toFixed(1)}k`
	return String(Math.round(rate))
}

/**
 * Formats USD cost with configurable precision.
 * @param {number} cost
 * @param {number} [precision=4]
 * @returns {string}
 */
function formatCost(cost, precision = 4) {
	return `$${Number(cost || 0).toFixed(precision)}`
}

/**
 * VerboseReporter — emits structured VerboseMetric intents on the `debug` level.
 */
export class VerboseReporter {
	static UI = {
		metricLine: '[{label}] {tokens} | {rate} | {cost} | {duration}',
		input: 'input',
		output: 'output',
	}

	/**
	 * Builds a VerboseMetric for a single direction (input or output).
	 * @param {{ label: string, tokens: number, seconds: number, cost: number, precision?: number, t?: Function }} params
	 * @returns {VerboseMetric}
	 */
	static createLine({ label, tokens, seconds, cost, precision = 4, t = (k) => k }) {
		return new VerboseMetric({
			template: t(VerboseReporter.UI.metricLine),
			tokens: {
				label: new VerboseToken({ text: t(label), tone: 'accent' }),
				tokens: new VerboseToken({ text: `${formatTokens(tokens)}T`, tone: 'value' }),
				rate: new VerboseToken({ text: `${formatRate(tokens, seconds)}T/s`, tone: 'value' }),
				cost: new VerboseToken({ text: formatCost(cost, precision), tone: 'cost' }),
				duration: new VerboseToken({ text: `${Number(seconds || 0).toFixed(1)}s`, tone: 'value' }),
			},
		})
	}

	/**
	 * Yields debug show intents for input/output usage metrics.
	 * @param {{ inputTokens?: number, outputTokens?: number, inputSec?: number, outputSec?: number, inputCost?: number, outputCost?: number, precision?: number }} stats
	 * @param {Function} [t=(k) => k]
	 * @returns {Generator<any, void, any>}
	 */
	static *report(stats, t = (k) => k) {
		yield show(
			VerboseReporter.createLine({
				label: VerboseReporter.UI.input,
				tokens: stats.inputTokens || 0,
				seconds: stats.inputSec || 0,
				cost: stats.inputCost || 0,
				precision: stats.precision,
				t,
			}),
			'debug'
		)
		yield show(
			VerboseReporter.createLine({
				label: VerboseReporter.UI.output,
				tokens: stats.outputTokens || 0,
				seconds: stats.outputSec || 0,
				cost: stats.outputCost || 0,
				precision: stats.precision,
				t,
			}),
			'debug'
		)
	}
}
