#!/usr/bin/env node

/**
 * mcp-server — Thin bootstrap wrapper for McpServerApp (cwd-rooted, standalone).
 */
import { bootstrapApp } from '@nan0web/ui-cli'
import DBFS from '@nan0web/db-fs'
import { McpServerApp } from '../src/domain/apps/McpServerApp.js'

const cwd = process.cwd()
const db = new DBFS({ root: cwd })

bootstrapApp(McpServerApp, {
	db,
	appName: 'nan0web-knowledge',
}).catch((err) => {
	console.error(err)
	process.exit(1)
})
