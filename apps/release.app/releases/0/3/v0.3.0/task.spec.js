import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ReleaseApp } from '../../../../src/domain/app/ReleaseApp.js'

describe('Release v0.3.0 Contract: @nan0web/release.app', () => {
	it('registers ValidateCommand and Todo/Tray/Sync commands in ReleaseApp.command', () => {
		const options = ReleaseApp.command?.options || []
		const names = options.map((Cmd) => Cmd?.name).filter(Boolean)
		assert.ok(names.includes('ValidateCommand'), 'ValidateCommand must be registered')
		assert.ok(names.includes('TodoCommand'), 'TodoCommand must be registered')
		assert.ok(names.includes('TrayCommand'), 'TrayCommand must be registered')
		assert.ok(names.includes('TodoServeCommand'), 'TodoServeCommand must be registered')
		assert.ok(names.includes('SyncCommand'), 'SyncCommand must be registered')
	})
})
