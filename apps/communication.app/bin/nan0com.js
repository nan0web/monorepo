#!/usr/bin/env node
/**
 * @file CLI entry point for @nan0web/communication.app (nan0com).
 */
import { bootstrapApp } from '@nan0web/ui-cli'
import { CommunicationApp } from '../src/domain/CommunicationApp.js'
import { GitTransport } from '../src/infra/GitTransport.js'
import { Notifier } from '../src/infra/Notifier.js'

const git = new GitTransport()
const notify = new Notifier()

bootstrapApp(CommunicationApp, { root: '.', git, notify }).catch((err) => {
	console.error(err)
	process.exit(1)
})
