import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import Logger from '@nan0web/log'
import { VersionsApp } from '../src/domain/app/VersionsApp.js'
import { VersionsPort } from '../src/ports/VersionsPort.js'
import { NodeVersionsAdapter } from '../src/infra/NodeVersionsAdapter.js'
import {
	compareSemver,
	groupByMajor,
	parseGitStatus,
	parseGitTags,
	computeFlags,
	formatPackageReport,
	formatPnpmScript,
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

	it('colors versions and clean worktree according to status rules', () => {
		const prevTTY = process.stdout.isTTY
		process.stdout.isTTY = true
		try {
			assert.notEqual(Logger.GREEN, '')
			const base = {
				name: '@nan0web/db-fs',
				dir: 'packages/db-fs',
				kind: 'package',
				private: false,
				git: { clean: true, files: [], tagsByMajor: {} },
				releasesByMajor: {},
				flags: [],
			}

			// npm < current version -> yellow color for npm, green for clean worktree
			const aheadOut = formatPackageReport(
				{ ...base, version: { local: '3.6.6', npm: '3.6.5', status: 'mismatch' } },
				{ color: true, t: testT, ui: VersionsApp.UI }
			)
			assert.ok(aheadOut.includes(`${Logger.GREEN}3.6.6${Logger.RESET}`))
			assert.ok(aheadOut.includes(`${Logger.YELLOW}3.6.5${Logger.RESET}`))
			assert.ok(aheadOut.includes(`${Logger.GREEN} + clean worktree${Logger.RESET}`))

			// npm === current version & clean tree -> green color for both versions
			const syncedCleanOut = formatPackageReport(
				{ ...base, version: { local: '3.6.5', npm: '3.6.5', status: 'synced' } },
				{ color: true, t: testT, ui: VersionsApp.UI }
			)
			assert.ok(syncedCleanOut.includes(`${Logger.GREEN}3.6.5${Logger.RESET} | npm ${Logger.GREEN}3.6.5${Logger.RESET}`))
			assert.ok(syncedCleanOut.includes(`${Logger.GREEN} + clean worktree${Logger.RESET}`))

			// npm === current version & dirty tree -> red color for current version
			const syncedDirtyOut = formatPackageReport(
				{
					...base,
					version: { local: '3.6.5', npm: '3.6.5', status: 'synced' },
					git: { clean: false, files: [{ x: '·', y: 'M', file: 'package.json' }], tagsByMajor: {} },
				},
				{ color: true, t: testT, ui: VersionsApp.UI }
			)
			assert.ok(syncedDirtyOut.includes(`${Logger.RED}3.6.5${Logger.RESET} | npm ${Logger.GREEN}3.6.5${Logger.RESET}`))
		} finally {
			process.stdout.isTTY = prevTTY
		}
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

	it('clears progress bar on completion when scanning multiple packages', async () => {
		const db = new DB({
			predefined: [
				['packages/a/package.json', { name: '@nan0web/a', version: '1.0.0' }],
				['packages/b/package.json', { name: '@nan0web/b', version: '1.0.0' }],
			],
		})
		await db.connect()

		const app = new VersionsApp(
			{ unpublished: true, pnpm: true },
			{
				db,
				port: createMockPort({
					versions: { '@nan0web/a': '1.0.0', '@nan0web/b': '1.0.0' },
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

		const lastUpdate = progresses[progresses.length - 2]
		assert.ok(lastUpdate, 'expected progress update before stop: hide')
		assert.equal(
			Boolean(lastUpdate.options.clear || lastUpdate.value < lastUpdate.options.total),
			true,
			'final progress update must clear instead of persisting 100% line'
		)
	})

	it('shows help and skips scanning for --help, -h, and help target', async () => {
		let portCalls = 0
		const spyPort = Object.assign(new VersionsPort(), {
			async gitStatus() {
				portCalls++
				return ''
			},
			async gitTags() {
				portCalls++
				return ''
			},
			async npmVersion() {
				portCalls++
				return ''
			},
		})
		const db = new DB({
			predefined: [['packages/types/package.json', { name: '@nan0web/types', version: '3.5.0' }]],
		})
		await db.connect()

		const cases = [{ _argv: ['--help'] }, { _argv: ['-h'] }, { targets: ['help'] }]
		for (const input of cases) {
			const app = new VersionsApp(input, { db, port: spyPort })
			const yielded = []
			const gen = app.run()
			let step = await gen.next()
			while (!step.done) {
				yielded.push(step.value)
				step = await gen.next()
			}
			const shown = yielded.find((i) => i?.type === 'show')
			assert.ok(shown, `expected help show intent for ${JSON.stringify(input)}`)
			assert.match(shown.message, /Usage:.*versions/)
			assert.match(shown.message, /--json/)
			assert.match(shown.message, /--out/)
			assert.match(shown.message, /--unpublished/)
			assert.match(shown.message, /--dirty/)
			assert.match(shown.message, /--offline/)
			assert.match(shown.message, /--no-color/)
			assert.match(shown.message, /--help, -h/)
			assert.match(shown.message, /pnpm versions/)
		}
		assert.equal(portCalls, 0, 'help must not call git or npm')
	})

	it('skips npmVersion for clean packages when --dirty is set', async () => {
		const queried = []
		const db = new DB({
			predefined: [
				['packages/clean-a/package.json', { name: '@nan0web/clean-a', version: '1.0.0' }],
				['packages/clean-b/package.json', { name: '@nan0web/clean-b', version: '1.0.0' }],
				['packages/dirty-c/package.json', { name: '@nan0web/dirty-c', version: '1.0.0' }],
			],
		})
		await db.connect()

		const port = Object.assign(new VersionsPort(), {
			async gitStatus() {
				return ' M packages/dirty-c/package.json\n'
			},
			async gitTags() {
				return ''
			},
			async npmVersion(name) {
				queried.push(name)
				return '1.0.0'
			},
		})

		const app = new VersionsApp({ dirty: true, json: true }, { db, port })
		const gen = app.run()
		let step = await gen.next()
		while (!step.done) step = await gen.next()

		assert.deepEqual(queried, ['@nan0web/dirty-c'])
	})

	it('queries packages concurrently with bounded pool', async () => {
		const total = 15
		const entries = Array.from({ length: total }, (_, i) => [
			`packages/pkg-${String(i).padStart(2, '0')}/package.json`,
			{ name: `@nan0web/pkg-${i}`, version: '1.0.0' },
		])
		const db = new DB({ predefined: entries })
		await db.connect()

		let inFlight = 0
		let maxInFlight = 0
		const port = Object.assign(new VersionsPort(), {
			async gitStatus() {
				return ''
			},
			async gitTags() {
				return ''
			},
			async npmVersion() {
				inFlight++
				if (inFlight > maxInFlight) maxInFlight = inFlight
				await new Promise((r) => setTimeout(r, 15))
				inFlight--
				return '1.0.0'
			},
		})

		const app = new VersionsApp({ json: true }, { db, port })
		const gen = app.run()
		let step = await gen.next()
		while (!step.done) step = await gen.next()

		assert.ok(maxInFlight > 1, `expected parallel requests, got maxInFlight=${maxInFlight}`)
		assert.ok(maxInFlight <= 10, `expected bounded pool <= 10, got maxInFlight=${maxInFlight}`)
		assert.equal((step.value?.data || step.value).summary.total, total)
	})

	it('NodeVersionsAdapter.npmVersion uses fetch first and falls back only when needed', async () => {
		let fallbackCalls = 0
		const adapterOk = new NodeVersionsAdapter({
			fetchFn: async (url) => {
				assert.equal(url, 'https://registry.npmjs.org/%40nan0web%2Ftypes/latest')
				return new Response(JSON.stringify({ version: '3.5.0' }), { status: 200 })
			},
			execFallback: async () => {
				fallbackCalls++
				return '9.9.9'
			},
		})
		assert.equal(await adapterOk.npmVersion('@nan0web/types'), '3.5.0')
		assert.equal(fallbackCalls, 0)

		const adapter404 = new NodeVersionsAdapter({
			fetchFn: async () => new Response('Not found', { status: 404 }),
			execFallback: async () => {
				fallbackCalls++
				return '9.9.9'
			},
		})
		assert.equal(await adapter404.npmVersion('@nan0web/missing'), '')
		assert.equal(fallbackCalls, 0)

		const adapterAuth = new NodeVersionsAdapter({
			fetchFn: async () => new Response('Unauthorized', { status: 401 }),
			execFallback: async () => {
				fallbackCalls++
				return '1.2.3'
			},
		})
		assert.equal(await adapterAuth.npmVersion('@nan0web/private-pkg'), '1.2.3')
		assert.equal(fallbackCalls, 1)
	})

	it('formats matching packages with --format template', async () => {
		const db = new DB({
			predefined: [
				['packages/types/package.json', { name: '@nan0web/types', version: '3.5.0' }],
				['packages/i18n/package.json', { name: '@nan0web/i18n', version: '3.4.3' }],
			],
		})
		await db.connect()

		const app = new VersionsApp(
			{
				unpublished: true,
				format: 'pnpm --filter {name} publish --access public',
				json: false,
			},
			{
				db,
				port: createMockPort({
					tags: '@nan0web/types@3.5.0\n',
					versions: { '@nan0web/types': '3.5.0', '@nan0web/i18n': '3.4.1' },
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
		assert.equal(shown.message, 'pnpm --filter @nan0web/i18n publish --access public')
	})

	it('formats pnpm publish and git tag/push commands for --pnpm', () => {
		const packages = [
			{
				name: '@nan0web/types',
				dir: 'packages/types',
				kind: 'package',
				private: false,
				version: { local: '3.5.2', npm: '3.5.0', status: 'mismatch' },
				git: { clean: true, files: [], tagsByMajor: { 3: ['@nan0web/types@3.5.2'] } },
				releasesByMajor: {},
				flags: ['ahead-of-npm'],
			},
			{
				name: '@nan0web/llimo.v3',
				dir: 'apps/llimo.v3',
				kind: 'app',
				private: false,
				version: { local: '3.6.3', npm: '', status: 'unpublished' },
				git: { clean: false, files: [], tagsByMajor: { 3: ['@nan0web/llimo.v3@3.6.1'] } },
				releasesByMajor: {},
				flags: ['unpublished', 'missing-tag', 'dirty'],
			},
			{
				name: '@nan0web/synced-untagged',
				dir: 'packages/synced-untagged',
				kind: 'package',
				private: false,
				version: { local: '1.0.0', npm: '1.0.0', status: 'synced' },
				git: { clean: true, files: [], tagsByMajor: {} },
				releasesByMajor: {},
				flags: ['missing-tag'],
			},
			{
				name: '@nan0web/private-pkg',
				dir: 'packages/private-pkg',
				kind: 'package',
				private: true,
				version: { local: '1.0.0', npm: '', status: 'unpublished' },
				git: { clean: true, files: [], tagsByMajor: {} },
				releasesByMajor: {},
				flags: ['unpublished', 'missing-tag'],
			},
		]

		assert.equal(
			formatPnpmScript(packages),
			[
				'# packages/types (3.5.0 -> 3.5.2)',
				'pnpm --filter @nan0web/types publish --access public',
				'# apps/llimo.v3 (missing -> 3.6.3, dirty worktree)',
				'# pnpm --filter @nan0web/llimo.v3 publish --access public',
				'# git tag @nan0web/llimo.v3@3.6.3',
				'# git push origin @nan0web/llimo.v3@3.6.3',
				'# packages/synced-untagged (1.0.0)',
				'git tag @nan0web/synced-untagged@1.0.0',
				'git push origin @nan0web/synced-untagged@1.0.0',
				'# packages/private-pkg (missing -> 1.0.0)',
				'git tag @nan0web/private-pkg@1.0.0',
				'git push origin @nan0web/private-pkg@1.0.0',
			].join('\n')
		)
	})

	it('outputs pnpm publish and git tag/push script with --unpublished --pnpm', async () => {
		const db = new DB({
			predefined: [
				['packages/types/package.json', { name: '@nan0web/types', version: '3.5.2' }],
				['packages/i18n/package.json', { name: '@nan0web/i18n', version: '3.4.3' }],
				['packages/ok/package.json', { name: '@nan0web/ok', version: '1.0.0' }],
			],
		})
		await db.connect()

		const app = new VersionsApp(
			{ unpublished: true, pnpm: true },
			{
				db,
				port: createMockPort({
					tags: '@nan0web/types@3.5.2\n@nan0web/ok@1.0.0\n',
					versions: {
						'@nan0web/types': '3.5.0',
						'@nan0web/i18n': '',
						'@nan0web/ok': '1.0.0',
					},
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
		assert.equal(
			shown.message,
			[
				'# packages/i18n (missing -> 3.4.3)',
				'pnpm --filter @nan0web/i18n publish --access public',
				'git tag @nan0web/i18n@3.4.3',
				'git push origin @nan0web/i18n@3.4.3',
				'# packages/types (3.5.0 -> 3.5.2)',
				'pnpm --filter @nan0web/types publish --access public',
			].join('\n')
		)
	})

	it('filters existing npm updates with --updates --pnpm', async () => {
		const db = new DB({
			predefined: [
				['packages/types/package.json', { name: '@nan0web/types', version: '3.5.2' }],
				['apps/demo-calc/package.json', { name: 'nan0web-calculator', version: '3.2.0' }],
				['packages/ok/package.json', { name: '@nan0web/ok', version: '1.0.0' }],
			],
		})
		await db.connect()

		const app = new VersionsApp(
			{ updates: true, pnpm: true },
			{
				db,
				port: createMockPort({
					tags: '@nan0web/types@3.5.2\n@nan0web/ok@1.0.0\n',
					versions: {
						'@nan0web/types': '3.5.0',
						'nan0web-calculator': '',
						'@nan0web/ok': '1.0.0',
					},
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
		assert.ok(shown)
		assert.equal(
			shown.message,
			['# packages/types (3.5.0 -> 3.5.2)', 'pnpm --filter @nan0web/types publish --access public'].join('\n')
		)
	})

	it('excludes matching packages with --exclude comma-separated list', async () => {
		const db = new DB({
			predefined: [
				['apps/demo-calc/package.json', { name: 'nan0web-calculator', version: '3.2.0' }],
				['apps/todo.app/package.json', { name: 'simple-todo-app', version: '1.0.0' }],
				['packages/types/package.json', { name: '@nan0web/types', version: '3.5.2' }],
			],
		})
		await db.connect()

		const app = new VersionsApp(
			{ unpublished: true, exclude: 'demo-calc,todo.app', pnpm: true },
			{
				db,
				port: createMockPort({
					tags: '@nan0web/types@3.5.2\n',
					versions: {
						'nan0web-calculator': '',
						'simple-todo-app': '',
						'@nan0web/types': '3.5.0',
					},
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
		assert.ok(shown)
		assert.equal(
			shown.message,
			['# packages/types (3.5.0 -> 3.5.2)', 'pnpm --filter @nan0web/types publish --access public'].join('\n')
		)
	})

	it('includes --pnpm in --help output', async () => {
		const db = new DB({ predefined: [] })
		await db.connect()
		const app = new VersionsApp({ _argv: ['--help'] }, { db, port: createMockPort() })
		const yielded = []
		const gen = app.run()
		let step = await gen.next()
		while (!step.done) {
			yielded.push(step.value)
			step = await gen.next()
		}
		const shown = yielded.find((i) => i?.type === 'show')
		assert.ok(shown)
		assert.match(shown.message, /--pnpm/)
	})
})
