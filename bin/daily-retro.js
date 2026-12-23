#!/usr/bin/env node
/**
 * @file daily-retro.js
 * CLI bootstrap for DailyRetroApp (ModelAsApp) using NaN0Web platform.
 */
import { bootstrapApp } from '@nan0web/ui-cli'
import DBFS from '@nan0web/db-fs'
import { DailyRetroApp } from '../src/domain/app/DailyRetroApp.js'
import { NodeRetroScanner } from '../src/infra/NodeRetroScanner.js'

const argv = process.argv
	.slice(2)
	.filter((arg) => arg !== '--')
	.map((arg) => {
	if (arg === '--7ios') return '--sevenIos'
	if (arg === '--root') return '--roots'
	if (arg === '--exclude') return '--excludes'
	if (arg === '--day-start') return '--dayStartHour'
	return arg
})

const db = new DBFS()
const scanner = new NodeRetroScanner(db)

bootstrapApp(DailyRetroApp, { db, scanner, argv }).catch((err) => {
	console.error(err)
	process.exit(1)
})
