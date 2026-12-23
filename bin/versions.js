#!/usr/bin/env node
/**
 * @file versions.js
 * CLI bootstrap for VersionsApp (ModelAsApp).
 */
import { bootstrapApp } from '@nan0web/ui-cli'
import { VersionsApp } from '../src/domain/app/VersionsApp.js'
import { NodeVersionsAdapter } from '../src/infra/NodeVersionsAdapter.js'

bootstrapApp(VersionsApp, {
	appName: 'versions',
	root: '.',
	port: new NodeVersionsAdapter(),
}).catch((err) => {
	console.error(err)
	process.exit(1)
})
