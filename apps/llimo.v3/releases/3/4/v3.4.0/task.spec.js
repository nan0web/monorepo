import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import DBFS from '@nan0web/db-fs'
import { AiStrategyModel } from '../../../../src/domain/strategy/AiStrategyModel.js'
import { ChatSessionModel } from '../../../../src/domain/app/ChatSessionModel.js'
import { computeHallucinationRate } from '../../../../src/domain/app/commands/ValidateCommand.js'
import { applySearchReplace } from '../../../../src/domain/app/chat/FileChangeProcessor.js'

describe('@nan0web/llimo.v3 v3.4.0 release contracts', () => {
	it('AiStrategyModel uses Zero-Value default skipValidate: false and policy fields', () => {
		const strategy = new AiStrategyModel()
		assert.equal(strategy.maxHallucinationRate, 0.05)
		assert.equal(strategy.hallucinationMaxRetries, 1)
		assert.equal(strategy.hallucinationAction, 'retry_then_fallback')
		assert.equal(strategy.skipValidate, false)
	})

	it('AiStrategyModel cascades upward via createRootUp and resolves real source path', async () => {
		const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'llimo-strat-'))
		try {
			const nested = path.join(rootDir, 'a', 'b')
			await fs.mkdir(path.join(rootDir, '.agent'), { recursive: true })
			await fs.mkdir(nested, { recursive: true })
			const realFile = path.join(rootDir, '.agent', 'strategy.nan0')
			await fs.writeFile(realFile, 'budgetLimitUsd: 7.5\n', 'utf8')

			const db = new DBFS({ root: nested })
			const { strategy, source, isLocal } = await AiStrategyModel.loadWithSource(db)
			assert.equal(isLocal, true)
			assert.equal(strategy.budgetLimitUsd, 7.5)
			assert.equal(source, await fs.realpath(realFile))
		} finally {
			await fs.rm(rootDir, { recursive: true, force: true })
		}
	})

	it('registers @validate and @help commands with metadata', () => {
		const aliases = ChatSessionModel.commands.map((c) => c.alias)
		assert.ok(aliases.includes('validate'))
		assert.ok(aliases.includes('help'))
		for (const Cmd of ChatSessionModel.commands) {
			assert.ok(Cmd.help, `${Cmd.alias} missing help`)
			assert.ok(Cmd.usage, `${Cmd.alias} missing usage`)
		}
	})

	it('computes Jaccard H_r and applies strict SEARCH/REPLACE', () => {
		assert.equal(computeHallucinationRate(['a.js'], ['a.js']).hallucinationRate, 0)
		assert.equal(computeHallucinationRate(['a.js', 'b.js'], ['a.js']).hallucinationRate, 0.5)
		assert.equal(
			applySearchReplace('hello world', '<<<<<<< SEARCH\nworld\n=======\nnan0\n>>>>>>> REPLACE'),
			'hello nan0'
		)
	})
})
