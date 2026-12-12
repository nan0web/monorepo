/**
 * Parses `arch/diary/YYYY/MM/DD/todo.md` table rows to calculate E_day%.
 * Expected columns: | № | Задача | Домен | V | U | C | P(x) | Статус |
 * @param {string} markdown
 * @returns {{ plannedWeight: number, doneWeight: number, efficiencyPct: number, doneCount: number, totalCount: number }}
 */
export function parseTodoEfficiency(markdown) {
	if (!markdown) {
		return { plannedWeight: 0, doneWeight: 0, efficiencyPct: 0, doneCount: 0, totalCount: 0 }
	}
	let plannedWeight = 0
	let doneWeight = 0
	let doneCount = 0
	let totalCount = 0

	for (const line of markdown.split('\n')) {
		const trimmed = line.trim()
		if (!trimmed.startsWith('|')) continue
		const cells = trimmed.split('|').slice(1, -1).map((c) => c.trim())
		if (cells.length < 8) continue
		const num = Number(cells[0])
		if (!Number.isFinite(num) || num <= 0) continue

		const weightRaw = cells[6].replace(/\*/g, '').trim()
		const weight = Number(weightRaw)
		if (!Number.isFinite(weight)) continue

		const status = cells[7]
		totalCount += 1
		plannedWeight += weight
		if (status.includes('✅')) {
			doneCount += 1
			doneWeight += weight
		}
	}

	const efficiencyPct = plannedWeight > 0 ? Math.round((doneWeight / plannedWeight) * 100) : 0
	return { plannedWeight, doneWeight, efficiencyPct, doneCount, totalCount }
}

/**
 * Builds deterministic conversion summary "draft (dirty) -> commit -> release".
 * @param {{ commits?: number, dirtyFiles?: number, releases?: number }} stats
 * @returns {{ dirtyFiles: number, commits: number, releases: number, label: string }}
 */
export function calculateDayEfficiency(stats = {}) {
	const dirtyFiles = Number(stats.dirtyFiles || 0)
	const commits = Number(stats.commits || 0)
	const releases = Number(stats.releases || 0)
	const label = `${dirtyFiles} черн. → ${commits} ком. → ${releases} рел.`
	return { dirtyFiles, commits, releases, label }
}
