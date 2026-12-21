import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { table } from './table.js'
import { VirtualTerminal } from '../test/VirtualTerminal.js'

describe('Table Implementation Unit Tests', () => {
    let vt
	beforeEach(() => { vt = new VirtualTerminal() })
	afterEach(() => { vt.restore() })

    it('should render static table successfully', async () => {
        const data = [{ id: 1, name: 'Apple' }, { id: 2, name: 'Banana' }]
        const res = await table({ data, interactive: false })
        
        assert.equal(res.cancelled, false)
        assert.deepEqual(res.value, data)
        const output = vt.output.join('')
        assert.ok(output.includes('Apple'))
        assert.ok(output.includes('Banana'))
    })

    it('should forward widths option to Logger.table', async () => {
        const calls = []
        const mockLogger = {
            info: () => {},
            table: (rows, cols, opts) => calls.push({ rows, cols, opts }),
        }
        await table({
            data: [{ a: 'x', b: 'y' }],
            columns: ['a', 'b'],
            aligns: ['left', 'right'],
            widths: [12, 8],
            interactive: false,
            logger: mockLogger,
        })
        assert.equal(calls.length, 1)
        assert.deepEqual(calls[0].opts, { aligns: ['left', 'right'], widths: [12, 8] })
    })
})
