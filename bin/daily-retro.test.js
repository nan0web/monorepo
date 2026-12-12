import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
	isGeneratedPath,
	isExcludedPath,
	getLogicalDay,
	parseGitLogNumstat,
	groupByPackage,
	buildDailyTimeline,
	buildModifiedTimeline,
	renderBarChart,
	formatComparisonTable,
	formatMarkdownReport,
} from '../src/domain/retro/RetroTimeline.js'

describe('daily-retro', () => {
	describe('isGeneratedPath', () => {
		it('ignores d.ts, dist, build, lockfiles, and datasets', () => {
			assert.equal(isGeneratedPath('packages/release/types/index.d.ts'), true)
			assert.equal(isGeneratedPath('packages/release/types/App.d.ts.map'), true)
			assert.equal(isGeneratedPath('packages/ui/dist/index.js'), true)
			assert.equal(isGeneratedPath('apps/web/build/bundle.js'), true)
			assert.equal(isGeneratedPath('pnpm-lock.yaml'), true)
			assert.equal(isGeneratedPath('apps/payload_cms.app/payload-types.ts'), true)
			assert.equal(isGeneratedPath('.datasets/index.cache.json'), true)
			assert.equal(isGeneratedPath('node_modules/pkg/index.js'), true)
			assert.equal(isGeneratedPath('tsconfig.tsbuildinfo'), true)
			assert.equal(isGeneratedPath('src-tauri/target/debug/lib.d'), true)
			assert.equal(isGeneratedPath('packages/db/.agent/indices/workspace.md'), true)
			assert.equal(isGeneratedPath('.DS_Store'), true)
		})

		it('keeps source, test, config, and release docs', () => {
			assert.equal(isGeneratedPath('packages/release/src/index.js'), false)
			assert.equal(isGeneratedPath('apps/hosting.app/bin/hosting.js'), false)
			assert.equal(isGeneratedPath('packages/db/package.json'), false)
			assert.equal(isGeneratedPath('apps/hosting.app/releases/1/1/v1.1.0/task.spec.js'), false)
			assert.equal(isGeneratedPath('README.md'), false)
		})
	})

	describe('getLogicalDay', () => {
		it('treats 10:00..23:59 as the same calendar day', () => {
			const morning = new Date(2026, 10, 25, 10, 0, 0)
			const lateNight = new Date(2026, 10, 25, 23, 59, 0)
			assert.equal(getLogicalDay(morning, 4), '2026-11-25')
			assert.equal(getLogicalDay(lateNight, 4), '2026-11-25')
		})

		it('treats 00:00..03:59 as the previous logical day', () => {
			const afterMidnight = new Date(2026, 10, 26, 0, 30, 0)
			const beforeFour = new Date(2026, 10, 26, 3, 59, 59)
			assert.equal(getLogicalDay(afterMidnight, 4), '2026-11-25')
			assert.equal(getLogicalDay(beforeFour, 4), '2026-11-25')
		})

		it('starts a new logical day at 04:00', () => {
			const atFour = new Date(2026, 10, 26, 4, 0, 0)
			assert.equal(getLogicalDay(atFour, 4), '2026-11-26')
		})
	})

	describe('parseGitLogNumstat', () => {
		it('parses commits and filters generated files from stats', () => {
			const raw = [
				'__COMMIT__|abc1234|2026-11-26T01:15:00+02:00|chore(release): release v3.9.1',
				'10\t2\tpackages/release/src/index.js',
				'500\t100\tpackages/release/types/index.d.ts',
				'1\t1\tpackages/release/package.json',
				'__COMMIT__|def5678|2026-11-25T16:49:00+02:00|feat(hosting.app): v1.1.0',
				'200\t10\tapps/hosting.app/src/index.js',
				'50\t0\tapps/hosting.app/dist/index.js',
			].join('\n')

			const commits = parseGitLogNumstat(raw, 'nan.web', 4)
			assert.equal(commits.length, 2)

			assert.equal(commits[0].hash, 'abc1234')
			assert.equal(commits[0].logicalDay, '2026-11-25')
			assert.equal(commits[0].added, 11)
			assert.equal(commits[0].deleted, 3)
			assert.equal(commits[0].files.length, 2)

			assert.equal(commits[1].hash, 'def5678')
			assert.equal(commits[1].logicalDay, '2026-11-25')
			assert.equal(commits[1].added, 200)
			assert.equal(commits[1].deleted, 10)
			assert.equal(commits[1].files.length, 1)
		})
	})

	describe('groupByPackage', () => {
		it('groups files by package, app, 3rdparty app, or root', () => {
			const files = [
				'packages/release/src/index.js',
				'apps/hosting.app/src/index.js',
				'apps/3rdparty/industrialbank/bank/package.json',
				'README.md',
			]
			const grouped = groupByPackage(files)
			assert.deepEqual(Object.keys(grouped).sort(), [
				'apps/3rdparty/industrialbank',
				'apps/hosting.app',
				'packages/release',
				'root',
			])
		})
	})

	describe('buildDailyTimeline & rendering', () => {
		it('aggregates daily stats, builds ASCII bar chart and comparison table', () => {
			const commits = [
				{
					repo: 'nan.web',
					hash: 'a1',
					date: new Date('2026-11-25T15:00:00+02:00'),
					logicalDay: '2026-11-25',
					subject: 'chore(release): release v3.9.1',
					added: 120,
					deleted: 20,
					files: [{ path: 'packages/release/src/index.js', added: 120, deleted: 20 }],
				},
				{
					repo: 'nan.web',
					hash: 'b2',
					date: new Date('2026-11-24T22:00:00+02:00'),
					logicalDay: '2026-11-24',
					subject: 'feat(db): mount',
					added: 40,
					deleted: 10,
					files: [{ path: 'packages/db/src/index.js', added: 40, deleted: 10 }],
				},
			]

			const timeline = buildDailyTimeline(commits, [])
			assert.equal(timeline.length, 2)
			assert.equal(timeline[0].day, '2026-11-25')
			assert.equal(timeline[0].commits, 1)
			assert.equal(timeline[0].added, 120)
			assert.equal(timeline[0].releases, 1)

			const chart = renderBarChart(timeline)
			assert.match(chart, /2026-11-25/)
			assert.match(chart, /█/)

			const table = formatComparisonTable(timeline)
			assert.match(table, /\| Дата \| Коміти \| Файли \| \+Рядки \| -Рядки \| Релізи \|/)
			assert.match(table, /2026-11-25/)
		})

		it('formats full markdown report', () => {
			const md = formatMarkdownReport({
				hours: 20,
				days: null,
				dayStartHour: 4,
				commits: [],
				dirtyRepos: [],
				modifiedFiles: [],
				npmReleases: [],
				timeline: [],
			})
			assert.match(md, /Ретроспективна аналітика/)
			assert.match(md, /04:00/)
		})
	})
	describe('isExcludedPath & buildModifiedTimeline', () => {
		it('excludes matching path segments or prefixes', () => {
			assert.equal(isExcludedPath('usarch.org/public/data/uk/file.md', ['usarch.org']), true)
			assert.equal(isExcludedPath('nan.web/packages/ai/index.js', ['usarch.org']), false)
			assert.equal(isExcludedPath('nan.web/packages/ai/index.js', []), false)
		})

		it('aggregates modified files by logicalDay with lines and chars', () => {
			const tl = buildModifiedTimeline([
				{ path: 'src/nan.web/a.js', logicalDay: '2026-12-09', lines: 100, chars: 3000 },
				{ path: 'src/nan.web/b.js', logicalDay: '2026-12-09', lines: 50, chars: 1200 },
				{ path: 'arch/diary/c.md', logicalDay: '2026-12-10', lines: 20, chars: 500 },
			])
			assert.equal(tl.length, 2)
			assert.equal(tl[0].day, '2026-12-10')
			assert.equal(tl[0].files, 1)
			assert.equal(tl[0].lines, 20)
			assert.equal(tl[1].day, '2026-12-09')
			assert.equal(tl[1].files, 2)
			assert.equal(tl[1].lines, 150)
			assert.equal(tl[1].chars, 4200)
		})
	})
})
