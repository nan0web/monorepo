import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { modelFromArgv } from '../../../../src/ui/core/modelFromArgv.js'
import { TableModel } from '../../../../src/domain/view/TableModel.js'
import { table } from '../../../../src/ui/impl/table.js'

class SampleAppModel {
	static width = { help: 'Column widths', type: 'string', default: '' }
	static noHeader = { help: 'Hide header', type: 'boolean', alias: 'no-header', default: false }

	constructor(data = {}) {
		Object.assign(this, data)
	}
}

describe('Release v3.5.3: Table widths & modelFromArgv valueless string flag', () => {
	it('TableModel defines static widths field with empty array default', () => {
		assert.deepEqual(TableModel.widths, { default: [] })
		const model = new TableModel({ widths: [10, 20] })
		assert.deepEqual(model.widths, [10, 20])
	})

	it('table() forwards widths to logger.table options', async () => {
		const calls = []
		const logger = {
			info: () => {},
			table: (rows, cols, opts) => calls.push({ rows, cols, opts }),
		}
		await table({
			data: [{ a: '1', b: '2' }],
			columns: ['a', 'b'],
			aligns: ['left', 'right'],
			widths: [10, 8],
			interactive: false,
			logger,
		})
		assert.deepEqual(calls[0].opts, { aligns: ['left', 'right'], widths: [10, 8] })
	})

	it('modelFromArgv keeps --no-header intact when --width has no value before it', () => {
		const parsed = modelFromArgv(SampleAppModel, ['--width', '--no-header'])
		assert.equal(parsed.width, 'true')
		assert.equal(parsed.noHeader, true)
	})
})
