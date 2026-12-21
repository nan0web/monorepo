import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { InstallApp } from '../../../../src/domain/apps/InstallApp.js'
import { UpdateApp } from '../../../../src/domain/apps/UpdateApp.js'
import { EditorDetector } from '../../../../src/domain/utils/EditorDetector.js'
import { AiAppModel } from '../../../../src/domain/apps/AiAppModel.js'

/**
 * Creates an isolated in-memory DB with standard virtual mounts for testing.
 */
async function createTestDb(mounts = {}) {
	const root = new DB()
	const subDbs = {
		'@ws': new DB({ predefined: mounts.ws || [] }),
		'@app': new DB({ predefined: mounts.app || [] }),
		'@nan0': new DB({ predefined: mounts.nan0 || [] }),
		'@gemini': new DB({ predefined: mounts.gemini || [] }),
		'@gemini-local': new DB({ predefined: mounts.geminiLocal || [] }),
		'@cursor': new DB({ predefined: mounts.cursor || [] }),
		'@cursor-local': new DB({ predefined: mounts.cursorLocal || [] }),
		'@vscode': new DB({ predefined: mounts.vscode || [] }),
		'@vscode-local': new DB({ predefined: mounts.vscodeLocal || [] }),
		'@claude': new DB({ predefined: mounts.claude || [] }),
		'@claude-local': new DB({ predefined: mounts.claudeLocal || [] }),
	}
	await root.connect()
	for (const [alias, db] of Object.entries(subDbs)) {
		await db.connect()
		root.mount(alias, db)
	}
	root.seal()
	return { root, subDbs }
}

describe('v3.8.0 — Workflows & Skills Sync Contract', () => {
	it('EditorDetector includes skills directories for all 4 editors including claude', () => {
		const claude = EditorDetector.EDITORS.find((e) => e.id === 'claude')
		assert.ok(claude, 'Claude editor must exist')
		assert.equal(claude.globalSkillsDir, '@claude/skills')
		assert.equal(claude.localSkillsDir, '@claude-local/skills')
	})

	it('AiAppModel registers UpdateApp as a subcommand', () => {
		assert.ok(
			AiAppModel.command.options.includes(UpdateApp),
			'UpdateApp must be registered in AiAppModel.command.options'
		)
		assert.equal(UpdateApp.alias, 'update')
	})

	it('resolves locale from --lang, then @ws/AGENTS.md frontmatter, then LANG, fallback en', async () => {
		const { root } = await createTestDb({
			ws: [
				['AGENTS.md', '---\nlocale: uk\n---\n# Workspace'],
				['docs/uk/workflows/check.md', '# Check UK'],
				['docs/en/workflows/check.md', '# Check EN'],
				['docs/en/workflows/only-en.md', '# Only EN'],
			],
			geminiLocal: [['skills/.keep', '']],
			gemini: [['config/mcp_config.json', { mcpServers: {} }]],
		})

		const app = new InstallApp({ mcp: false, rules: false, skills: true }, { db: root })
		for await (const _ of app.run()) {
			// consume
		}

		const ukSkill = await root.loadDocument('@gemini-local/skills/check.md')
		const fallbackSkill = await root.loadDocument('@gemini-local/skills/only-en.md')
		assert.equal(ukSkill, '# Check UK')
		assert.equal(fallbackSkill, '# Only EN')
	})

	it('cascades sources: @ws/docs -> cached assets -> @app/assets/workflows', async () => {
		const { root } = await createTestDb({
			app: [
				['assets/workflows/en/bundled.md', '# Bundled EN'],
				['assets/workflows/uk/bundled.md', '# Bundled UK'],
			],
			ws: [['.nan0web/cnai/assets/workflows/uk/cached.md', '# Cached UK']],
			gemini: [['config/mcp_config.json', { mcpServers: {} }]],
		})

		const app = new InstallApp(
			{ lang: 'uk', mcp: false, rules: false, skills: true },
			{ db: root }
		)
		for await (const _ of app.run()) {
			// consume
		}

		const cached = await root.loadDocument('@gemini-local/skills/cached.md')
		const bundled = await root.loadDocument('@gemini-local/skills/bundled.md')
		assert.equal(cached, '# Cached UK')
		assert.equal(bundled, '# Bundled UK')
	})

	it('fetches workflows from GitHub using package.json repository url when --remote is set', async () => {
		const { root } = await createTestDb({
			app: [
				[
					'package.json',
					{
						name: '@nan0web/cnai',
						repository: { type: 'git', url: 'https://github.com/nan0web/nan.web.git' },
					},
				],
			],
			gemini: [['config/mcp_config.json', { mcpServers: {} }]],
		})

		const mockFetch = async (url) => {
			if (url.includes('api.github.com/repos/nan0web/nan.web/contents/docs/uk/workflows')) {
				return {
					ok: true,
					json: async () => [
						{
							name: 'remote-skill.md',
							type: 'file',
							download_url: 'https://raw.githubusercontent.com/nan0web/nan.web/main/docs/uk/workflows/remote-skill.md',
						},
					],
				}
			}
			if (url.includes('remote-skill.md')) {
				return { ok: true, text: async () => '# Remote Skill UK' }
			}
			return { ok: false, status: 404, json: async () => ({}), text: async () => '' }
		}

		const app = new InstallApp(
			{ lang: 'uk', remote: true, mcp: false, rules: false, skills: true },
			{ db: root, fetch: mockFetch }
		)
		const intents = []
		for await (const intent of app.run()) {
			intents.push(intent)
		}

		const cachedAsset = await root.loadDocument('@ws/.nan0web/cnai/assets/workflows/uk/remote-skill.md')
		const syncedSkill = await root.loadDocument('@gemini-local/skills/remote-skill.md')
		assert.equal(cachedAsset, '# Remote Skill UK')
		assert.equal(syncedSkill, '# Remote Skill UK', `Intents: ${JSON.stringify(intents)}`)
	})

	it('tracks manifest.jsonl and removes legacy skills unless --store-legacy is set', async () => {
		const { root } = await createTestDb({
			ws: [
				['docs/uk/workflows/active.md', '# Active'],
				['docs/uk/workflows/task-pool.md', '# Task Pool'],
			],
			gemini: [['config/mcp_config.json', { mcpServers: {} }]],
		})

		// First install with task-pool.md
		const first = new InstallApp({ lang: 'uk', mcp: false, rules: false }, { db: root })
		for await (const _ of first.run()) {
			// consume
		}

		const manifest1 = await root.loadDocument('@ws/.nan0web/cnai/manifest.jsonl')
		assert.match(manifest1, /task-pool\.md/)
		assert.match(manifest1, /active\.md/)

		// Remove task-pool.md from source
		await root.dropDocument('@ws/docs/uk/workflows/task-pool.md')

		// Install with --store-legacy keeps task-pool.md
		const keepLegacy = new InstallApp(
			{ lang: 'uk', mcp: false, rules: false, storeLegacy: true },
			{ db: root }
		)
		for await (const _ of keepLegacy.run()) {
			// consume
		}
		const kept = await root.loadDocument('@gemini-local/skills/task-pool.md')
		assert.equal(kept, '# Task Pool')

		// Default install removes legacy task-pool.md
		const cleanInstall = new InstallApp(
			{ lang: 'uk', mcp: false, rules: false, storeLegacy: false },
			{ db: root }
		)
		for await (const _ of cleanInstall.run()) {
			// consume
		}
		const removed = await root.loadDocument('@gemini-local/skills/task-pool.md').catch(() => undefined)
		assert.equal(removed, undefined)
		const manifest2 = await root.loadDocument('@ws/.nan0web/cnai/manifest.jsonl')
		assert.doesNotMatch(manifest2, /task-pool\.md/)
		assert.match(manifest2, /active\.md/)
	})

	it('writes manifest and cache to @nan0/cnai when --global is true', async () => {
		const { root } = await createTestDb({
			ws: [['docs/en/workflows/global-one.md', '# Global One']],
			claude: [['claude_desktop_config.json', { mcpServers: {} }]],
		})

		const app = new InstallApp(
			{ lang: 'en', global: true, mcp: false, rules: false },
			{ db: root }
		)
		for await (const _ of app.run()) {
			// consume
		}

		const claudeSkill = await root.loadDocument('@claude/skills/global-one.md')
		assert.equal(claudeSkill, '# Global One')

		const globalManifest = await root.loadDocument('@nan0/cnai/manifest.jsonl')
		assert.match(globalManifest, /global-one\.md/)
	})
})
