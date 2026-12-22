import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { stringifyCSV, formatTable, parseCSV0 } from '../../../../../index.js'

describe('v3.7.0 — stringifyCSV skipHeader & formatTable', () => {
	const sampleRows = [
		{ id: 1, name: 'Alpha', pricing: { prompt: 0.01 } },
		{ id: 2, name: 'Beta, Inc.', pricing: { prompt: 0.02 } },
	]

	describe('stringifyCSV skipHeader', () => {
		it('keeps header by default (backward compatible)', () => {
			const csv = stringifyCSV([
				{ id: 1, name: 'A' },
				{ id: 2, name: 'B' },
			])
			assert.equal(csv, 'id,name\n1,A\n2,B')
		})

		it('omits header when skipHeader is true', () => {
			const csv = stringifyCSV(
				[
					{ id: 1, name: 'A' },
					{ id: 2, name: 'B' },
				],
				',',
				'"',
				'\n',
				true,
			)
			assert.equal(csv, '1,A\n2,B')
		})

		it('respects custom delimiter, quote, eol with skipHeader', () => {
			const csv = stringifyCSV(
				[
					{ id: 1, note: 'a;b' },
					{ id: 2, note: 'c' },
				],
				';',
				'"',
				'\r\n',
				true,
			)
			assert.equal(csv, '1;"a;b"\r\n2;c')
		})

		it('returns empty string for empty array and passes string through', () => {
			assert.equal(stringifyCSV([], ',', '"', '\n', true), '')
			assert.equal(stringifyCSV('raw,text', ',', '"', '\n', true), 'raw,text')
		})
	})

	describe('formatTable formats', () => {
		const flatRows = [
			{ id: 1, name: 'Alpha', note: 'a,b' },
			{ id: 2, name: 'Beta', note: 'c' },
		]

		it('formats as csv by default and supports skipHeader', () => {
			assert.equal(formatTable(flatRows), 'id,name,note\n1,Alpha,"a,b"\n2,Beta,c')
			assert.equal(
				formatTable(flatRows, { format: 'csv', skipHeader: true }),
				'1,Alpha,"a,b"\n2,Beta,c',
			)
		})

		it('formats as tsv with tab delimiter and supports skipHeader', () => {
			assert.equal(
				formatTable(flatRows, { format: 'tsv' }),
				'id\tname\tnote\n1\tAlpha\ta,b\n2\tBeta\tc',
			)
			assert.equal(
				formatTable(flatRows, { format: 'tsv', skipHeader: true }),
				'1\tAlpha\ta,b\n2\tBeta\tc',
			)
		})

		it('formats as compact without quotes using tab separator by default', () => {
			const rowsWithQuotes = [{ a: 'hello\tworld', b: 'say "hi"' }]
			assert.equal(
				formatTable(rowsWithQuotes, { format: 'compact' }),
				'a\tb\nhello\tworld\tsay "hi"',
			)
			assert.equal(
				formatTable(rowsWithQuotes, { format: 'compact', skipHeader: true, separator: ' ' }),
				'hello\tworld say "hi"',
			)
		})

		it('formats as table with " | " separator by default and honors label and skipHeader', () => {
			const columns = [
				{ key: 'id', label: 'ID' },
				{ key: 'name', label: 'Name' },
			]
			assert.equal(
				formatTable(sampleRows, { format: 'table', columns }),
				'ID | Name\n1 | Alpha\n2 | Beta, Inc.',
			)
			assert.equal(
				formatTable(sampleRows, { format: 'table', columns, skipHeader: true, separator: ' :: ' }),
				'1 :: Alpha\n2 :: Beta, Inc.',
			)
		})

		it('formats as csv0 with FrontMatter and respects skipHeader', () => {
			const columns = ['id', 'name']
			const withHead = formatTable(sampleRows, { format: 'csv0', columns })
			const parsedWithHead = parseCSV0(withHead)
			assert.equal(parsedWithHead.meta?.head, true)
			assert.ok(parsedWithHead.csvBody.startsWith('id,name\n'))

			const noHead = formatTable(sampleRows, { format: 'csv0', columns, skipHeader: true })
			const parsedNoHead = parseCSV0(noHead)
			assert.equal(parsedNoHead.meta?.head, false)
			assert.ok(parsedNoHead.csvBody.startsWith('1,Alpha\n'))
		})
	})

	describe('formatTable columns projection', () => {
		it('supports simple keys, dotted-path, label, and custom get(row)', () => {
			const out = formatTable(sampleRows, {
				format: 'table',
				columns: [
					'id',
					{ key: 'pricing.prompt', label: 'Prompt Price' },
					{ key: 'upper', label: 'UPPER', get: (r) => r.name.toUpperCase() },
				],
			})
			assert.equal(
				out,
				'id | Prompt Price | UPPER\n1 | 0.01 | ALPHA\n2 | 0.02 | BETA, INC.',
			)
		})

		it('handles empty rows and missing nested paths safely', () => {
			assert.equal(formatTable([], { format: 'csv' }), '')
			assert.equal(formatTable([], { format: 'table' }), '')
			assert.equal(
				formatTable([{ id: 1 }], { format: 'table', columns: ['id', 'a.b.c'] }),
				'id | a.b.c\n1 | ',
			)
		})

		it('respects custom delimiter and eol overrides', () => {
			const out = formatTable(
				[{ id: 1, name: 'A' }],
				{ format: 'csv', delimiter: ';', eol: '\r\n' },
			)
			assert.equal(out, 'id;name\r\n1;A')
		})
	})
})
