import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { VersionsApp } from '../src/domain/app/VersionsApp.js'
import { VersionsPort } from '../src/ports/VersionsPort.js'
import {
	compareSemver,
	groupByMajor,
	parseGitStatus,
	parseGitTags,
	computeFlags,
	formatPackageReport,
} from '../src/domain/app/VersionsFormat.js'

/**
 * Simple test translator replacing `{key}` placeholders.
 * @param {string} tpl
 * @param {Record<string, string | number>} [vars={}]
 * @returns {string}
 */
const testT = (tpl, vars = {}) =>
	String(tpl).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`))

/**
 * Creates an in-memory VersionsPort stub.
 * @param {{ status?: string, tags?: string, versions?: Record<string, string> }} stub
 * @returns {VersionsPort}
 */
function createMockPort({ status = '', tags = '', versions = {} } = {}) {
	return Object.assign(new VersionsPort(), {
		async gitStatus() {
			return status
		},
		async gitTags() {
			return tags
		},
		async npmVersion(name) {
			return versions[name] || ''
		},
	})
}

describe('VersionsApp (bin/versions.js)', () => {
	it('sorts semver strings descending', () => {
		const versions = ['v1.4.1', 'v3.4.1', 'v3.5.0', 'v1.7.10', 'v1.7.2']
		versions.sort(compareSemver)
		assert.deepEqual(versions, ['v3.5.0', 'v3.4.1', 'v1.7.10', 'v1.7.2', 'v1.4.1'])
	})

	it('groups sorted tags and docs by major version', () => {
		const tags = ['@nan0web/types@3.5.0', '@nan0web/types@3.4.1', '@nan0web/types@1.7.6']
		assert.deepEqual(groupByMajor(tags), {
			3: ['@nan0web/types@3.5.0', '@nan0web/types@3.4.1'],
			1: ['@nan0web/types@1.7.6'],
		})
	})

	it('parses git status porcelain output by package directory', () => {
		const raw = [
			' M packages/i18n/package.json',
			'?? packages/i18n/releases/3/4/v3.4.3/',
			'A  apps/llimo.app/project.md',
			' M pnpm-lock.yaml',
		].join('\n')
		const map = parseGitStatus(raw)
		assert.deepEqual(map.get('packages/i18n'), [
			{ x: '·', y: 'M', file: 'package.json' },
			{ x: '?', y: '?', file: 'releases/3/4/v3.4.3/' },
		])
		assert.deepEqual(map.get('apps/llimo.app'), [{ x: 'A', y: '·', file: 'project.md' }])
		assert.equal(map.has('pnpm-lock.yaml'), false)
	})

	it('parses git tags grouped by package name', () => {
		const raw = [
			'@nan0web/types@3.5.0',
			'@nan0web/types@3.4.1',
			'@nan0web/db@3.6.4',
		].join('\n')
		const map = parseGitTags(raw)
		assert.deepEqual(map.get('@nan0web/types'), ['@nan0web/types@3.5.0', '@nan0web/types@3.4.1'])
		assert.deepEqual(map.get('@nan0web/db'), ['@nan0web/db@3.6.4'])
	})

	it('computes status flags for packages', () => {
		const synced = computeFlags({
			local: '3.5.0',
			npm: '3.5.0',
			clean: true,
			tags: ['@nan0web/types@3.5.0'],
			name: '@nan0web/types',
		})
		assert.deepEqual(synced, [])

		const unpublished = computeFlags({
			local: '0.1.0',
			npm: '',
			clean: false,
			tags: [],
			name: '@nan0web/calendar',
		})
		assert.ok(unpublished.includes('unpublished'))
		assert.ok(unpublished.includes('missing-tag'))
		assert.ok(unpublished.includes('dirty'))

		const ahead = computeFlags({
			local: '3.4.3',
			npm: '3.4.1',
			clean: true,
			tags: ['@nan0web/i18n@3.4.1'],
			name: '@nan0web/i18n',
		})
		assert.ok(ahead.includes('ahead-of-npm'))
		assert.ok(ahead.includes('missing-tag'))
	})

	it('formats a single package report in exact versions.sh style', () => {
		const report = {
			name: '@nan0web/types',
			dir: 'packages/types',
			kind: 'package',
			private: false,
			version: { local: '3.5.0', npm: '3.5.0', status: 'synced' },
			git: {
				clean: true,
				files: [],
				tagsByMajor: { 3: ['@nan0web/types@3.5.0', '@nan0web/types@3.4.1'] },
			},
			releasesByMajor: {
				3: ['v3.5.0', 'v3.4.1'],
				1: ['v1.7.6', 'v1.7.5'],
			},
			flags: [],
		}
		const out = formatPackageReport(report, {
			color: false,
			t: testT,
			ui: VersionsApp.UI,
		})
		const expected = [
			'',
			'Version of @nan0web/types: 3.5.0 | npm 3.5.0',
			'',
			'GIT status for @nan0web/types:',
			' + clean worktree',
			'',
			'GIT tag for @nan0web/types:',
			' - @nan0web/types@3.5.0 @nan0web/types@3.4.1',
			'',
			'Release docs for @nan0web/types:',
			' - v3.5.0 v3.4.1',
			' - v1.7.6 v1.7.5',
		].join('\n')
		assert.equal(out, expected)
	})

	it('checks multiple requested packages and returns structured JSON data', async () => {
		const db = new DB({
			predefined: [
				['packages/types/package.json', { name: '@nan0web/types', version: '3.5.0' }],
				['packages/types/releases/3/5/v3.5.0/task.md', '# v3.5.0'],
				['packages/i18n/package.json', { name: '@nan0web/i18n', version: '3.4.3' }],
				['packages/i18n/releases/3/4/v3.4.3/task.md', '# v3.4.3'],
				['packages/db/package.json', { name: '@nan0web/db', version: '3.6.4' }],
			],
		})
		await db.connect()

		const app = new VersionsApp(
			{ targets: ['types', 'i18n'], json: true },
			{
				db,
				port: createMockPort({
					status: ' M packages/i18n/package.json\n',
					tags: '@nan0web/types@3.5.0\n@nan0web/i18n@3.4.1\n',
					versions: { '@nan0web/types': '3.5.0', '@nan0web/i18n': '3.4.1' },
				}),
			}
		)

		const gen = app.run()
		let step = await gen.next()
		while (!step.done) step = await gen.next()
		const data = step.value?.data || step.value

		assert.equal(data.summary.total, 2)
		assert.equal(data.summary.dirty, 1)
		assert.equal(data.summary.unpublished, 1)
		assert.equal(data.packages[0].name, '@nan0web/types')
		assert.equal(data.packages[1].name, '@nan0web/i18n')
		assert.deepEqual(data.packages[1].flags, ['ahead-of-npm', 'missing-tag', 'dirty'])
	})

	it('scans all packages and filters by --unpublished and --dirty', async () => {
		const db = new DB({
			predefined: [
				['packages/types/package.json', { name: '@nan0web/types', version: '3.5.0' }],
				['packages/calendar/package.json', { name: '@nan0web/calendar', version: '0.1.0' }],
			],
		})
		await db.connect()

		const app = new VersionsApp(
			{ unpublished: true, dirty: true, json: true },
			{
				db,
				port: createMockPort({
					status: '?? packages/calendar/package.json\n',
					tags: '@nan0web/types@3.5.0\n',
					versions: { '@nan0web/types': '3.5.0' },
				}),
			}
		)

		const gen = app.run()
		let step = await gen.next()
		while (!step.done) step = await gen.next()
		const data = step.value?.data || step.value

		assert.equal(data.packages.length, 1)
		assert.equal(data.packages[0].name, '@nan0web/calendar')
	})

	it('uses this._.t and VersionsApp.UI for localized show output', async () => {
		const db = new DB({
			predefined: [
				['packages/types/package.json', { name: '@nan0web/types', version: '3.5.0' }],
			],
		})
		await db.connect()

		const dict = {
			[VersionsApp.UI.versionLine]: 'Версія {name}: {local} | npm {npm}',
			[VersionsApp.UI.cleanWorktree]: ' + чисте дерево',
		}
		const customT = (key, vars = {}) => testT(dict[key] || key, vars)

		const app = new VersionsApp(
			{ targets: ['types'], color: false },
			{
				db,
				t: customT,
				port: createMockPort({
					tags: '@nan0web/types@3.5.0\n',
					versions: { '@nan0web/types': '3.5.0' },
				}),
			}
		)

		const yielded = []
		const gen = app.run()
		let step = await gen.next()
		while (!step.done) {
			yielded.push(step.value)
			step = await gen.next()
		}

		const shown = yielded.find((i) => i?.type === 'show')
		assert.ok(shown, 'expected a show intent')
		assert.match(shown.message, /Версія @nan0web\/types: 3\.5\.0 \| npm 3\.5\.0/)
		assert.match(shown.message, /\+ чисте дерево/)
	})

	it('uses VersionsApp.UI.notFound via t() when no packages match', async () => {
		const db = new DB({
			predefined: [
				['packages/types/package.json', { name: '@nan0web/types', version: '3.5.0' }],
			],
		})
		await db.connect()

		const app = new VersionsApp(
			{ targets: ['nonexistent'] },
			{
				db,
				t: (key) => (key === VersionsApp.UI.notFound ? 'Пакетів не знайдено.' : key),
				port: createMockPort(),
			}
		)

		const yielded = []
		const gen = app.run()
		let step = await gen.next()
		while (!step.done) {
			yielded.push(step.value)
			step = await gen.next()
		}

		const shown = yielded.find((i) => i?.type === 'show')
		assert.ok(shown, 'expected a show intent')
		assert.equal(shown.message, 'Пакетів не знайдено.')
	})

	it('does not trigger auto-stop on single package progress before stop: hide', async () => {
		const db = new DB({
			predefined: [
				['packages/log/package.json', { name: '@nan0web/log', version: '3.5.0' }],
			],
		})
		await db.connect()

		const app = new VersionsApp(
			{ targets: ['log'], color: false },
			{
				db,
				port: createMockPort({
					tags: '@nan0web/log@3.5.0\n',
					versions: { '@nan0web/log': '3.4.0' },
				}),
			}
		)

		const progresses = []
		const gen = app.run()
		let step = await gen.next()
		while (!step.done) {
			if (step.value?.type === 'progress') progresses.push(step.value)
			step = await gen.next()
		}

		assert.equal(progresses.length, 2)
		assert.equal(progresses[0].value, 0)
		assert.equal(progresses[0].options.total, 1)
		assert.equal(progresses[1].options.stop, 'hide')
	})
})
