/**
 * Checks whether a relative path points to a generated/ignored artifact.
 * @param {string} relPath
 * @returns {boolean}
 */
export function isGeneratedPath(relPath: string): boolean;
/**
 * Checks whether a path matches any exclusion pattern.
 * @param {string} relPath
 * @param {string[]} [excludes=[]]
 * @returns {boolean}
 */
export function isExcludedPath(relPath: string, excludes?: string[]): boolean;
/**
 * Formats a Date into YYYY-MM-DD in local time.
 * @param {Date} date
 * @returns {string}
 */
export function formatLocalDate(date: Date): string;
/**
 * Maps a timestamp to a logical day (YYYY-MM-DD) shifted by dayStartHour.
 * @param {Date|string|number} input
 * @param {number} [dayStartHour=4]
 * @returns {string}
 */
export function getLogicalDay(input: Date | string | number, dayStartHour?: number): string;
/**
 * Parses `git log --format=__COMMIT__|%h|%aI|%s --numstat` output.
 * @param {string} raw
 * @param {string} repoName
 * @param {number} [dayStartHour=4]
 * @returns {Array<object>}
 */
export function parseGitLogNumstat(raw: string, repoName: string, dayStartHour?: number): Array<object>;
/**
 * Extracts logical package/app group from a relative file path.
 * @param {string} relPath
 * @returns {string}
 */
export function getPackageGroup(relPath: string): string;
/**
 * Groups an array of file paths by package/app.
 * @param {string[]} files
 * @returns {Record<string, string[]>}
 */
export function groupByPackage(files: string[]): Record<string, string[]>;
/**
 * Checks if a commit subject or touched files indicate a release.
 * @param {object} commit
 * @returns {boolean}
 */
export function isReleaseCommit(commit: object): boolean;
/**
 * Aggregates commits into a descending daily timeline.
 * @param {Array<object>} commits
 * @param {string[]} [allDays=[]]
 * @returns {Array<object>}
 */
export function buildDailyTimeline(commits: Array<object>, allDays?: string[]): Array<object>;
/**
 * Aggregates mtime-modified files by logicalDay.
 * @param {Array<{path: string, logicalDay: string, lines?: number, chars?: number}>} modifiedFiles
 * @param {string[]} [allDays=[]]
 * @returns {Array<{day: string, files: number, lines: number, chars: number, groups: Record<string, number>}>}
 */
export function buildModifiedTimeline(modifiedFiles: Array<{
    path: string;
    logicalDay: string;
    lines?: number;
    chars?: number;
}>, allDays?: string[]): Array<{
    day: string;
    files: number;
    lines: number;
    chars: number;
    groups: Record<string, number>;
}>;
/**
 * Renders an ASCII/Unicode bar chart of daily code changes (+added + deleted).
 * @param {Array<object>} timeline
 * @param {number} [width=28]
 * @returns {string}
 */
export function renderBarChart(timeline: Array<object>, width?: number): string;
/**
 * Renders a Markdown comparison table for the daily timeline.
 * @param {Array<object>} timeline
 * @returns {string}
 */
export function formatComparisonTable(timeline: Array<object>): string;
/**
 * Formats the complete Markdown report for the user's diary.
 * @param {object} data
 * @returns {string}
 */
export function formatMarkdownReport(data: object): string;
export const GENERATED_DIRS: Set<string>;
export const TEXT_EXTENSIONS: Set<string>;
