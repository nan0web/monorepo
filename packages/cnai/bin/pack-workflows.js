#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'

const pkgRoot = path.resolve(import.meta.dirname, '..')
const monoDocsDir = path.resolve(pkgRoot, '../../docs')
const assetsDir = path.join(pkgRoot, 'assets', 'workflows')

if (!fs.existsSync(monoDocsDir)) {
	process.exit(0)
}

const locales = fs.readdirSync(monoDocsDir, { withFileTypes: true }).filter((d) => d.isDirectory())

for (const loc of locales) {
	const srcWorkflows = path.join(monoDocsDir, loc.name, 'workflows')
	if (!fs.existsSync(srcWorkflows)) continue

	const destWorkflows = path.join(assetsDir, loc.name)
	fs.mkdirSync(destWorkflows, { recursive: true })

	const files = fs.readdirSync(srcWorkflows, { withFileTypes: true })
	for (const file of files) {
		if (!file.isFile() || !file.name.endsWith('.md')) continue
		fs.copyFileSync(path.join(srcWorkflows, file.name), path.join(destWorkflows, file.name))
	}
}
