import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { parseTargetFiles, isFileCovered, checkReleaseGuard } from './release-guard.js'

describe('release-guard', () => {
	it('parses Target Files from task.md', () => {
		const md = `
## Target Files
- \`[MODIFY]\` \`src/ui/core/modelFromArgv.js\`
- \`[NEW]\` \`releases/3/5/v3.5.5/{task.md,user.md,task.spec.js}\`
`
		const targets = parseTargetFiles(md)
		assert.deepEqual(targets, [
			'src/ui/core/modelFromArgv.js',
			'releases/3/5/v3.5.5/{task.md,user.md,task.spec.js}',
		])
	})

	it('matches exact, wildcard, and brace-expanded targets', () => {
		assert.equal(isFileCovered('src/a.js', ['src/a.js']), true)
		assert.equal(isFileCovered('src/a.js', ['src/*.js']), true)
		assert.equal(isFileCovered('src/b.js', ['src/a.js']), false)
		assert.equal(
			isFileCovered('releases/3/5/v3.5.5/user.md', ['releases/3/5/v3.5.5/{task.md,user.md,task.spec.js}']),
			true
		)
	})

	it('deduplicates missing release file errors per package release', () => {
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-dedup-'))
		const pkgDir = path.join(tmp, 'packages', 'demo')
		const relDir = path.join(pkgDir, 'releases', '1', '0', 'v1.0.0')
		fs.mkdirSync(relDir, { recursive: true })
		fs.writeFileSync(path.join(pkgDir, 'package.json'), JSON.stringify({ name: 'demo', scripts: { 'release:spec': 'node --test' } }))
		fs.writeFileSync(path.join(relDir, 'task.md'), '## Target Files\n- `src/a.js`\n- `src/b.js`\n')
		const res = checkReleaseGuard(['packages/demo/src/a.js', 'packages/demo/src/b.js'], tmp)
		assert.equal(res.ok, false)
		assert.equal(res.errors.length, 2)
		fs.rmSync(tmp, { recursive: true, force: true })
	})

	it('ignores packages without release:spec or test:release', () => {
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-'))
		const pkgDir = path.join(tmp, 'packages', 'demo')
		fs.mkdirSync(path.join(pkgDir, 'src'), { recursive: true })
		fs.writeFileSync(path.join(pkgDir, 'package.json'), JSON.stringify({ name: 'demo', scripts: { test: 'node --test' } }))
		const res = checkReleaseGuard(['packages/demo/src/index.js'], tmp)
		assert.equal(res.ok, true)
		assert.equal(res.checked, 0)
		fs.rmSync(tmp, { recursive: true, force: true })
	})

	it('filters checks to specified package/app positional targets', () => {
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-filter-'))
		for (const rel of ['apps/a', 'packages/b', 'packages/c']) {
			const pkgDir = path.join(tmp, rel)
			const relDir = path.join(pkgDir, 'releases', '1', '0', 'v1.0.0')
			fs.mkdirSync(relDir, { recursive: true })
			fs.writeFileSync(path.join(pkgDir, 'package.json'), JSON.stringify({ name: rel, scripts: { 'release:spec': 'node --test' } }))
			fs.writeFileSync(path.join(relDir, 'task.md'), '## Target Files\n- `src/ok.js`\n')
			fs.writeFileSync(path.join(relDir, 'user.md'), '# user\n')
			fs.writeFileSync(path.join(relDir, 'task.spec.js'), '// spec\n')
		}
		const changed = [
			'apps/a/src/ok.js',
			'packages/b/src/missing.js',
			'packages/c/src/missing.js',
		]
		const res = checkReleaseGuard(changed, tmp, ['./apps/a/', 'packages/b'])
		assert.equal(res.ok, false)
		assert.equal(res.checked, 2)
		assert.equal(res.errors.length, 1)
		assert.match(res.errors[0], /packages\/b/)
		fs.rmSync(tmp, { recursive: true, force: true })
	})

	it('ignores draft releases when selecting the latest release directory', () => {
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-draft-'))
		const pkgDir = path.join(tmp, 'apps', 'demo')
		const rel350 = path.join(pkgDir, 'releases', '3', '5', 'v3.5.0')
		const rel360 = path.join(pkgDir, 'releases', '3', '6', 'v3.6.0')
		fs.mkdirSync(rel350, { recursive: true })
		fs.mkdirSync(rel360, { recursive: true })
		fs.writeFileSync(path.join(pkgDir, 'package.json'), JSON.stringify({ name: 'demo', scripts: { 'release:spec': 'node --test' } }))
		fs.writeFileSync(path.join(rel350, 'task.md'), '---\nversion: "3.5.0"\nstatus: "ready"\n---\n## Target Files\n- `src/ok.js`\n')
		fs.writeFileSync(path.join(rel350, 'user.md'), '# user\n')
		fs.writeFileSync(path.join(rel350, 'task.spec.js'), '// spec\n')
		fs.writeFileSync(path.join(rel360, 'task.md'), '---\nversion: "3.6.0"\nstatus: "draft"\n---\n# draft\n')
		const res = checkReleaseGuard(['apps/demo/src/ok.js'], tmp)
		assert.equal(res.ok, true)
		assert.equal(res.checked, 1)
		fs.rmSync(tmp, { recursive: true, force: true })
	})
})
