import crypto from 'node:crypto'
import { Model } from '@nan0web/types'

/**
 * Projection — standardized Intent -> Resolver -> Projection result contract
 * exposing resource metadata and exact line slice before full file reads.
 */
export class Projection extends Model {
	static source = { help: 'Relative or virtual source path', type: 'string', default: '' }
	static totalLines = { help: 'Total line count of full source', type: 'number', default: 0 }
	static bytes = { help: 'Byte size of full source (UTF-8)', type: 'number', default: 0 }
	static totalTokens = { help: 'Estimated token count of full source', type: 'number', default: 0 }
	static hash = { help: 'SHA-256 hex digest of full source', type: 'string', default: '' }
	static slice = { help: '1-based inclusive [startLine, endLine] range', default: () => [1, 1] }
	static content = { help: 'Projected text slice content', type: 'string', default: '' }

	/**
	 * @param {Partial<Projection> | Record<string, any>} [data={}]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Relative or virtual source path */ this.source
		/** @type {number} Total line count of full source */ this.totalLines =
			Number(this.totalLines) || 0
		/** @type {number} Byte size of full source (UTF-8) */ this.bytes = Number(this.bytes) || 0
		/** @type {number} Estimated token count of full source */ this.totalTokens =
			Number(this.totalTokens) || 0
		/** @type {string} SHA-256 hex digest of full source */ this.hash
		/** @type {[number, number]} 1-based inclusive [startLine, endLine] range */ this.slice
		/** @type {string} Projected text slice content */ this.content
	}

	/**
	 * Builds a Projection with computed line/byte/token/hash metadata and optional line slice.
	 * @param {string} source
	 * @param {string} fullContent
	 * @param {{ slice?: [number, number] }} [opts={}]
	 * @returns {Projection}
	 */
	static fromContent(source, fullContent, opts = {}) {
		const text = String(fullContent ?? '')
		const lines = text.split('\n')
		const totalLines = lines.length
		const bytes = Buffer.byteLength(text, 'utf8')
		const totalTokens = Math.ceil(bytes / 4)
		const hash = crypto.createHash('sha256').update(text).digest('hex')
		const [rawStart, rawEnd] = Array.isArray(opts.slice) ? opts.slice : [1, totalLines]
		const start = Math.max(1, Math.min(Number(rawStart) || 1, totalLines))
		const end = Math.max(start, Math.min(Number(rawEnd) || totalLines, totalLines))
		const content = lines.slice(start - 1, end).join('\n')
		return new Projection({
			source,
			totalLines,
			bytes,
			totalTokens,
			hash,
			slice: [start, end],
			content,
		})
	}
}
