#!/usr/bin/env node
import process from 'node:process'
import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import FS from '@nan0web/db-fs'
import Logger from '@nan0web/log'

const logger = new Logger(Logger.detectLevel(process.argv))

/** Parse YAML frontmatter block including simple nested list of objects */
function parseFrontmatter(content) {
	const lines = content.split('\n')
	if (lines[0]?.trim() !== '---') return {}
	const meta = {}
	let currentListKey = null
	let currentObj = null

	for (let i = 1; i < lines.length; i++) {
		const rawLine = lines[i]
		const line = rawLine.trim()
		if (line === '---') break
		if (!line || line.startsWith('#')) continue

		const indent = rawLine.search(/\S/)
		if (indent === 0) {
			currentListKey = null
			currentObj = null
			const colon = line.indexOf(':')
			if (colon === -1) continue
			const key = line.slice(0, colon).trim()
			const val = line.slice(colon + 1).trim().replace(/^['"]|['"]$/g, '')
			if (key === 'tags') {
				const raw = val.replace(/^\[|\]$/g, '')
				meta.tags = raw.split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean)
			} else if (!val) {
				meta[key] = []
				currentListKey = key
			} else {
				meta[key] = val
			}
			continue
		}

		if (currentListKey && line.startsWith('- ')) {
			currentObj = {}
			meta[currentListKey].push(currentObj)
			const rest = line.slice(2).trim()
			const colon = rest.indexOf(':')
			if (colon !== -1) {
				const k = rest.slice(0, colon).trim()
				const v = rest.slice(colon + 1).trim().replace(/^['"]|['"]$/g, '')
				currentObj[k] = v
			}
			continue
		}

		if (currentObj) {
			const colon = line.indexOf(':')
			if (colon !== -1) {
				const k = line.slice(0, colon).trim()
				const v = line.slice(colon + 1).trim().replace(/^['"]|['"]$/g, '')
				currentObj[k] = v
			}
		}
	}
	return meta
}

/** Read sections and statuses definitions from `<subDir>/AGENTS.md` frontmatter */
async function readConfig(subDir) {
	const file = path.resolve(process.cwd(), subDir, 'AGENTS.md')
	const content = await readFile(file, 'utf-8').catch(() => '')
	const fm = parseFrontmatter(content)
	return {
		sections: Array.isArray(fm.sections) ? fm.sections : [],
		statuses: Array.isArray(fm.statuses) ? fm.statuses : [],
	}
}

/** Read package.json metadata if present */
async function readPkgJson(dirPath) {
	try {
		const raw = await readFile(path.join(dirPath, 'package.json'), 'utf-8')
		const pkg = JSON.parse(raw)
		const bins = pkg.bin
			? typeof pkg.bin === 'string'
				? [path.basename(pkg.bin)]
				: Object.keys(pkg.bin)
			: []
		return {
			pkgName: pkg.name || '',
			version: pkg.version || '',
			pkgDescription: pkg.description || '',
			bins,
		}
	} catch {
		return { pkgName: '', version: '', pkgDescription: '', bins: [] }
	}
}

/** Extract frontmatter from project.md / docs/en/project.md / README.md and merge with package.json */
async function getModuleInfo(dirPath) {
	const pkg = await readPkgJson(dirPath)
	let fm = {}
	for (const file of ['project.md', 'docs/uk/project.md', 'README.md']) {
		try {
			const content = await readFile(path.join(dirPath, file), 'utf-8')
			const parsed = parseFrontmatter(content)
			if (parsed.description || parsed.category || parsed.status || parsed.tags) {
				fm = { ...parsed, ...fm }
			}
			if (fm.description && fm.category && fm.status) break
		} catch {}
	}
	let enDescription = fm.description_en || ''
	if (!enDescription) {
		try {
			const enContent = await readFile(path.join(dirPath, 'docs/en/project.md'), 'utf-8')
			enDescription = parseFrontmatter(enContent).description || ''
		} catch {}
	}
	return {
		...pkg,
		description: fm.description || pkg.pkgDescription || '*Опис відсутній*',
		descriptionEn: enDescription || pkg.pkgDescription || fm.description || '*No description*',
		category: fm.category || 'other',
		status: fm.status || (pkg.pkgName ? 'wip' : 'draft'),
		tags: fm.tags || [],
	}
}

/** Collect subdirectories inside workspace folder */
async function collectModules(subDir) {
	const rootPath = path.resolve(process.cwd(), subDir)
	const names = await readdir(rootPath).catch(() => [])
	const items = []
	for (const name of names) {
		if (name.startsWith('.') || name === 'node_modules' || name === '_' || name === 'dist') continue
		if (subDir === 'apps' && name === '3rdparty') continue
		const modPath = path.join(rootPath, name)
		const st = await stat(modPath).catch(() => null)
		if (!st?.isDirectory()) continue
		const info = await getModuleInfo(modPath)
		items.push({ name, workspace: subDir, path: `${subDir}/${name}`, ...info })
	}
	return items.sort((a, b) => a.name.localeCompare(b.name))
}

/** Render a markdown table for a group of modules */
function renderSectionTable(items, statusMap, lang) {
	const header =
		lang === 'en'
			? '| Module | Version | Status | CLI | Description |\n| :--- | :--- | :--- | :--- | :--- |'
			: '| Модуль | Версія | Статус | CLI | Опис та призначення |\n| :--- | :--- | :--- | :--- | :--- |'
	const lines = [header]
	for (const item of items) {
		const link = `**[${item.name}](./${item.name})**`
		const ver = item.version ? `\`${item.version}\`` : '—'
		const badge = statusMap.get(item.status)?.badge || item.status
		const cli = item.bins.length ? item.bins.map((b) => `\`${b}\``).join(', ') : '—'
		const rawDesc = lang === 'en' ? item.descriptionEn : item.description
		lines.push(`| ${link} | ${ver} | ${badge} | ${cli} | ${rawDesc.replace(/\|/g, '\\|')} |`)
	}
	return lines.join('\n')
}

/** Build localized README.md or README.en.md for packages/ or apps/ */
function buildReadme({ title, langSwitch, intro, sections, statuses, items, lang }) {
	const statusMap = new Map(statuses.map((s) => [s.id, s]))
	const byCat = new Map()
	for (const item of items) {
		if (!byCat.has(item.category)) byCat.set(item.category, [])
		byCat.get(item.category).push(item)
	}

	const toAnchor = (str) =>
		str.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-')

	const secTitle = (s) => (lang === 'en' ? s.title_en || s.title : s.title)
	const secSub = (s) => (lang === 'en' ? s.subtitle_en || s.subtitle : s.subtitle)

	const toc = sections
		.filter((s) => byCat.has(s.id))
		.map((s) => `- [${secTitle(s)}](#${toAnchor(secTitle(s))}) (${byCat.get(s.id).length})`)

	const legendItems = statuses.map((s) => `\`${s.badge}\` — ${lang === 'en' ? s.label_en || s.label : s.label}`)
	const legendLabel = lang === 'en' ? '**Status legend:**' : '**Легенда статусів:**'
	const tocTitle = lang === 'en' ? '## 🧭 Contents' : '## 🧭 Зміст'

	const md = [
		`# ${title}`,
		'',
		langSwitch,
		'',
		intro,
		'',
		tocTitle,
		'',
		...toc,
		'',
		`${legendLabel} ${legendItems.join(' · ')}`,
		'',
	]

	for (const section of sections) {
		const list = byCat.get(section.id)
		if (!list?.length) continue
		md.push(`## ${secTitle(section)}`, '', secSub(section) || '', '', renderSectionTable(list, statusMap, lang), '')
	}

	const uncategorized = byCat.get('other')
	if (uncategorized?.length) {
		const otherTitle = lang === 'en' ? '## 📦 Other modules (`other`)' : '## 📦 Інші модулі (`other`)'
		md.push(otherTitle, '', renderSectionTable(uncategorized, statusMap, lang), '')
	}

	const footer =
		lang === 'en'
			? `> Auto-generated by [bin/indexator.js](../bin/indexator.js) (\`pnpm run test:index\`) · Modules in catalog: **${items.length}**`
			: `> Згенеровано автоматично скриптом [bin/indexator.js](../bin/indexator.js) (\`pnpm run test:index\`) · Модулів у каталозі: **${items.length}**`

	md.push('---', footer, '')
	return md.join('\n')
}

async function main() {
	logger.info(Logger.style(Logger.LOGO, { color: Logger.MAGENTA }))
	const [pkgCfg, appCfg, packages, apps] = await Promise.all([
		readConfig('packages'),
		readConfig('apps'),
		collectModules('packages'),
		collectModules('apps'),
	])

	const rootDb = new FS({ root: '.' })
	await rootDb.connect()

	await rootDb.saveDocument(
		'packages/README.md',
		buildReadme({
			title: '📦 Пакети Екосистеми NaN•Web (`packages/*`)',
			langSwitch: '> 🇺🇦 Українська · [🇬🇧 English](./README.en.md)',
			intro: 'Каталог усіх модулів ядра `@nan0web/*`. Для локальної перевірки будь-якого пакета виконайте `pnpm --filter @nan0web/<pkg> run test:all`. Правила розробки — у [packages/AGENTS.md](./AGENTS.md).',
			...pkgCfg,
			items: packages,
			lang: 'uk',
		}),
	)
	await rootDb.saveDocument(
		'packages/README.en.md',
		buildReadme({
			title: '📦 NaN•Web Ecosystem Packages (`packages/*`)',
			langSwitch: '> [🇺🇦 Українська](./README.md) · 🇬🇧 English',
			intro: 'Catalog of all `@nan0web/*` core modules. To verify any package locally, run `pnpm --filter @nan0web/<pkg> run test:all`. Development rules — in [packages/AGENTS.md](./AGENTS.md).',
			...pkgCfg,
			items: packages,
			lang: 'en',
		}),
	)
	logger.success(`Generated packages/README.md & README.en.md (${packages.length} packages)`)

	await rootDb.saveDocument(
		'apps/README.md',
		buildReadme({
			title: '🚀 Додатки NaN•Web (`apps/*`)',
			langSwitch: '> 🇺🇦 Українська · [🇬🇧 English](./README.en.md)',
			intro: 'Суверенні додатки платформи, побудовані на `ModelAsApp` та OLMUI-адаптерах (`ui-cli`, `ui-lit`, `ui-react`). Правила розробки та перевірки — у [apps/AGENTS.md](./AGENTS.md).',
			...appCfg,
			items: apps,
			lang: 'uk',
		}),
	)
	await rootDb.saveDocument(
		'apps/README.en.md',
		buildReadme({
			title: '🚀 NaN•Web Applications (`apps/*`)',
			langSwitch: '> [🇺🇦 Українська](./README.md) · 🇬🇧 English',
			intro: 'Sovereign platform applications built on `ModelAsApp` and OLMUI adapters (`ui-cli`, `ui-lit`, `ui-react`). Development and verification rules — in [apps/AGENTS.md](./AGENTS.md).',
			...appCfg,
			items: apps,
			lang: 'en',
		}),
	)
	logger.success(`Generated apps/README.md & README.en.md (${apps.length} apps)`)

	const allItems = [...packages, ...apps]
	const headers = ['name', 'workspace', 'path', 'tags', 'category', 'status', 'description']
	const escape = (str) => `"${String(str).replace(/"/g, '""')}"`
	const csvLines = [headers.join(',')]
	for (const item of allItems) {
		csvLines.push(
			[item.name, item.workspace, item.path, item.tags.join(' '), item.category, item.status, item.description]
				.map(escape)
				.join(','),
		)
	}
	await rootDb.saveDocument('nan0web_store.csv', csvLines.join('\n'))
	logger.success(`Generated nan0web_store.csv with ${allItems.length} modules`)
}

main().catch((err) => {
	logger.error(err)
	process.exit(1)
})
