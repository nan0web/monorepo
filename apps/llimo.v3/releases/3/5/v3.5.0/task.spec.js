import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ChatSessionModel } from '../../../../src/domain/app/ChatSessionModel.js'
import { InputPacker } from '../../../../src/domain/app/chat/InputPacker.js'
import { ValidateCommand } from '../../../../src/domain/app/commands/ValidateCommand.js'
import { PipelineApp } from '../../../../src/domain/pipeline/PipelineApp.js'

describe('Release v3.5.0 Contract: @nan0web/llimo.v3 domain modules', () => {
	it('exports core chat, validation, and pipeline models', () => {
		assert.equal(typeof ChatSessionModel, 'function')
		assert.equal(typeof InputPacker, 'function')
		assert.equal(typeof ValidateCommand, 'function')
		assert.equal(typeof PipelineApp, 'function')
	})
})
