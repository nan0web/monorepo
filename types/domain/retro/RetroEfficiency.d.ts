/**
 * Parses `arch/diary/YYYY/MM/DD/todo.md` table rows to calculate E_day%.
 * Expected columns: | № | Задача | Домен | V | U | C | P(x) | Статус |
 * @param {string} markdown
 * @returns {{ plannedWeight: number, doneWeight: number, efficiencyPct: number, doneCount: number, totalCount: number }}
 */
export function parseTodoEfficiency(markdown: string): {
    plannedWeight: number;
    doneWeight: number;
    efficiencyPct: number;
    doneCount: number;
    totalCount: number;
};
/**
 * Builds deterministic conversion summary "draft (dirty) -> commit -> release".
 * @param {{ commits?: number, dirtyFiles?: number, releases?: number }} stats
 * @returns {{ dirtyFiles: number, commits: number, releases: number, label: string }}
 */
export function calculateDayEfficiency(stats?: {
    commits?: number;
    dirtyFiles?: number;
    releases?: number;
}): {
    dirtyFiles: number;
    commits: number;
    releases: number;
    label: string;
};
