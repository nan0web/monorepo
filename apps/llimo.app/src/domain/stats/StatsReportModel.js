import { ModelAsApp, show, result } from '@nan0web/ui'
import { StatsLogger } from '../../utils/StatsLogger.js'

/**
 * StatsReportModel — Reports performance, tokens usage and efficiency index of models from local logs.
 */
export class StatsReportModel extends ModelAsApp {
	static alias = 'stats'

	static UI = {
		title: 'AI Usage & Efficiency Statistics',
		noData: 'No metrics found in stats.jsonl',
		header: 'Model ID | Provider | Calls | Tot.Tokens | Avg.Speed (t/s) | Avg.H_r | Tot.Cost ($) | Efficiency (Cost/Speed)',
		separator: '---|---|---|---|---|---|---|---',
	}

	/**
	 * @param {Partial<StatsReportModel>} [data]
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
	}

	async *run() {
		const { t, statsBaseDir } = /** @type {any} */ (this._)
		const stats = await StatsLogger.readAll(statsBaseDir)

		if (stats.length === 0) {
			yield show(t(StatsReportModel.UI.noData), 'warn')
			return result({ status: 'ok', stats: [] })
		}

		// Aggregate by model
		const aggregation = new Map()

		for (const record of stats) {
			const key = `${record.modelId}@${record.provider}`
			const agg = aggregation.get(key) || {
				modelId: record.modelId,
				provider: record.provider,
				calls: 0,
				totalTokens: 0,
				speedSum: 0,
				speedCount: 0,
				hrSum: 0,
				hrCount: 0,
				costSum: 0,
			}

			agg.calls++
			agg.totalTokens += (record.inputTokens || 0) + (record.outputTokens || 0)
			if (record.speed) {
				agg.speedSum += record.speed
				agg.speedCount++
			}
			if (typeof record.hallucinationRate === 'number') {
				agg.hrSum += record.hallucinationRate
				agg.hrCount++
			}
			agg.costSum += record.cost || 0

			aggregation.set(key, agg)
		}

		yield show(t(StatsReportModel.UI.title), 'info')
		yield show(t(StatsReportModel.UI.header))
		yield show(t(StatsReportModel.UI.separator))

		const reportRows = []
		for (const [key, agg] of aggregation.entries()) {
			const avgSpeed = agg.speedCount > 0 ? agg.speedSum / agg.speedCount : 0
			const avgHr = agg.hrCount > 0 ? agg.hrSum / agg.hrCount : 0
			const efficiency = avgSpeed > 0 ? agg.costSum / avgSpeed : 0

			yield show(`${agg.modelId} | ${agg.provider} | ${agg.calls} | ${agg.totalTokens} | ${avgSpeed.toFixed(2)} | ${(avgHr * 100).toFixed(1)}% | $${agg.costSum.toFixed(4)} | ${efficiency.toFixed(6)}`)
			reportRows.push({
				model: key,
				calls: agg.calls,
				totalTokens: agg.totalTokens,
				avgSpeed,
				avgHallucinationRate: avgHr,
				cost: agg.costSum,
				efficiency
			})
		}

		return result({ status: 'ok', stats: reportRows })
	}
}
