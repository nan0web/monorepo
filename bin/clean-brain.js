#!/usr/bin/env node
/**
 * @file clean-brain.js
 * CLI bootstrap for CleanBrainCommand (ModelAsApp) using NaN0Web platform.
 */
import { bootstrapApp } from '@nan0web/ui-cli'
import DBFS from '@nan0web/db-fs'
import { CleanBrainCommand } from '../src/domain/app/CleanBrainCommand.js'

const db = new DBFS()

bootstrapApp(CleanBrainCommand, { db }).catch((err) => {
	console.error(err)
	process.exit(1)
})
