import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import DB from '@nan0web/db'
import { UnpackCommand, formatBoundaryBlocks } from './PackCommands.js'

describe('PackCommands (boundary format)', () => {
	it('formats files into strict boundary blocks', () => {
		const out = formatBoundaryBlocks([
			{ filename: 'src/a.js', content: 'export const a = 1\n' },
			{ filename: 'src/b.js', content: 'export const b = 2' },
		])
		assert.match(out, /---boundary:src\/a\.js---/)
		assert.match(out, /export const a = 1/)
		assert.match(out, /---boundary:src\/b\.js---/)
		assert.match(out, /---boundary---/)
	})

	it('previews unpacked boundary files in dry mode without saving', async () => {
		const db = new DB()
		await db.connect()
		const saved = []
		db.saveDocument = async (key, val) => {
			saved.push({ key, val })
		}
		const content = formatBoundaryBlocks([{ filename: 'src/demo.js', content: 'export default 42' }])
		const cmd = new UnpackCommand({ input: content, dry: true }, { db, t: (v) => v })

		let finalResult
		const gen = cmd.run()
		while (true) {
			const step = await gen.next()
			if (step.done) {
				finalResult = step.value
				break
			}
		}
		assert.equal(finalResult.data.status, 'ok')
		assert.equal(finalResult.data.dry, true)
		assert.deepEqual(finalResult.data.files, ['src/demo.js'])
		assert.equal(saved.length, 0)
	})

	it('writes unpacked boundary files via db when dry is false', async () => {
		const db = new DB()
		await db.connect()
		const saved = []
		db.saveDocument = async (key, val) => {
			saved.push({ key, val })
		}
		const content = formatBoundaryBlocks([{ filename: 'src/hello.js', content: 'export const hi = true' }])
		const cmd = new UnpackCommand({ input: content, dry: false }, { db, t: (v) => v })

		let finalResult
		const gen = cmd.run()
		while (true) {
			const step = await gen.next()
			if (step.done) {
				finalResult = step.value
				break
			}
		}
		assert.equal(finalResult.data.status, 'ok')
		assert.equal(saved.length, 1)
		assert.equal(saved[0].key, 'src/hello.js')
		assert.match(saved[0].val, /export const hi = true/)
	})
})
