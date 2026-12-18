#!/usr/bin/env node

/**
 * share.js — Sovereign Media Pipeline CLI
 *
 * Delegates to ShareAppCLI (ModelAsApp) which handles all commands,
 * help generation, and argument parsing automatically.
 */

import { bootstrapApp } from '@nan0web/ui-cli'
import { ShareAppCLI } from '../src/index.js'
import { ToolCheckerPort } from '../src/ports/ToolCheckerPort.js'

for (let i = 2; i < process.argv.length; i++) {
	if (process.argv[i] === '--cookies') {
		const next = process.argv[i + 1]
		if (!next || next.startsWith('-') || /^https?:\/\//.test(next)) {
			process.argv[i] = '--cookies=true'
		}
	}
}

bootstrapApp(ShareAppCLI, {
	root: '.',
	toolChecker: ToolCheckerPort,
}).catch((err) => {
	console.error(err)
	process.exit(1)
})

