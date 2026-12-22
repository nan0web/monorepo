import { DocumentStat } from '@nan0web/db'
import DBFSPath from './DBFSPath.js'

/**
 * Document operations layer for filesystem database.
 * Handles reading, saving, streaming, appending, and deleting documents.
 *
 * @class
 * @extends {DBFSPath}
 */
export default class DBFSDoc extends DBFSPath {
	/**
	 * Binary file extensions that must be read as raw Buffer instead of UTF-8 text.
	 * @type {string[]}
	 */
	static BINARY_EXTNAMES = [
		'.png',
		'.jpg',
		'.jpeg',
		'.webp',
		'.gif',
		'.bmp',
		'.ico',
		'.avif',
		'.tiff',
		'.tif',
		'.pdf',
		'.xlsx',
		'.xls',
		'.docx',
		'.doc',
		'.pptx',
		'.ppt',
		'.odt',
		'.ods',
		'.zip',
		'.gz',
		'.tar',
		'.7z',
		'.rar',
		'.mp3',
		'.wav',
		'.ogg',
		'.mp4',
		'.webm',
		'.mov',
		'.avi',
		'.woff',
		'.woff2',
		'.ttf',
		'.otf',
		'.eot',
		'.wasm',
		'.bin',
		'.exe',
		'.dll',
		'.so',
		'.dylib',
	]

	/**
	 * Ensures the current operation has proper access rights.
	 * @param {string} uri The URI to check access for.
	 * @param {"r"|"w"|"d"} [level="r"] The access level: read, write, or delete.
	 * @returns {Promise<void>}
	 */
	async ensureAccess(uri, level = 'r') {
		await super.ensureAccess(uri, level)
		const file = this.resolveSync(uri)
		if (uri.endsWith('/llm.config.js') || uri !== this.resolveAlias(uri)) {
			/** @note load config file or explicit aliases from anywhere */
			return
		}
		if (file.startsWith('..')) {
			throw new Error('No access outside of the db container')
		}
	}

	/**
	 * Returns the stat of the document without meta (cache) check.
	 * ```
	 * NO ACCESS CHECK!
	 * ```
	 * @param {string} uri The URI to stat the document from.
	 * @param {any} [context=this.context]
	 * @returns {Promise<DocumentStat>} The document stat.
	 */
	async statDocument(uri, context = this.context) {
		const mount = this._findMount(uri)
		if (mount) return mount.db.statDocument(mount.subUri, context)
		this.console.debug('Getting document statistics', { uri })
		const path = this.location(uri)
		try {
			if (!(await this.FS.exists(path))) {
				return new DocumentStat({
					error: new Error('Document not found'),
				})
			}
			const stat = await this.FS.stat(path)
			return DocumentStat.from(stat)
		} catch (/** @type {any} */ err) {
			return new DocumentStat({
				error: err,
			})
		}
	}

	/**
	 * Ensures the directory path for a given URI exists, creating it if necessary.
	 * @param {string} uri The URI to build the path for.
	 * @returns {Promise<void>}
	 */
	async _buildPath(uri) {
		const dir = await this.resolve(uri, '..')
		const path = this.location(dir)
		await this.FS.mkdir(path, { recursive: true })
	}

	/**
	 * Loads a document using a specific extension handler.
	 * @param {string} ext The extension of the document.
	 * @param {string} uri The URI to load the document from.
	 * @param {any} defaultValue The default value to return if the document does not exist.
	 * @param {any} [context=this.context]
	 * @returns {Promise<any>} The loaded document or the default value.
	 */
	async loadDocumentAs(ext, uri, defaultValue = undefined, context = this.context) {
		const mount = this._findMount(uri)
		if (mount) return mount.db.loadDocumentAs(ext, mount.subUri, defaultValue, context)
		this.console.debug('Loading document as', { uri, ext, defaultValue })
		await this.ensureAccess(uri, 'r')
		const file = this.resolveSync(this.resolveAlias(uri))
		const normalizedExt = (ext || this.extname(uri) || '').toLowerCase()
		if (!DBFSDoc.BINARY_EXTNAMES.includes(normalizedExt)) {
			const cached = this.data.get(file)
			if (cached !== undefined && cached !== false) {
				return cached
			}
		}
		const path = this.location(uri)
		if (!(await this.FS.exists(path))) {
			let baseUri = uri
			let isDataExt = false
			if (ext) {
				if (this.Directory.DATA_EXTNAMES.includes(ext)) {
					isDataExt = true
					baseUri = uri.substring(0, uri.length - ext.length)
				}
			}
			if (!ext || isDataExt) {
				for (const fallbackExt of this.Directory.DATA_EXTNAMES) {
					if (fallbackExt === ext) continue
					const stats = await this.statDocument(baseUri + fallbackExt, context)
					if (stats.exists && stats.isFile) {
						const data = await this.loadDocument(baseUri + fallbackExt, null, context)
						if (null !== data) {
							return data
						}
					}
				}
			}
			return this.data.has(file) ? this.data.get(file) : defaultValue
		}

		const resolvedExt = ext || this.extname(path)
		const effectiveExt = resolvedExt ? resolvedExt.toLowerCase() : normalizedExt
		if (DBFSDoc.BINARY_EXTNAMES.includes(effectiveExt)) {
			try {
				return this.FS.readFileSync(path)
			} catch (error) {
				return defaultValue
			}
		}

		const loader = this.registry.resolveLoader(resolvedExt)
		try {
			const raw = this.FS.loadTXT(path, '', true)
			const parsed = loader(/** @type {string} */ (raw), /** @type {string} */ (resolvedExt))
			this.data.set(file, parsed)
			return parsed
		} catch (error) {
			return defaultValue
		}
	}

	/**
	 * Loads a binary file as a Buffer from the given URI.
	 * @param {string} uri The URI to load the binary file from.
	 * @param {any} [defaultValue=undefined] The default value to return if the file does not exist.
	 * @param {any} [context=this.context]
	 * @returns {Promise<Buffer|any>} The loaded Buffer or defaultValue.
	 */
	async loadBinary(uri, defaultValue = undefined, context = this.context) {
		const mount = this._findMount(uri)
		if (mount) {
			const anyDb = /** @type {any} */ (mount.db)
			if (typeof anyDb.loadBinary === 'function') {
				return anyDb.loadBinary(mount.subUri, defaultValue, context)
			}
			return anyDb.loadDocument(mount.subUri, defaultValue, context)
		}
		this.console.debug('Loading binary', { uri, defaultValue })
		await this.ensureAccess(uri, 'r')
		const file = this.resolveSync(this.resolveAlias(uri))
		const path = this.location(uri)
		if (!(await this.FS.exists(path))) {
			return this.data.has(file) ? this.data.get(file) : defaultValue
		}
		try {
			return await this.FS.readFile(path)
		} catch (error) {
			return defaultValue
		}
	}

	/**
	 * Saves a document to the given URI, forcing a specific extension / format wrapper.
	 * @throws {Error} If the document cannot be saved.
	 * @param {string} ext The extension/format of the document (e.g. '.txt').
	 * @param {string} uri The URI to save the document to.
	 * @param {any} document The document to save.
	 * @param {any} [context=this.context]
	 * @returns {Promise<boolean>} True if saved successfully, false otherwise.
	 */
	async saveDocumentAs(ext, uri, document, context = this.context) {
		const mount = this._findMount(uri)
		if (mount) {
			const anyDb = /** @type {any} */ (mount.db)
			if (typeof anyDb.saveDocumentAs === 'function') {
				return anyDb.saveDocumentAs(ext, mount.subUri, document, context)
			}
			return anyDb.saveDocument(mount.subUri, document, context)
		}
		this.console.debug('Saving document as', { uri, ext, document })
		await this.ensureAccess(uri, 'w')
		await this._buildPath(uri)
		const file = await this.resolve(uri)
		const cleanFile = file.startsWith('/') ? file.slice(1) : file
		const path = this.FS.resolve(this.cwd, this.root, cleanFile)
		const saver = this.registry.resolveSaver(ext)
		try {
			const raw = saver(document, ext) // Validation errors can be thrown here
			await this.FS.saveAsync(path, raw, '.txt')
			const stat = await this.statDocument(uri)
			this.meta.set(uri, stat)
			this._invalidateDataCache(uri)
			this.data.set(uri, false)
			this.emit('change', { uri, type: 'save', data: document })
			return true
		} catch (/** @type {any} **/ e) {
			// Log validation errors
			this.console.error('Document validation failed', { uri, ext, error: e.message })
			// Re-throw with more context
			throw new Error(`Invalid document format for ${uri}: ${e.message}`)
		}
	}

	/**
	 * Saves raw file content directly to disk without registry savers/formatters.
	 * @param {string} uri The URI to save the file to.
	 * @param {string|Buffer} content The raw content to save.
	 * @param {any} [context=this.context]
	 * @returns {Promise<boolean>} True if saved successfully, false otherwise.
	 */
	async saveFile(uri, content, context = this.context) {
		const mount = this._findMount(uri)
		if (mount) {
			const anyDb = /** @type {any} */ (mount.db)
			if (typeof anyDb.saveFile === 'function') {
				return anyDb.saveFile(mount.subUri, content, context)
			}
			if (typeof anyDb.saveDocumentAs === 'function') {
				return anyDb.saveDocumentAs('.txt', mount.subUri, content, context)
			}
			return anyDb.saveDocument(mount.subUri, content, context)
		}
		this.console.debug('Saving raw file', { uri })
		await this.ensureAccess(uri, 'w')
		await this._buildPath(uri)
		const path = this.location(uri)
		try {
			if (Buffer.isBuffer(content) || content instanceof Uint8Array) {
				await this.FS.writeFile(path, content)
			} else {
				await this.FS.saveAsync(path, content, '.txt')
			}
		} catch (e) {
			this.console.error('Failed to save file', { uri, path, error: e })
			return false
		}
		await this._afterSave(uri, content)
		return true
	}

	/**
	 * Updates metadata, invalidates caches, and emits change event after a successful write.
	 * @param {string} uri
	 * @param {any} data
	 */
	async _afterSave(uri, data) {
		try {
			const stat = await this.statDocument(uri)
			this.meta.set(uri, stat)
			this._invalidateDataCache(uri)
			this.data.set(uri, false)
			this.emit('change', { uri, type: 'save', data })
		} catch (e) {
			this.console.warn('Post-save cache update failed', { uri, error: e })
		}
	}

	/**
	 * Determines the target file extension when no extension is specified in URI.
	 * Can be overridden or customized to change format priority.
	 * Default priority:
	 * - .nan0 if structured object with multiple fields
	 * - .md with NaN0 frontmatter if content length exceeds other metadata
	 * - .txt for raw strings
	 *
	 * @param {string} uri Document URI
	 * @param {any} document Document content
	 * @returns {string} Determined extension, e.g. '.nan0' or '.md'
	 */
	determineExtension(uri, document) {
		const ext = this.extname(uri)
		if (ext) return ext

		if (typeof document === 'string') {
			return '.txt'
		}

		if (document && typeof document === 'object') {
			const isObj = !Array.isArray(document)
			const hasContent = isObj && 'content' in document && typeof document.content === 'string'
			if (hasContent) {
				const otherKeys = Object.keys(document).filter((k) => k !== '_' && k !== 'content')
				const otherFieldsLength = otherKeys.reduce(
					(acc, k) => acc + JSON.stringify(document[k] || '').length,
					0
				)
				if (document.content.length > otherFieldsLength) {
					return '.md'
				}
				return '.nan0'
			}
			return '.nan0'
		}

		return ''
	}

	/**
	 * Saves a document to the given URI.
	 * @throws {Error} If the document cannot be saved.
	 * @param {string} uri The URI to save the document to.
	 * @param {any} document The document to save.
	 * @param {any} [context=this.context]
	 * @returns {Promise<boolean>} True if saved successfully, false otherwise.
	 */
	async saveDocument(uri, document, context = this.context) {
		if (Buffer.isBuffer(document) || document instanceof Uint8Array) {
			return this.saveFile(uri, document, context)
		}
		const mount = this._findMount(uri)
		if (mount) return mount.db.saveDocument(mount.subUri, document, context)
		this.console.debug('Saving document', { uri, document })

		let targetUri = uri
		let ext = this.extname(targetUri)

		if (!ext) {
			ext = this.determineExtension(uri, document)
			if (ext) {
				targetUri = `${uri}${ext}`
			}
		}

		await this.ensureAccess(targetUri, 'w')
		await this._buildPath(targetUri)
		const path = this.location(targetUri)
		const saver = this.registry.resolveSaver(ext)
		try {
			const raw = saver(document, ext)
			await this.FS.saveAsync(path, raw, '.txt')
			const stat = await this.statDocument(targetUri)
			this.meta.set(targetUri, stat)
			if (targetUri !== uri) {
				this.meta.set(uri, stat)
			}
			this._invalidateDataCache(targetUri)
			this.data.set(targetUri, false)
			if (targetUri !== uri) {
				this._invalidateDataCache(uri)
				this.data.set(uri, false)
			}
			this.emit('change', { uri: targetUri, type: 'save', data: document })
			return true
		} catch (e) {
			return false
		}
	}

	/**
	 * Appends a chunk of data to a document at the given URI.
	 * @throws {Error} If the document cannot be written.
	 * @param {string} uri The URI to write the document to.
	 * @param {string} chunk The chunk to write.
	 * @param {any} [context=this.context]
	 * @returns {Promise<boolean>} True if written successfully, false otherwise.
	 */
	async writeDocument(uri, chunk, context = this.context) {
		const mount = this._findMount(uri)
		if (mount) return mount.db.writeDocument(mount.subUri, chunk, context)
		this.console.debug('Writing document', { uri, chunk })
		await this.ensureAccess(uri, 'w')
		await this._buildPath(uri)
		const path = this.location(uri)
		await this.FS.appendFile(path, chunk, {
			encoding: /** @type {BufferEncoding} */ (this.encoding),
		})
		return true
	}

	/**
	 * Creates a read stream for a document at the given URI.
	 * @throws {Error} If the document cannot be read.
	 * @param {string} uri The URI to read from.
	 * @param {any} [context=this.context]
	 * @returns {Promise<any>} An asynchronous iterator or stream.
	 */
	async stream(uri, context = this.context) {
		const mount = this._findMount(uri)
		if (mount && typeof mount.db.stream === 'function') {
			return mount.db.stream(mount.subUri, context)
		}
		this.console.debug('Streaming document', { uri })
		await this.ensureAccess(uri, 'r')
		const abs = this.location(uri)
		if (this.driver && typeof this.driver.stream === 'function') {
			return this.driver.stream(abs)
		}
		return super.stream(uri)
	}

	/**
	 * Deletes a document at the given URI.
	 * @throws {Error} If the document cannot be dropped.
	 * @param {string} uri The URI(s) of the document(s) to drop.
	 * @param {object} [options={}]
	 * @param {boolean} [options.recursive=false]
	 * @param {any} [context=this.context]
	 * @returns {Promise<boolean>} True if dropped successfully, false otherwise.
	 */
	async dropDocument(uri, options = {}, context = this.context) {
		const mount = this._findMount(uri)
		if (mount) return mount.db.dropDocument(mount.subUri, context)
		const { recursive = false } = options
		this.console.debug('Deleting document', { uri, options })
		await this.ensureAccess(uri, 'd')
		const file = this.resolveSync(uri)
		let stat = await this.statDocument(uri)
		if (!stat.exists) return false
		const path = this.location(uri)
		if (stat.isDirectory) {
			if (!recursive) {
				const nested = Array.from(this.meta.keys()).filter((u) => u.startsWith(file + '/')).length
				if (nested > 0) {
					throw new Error('Directory has children, delete them first')
				}
			}
			await this.FS.rmdir(path, { recursive })
			this.meta.delete(file)
			this.data.delete(file)
			this.emit('change', { uri, type: 'drop' })
			return true
		}
		await this.FS.unlink(path)
		stat = await this.statDocument(uri)
		if (!stat.exists) {
			this._invalidateDataCache(uri)
			this.data.delete(file)
			this.meta.delete(file)
			this.emit('change', { uri, type: 'drop' })
		}
		return !stat.exists
	}

	/**
	 * Deletes a document or documents at the given URI(s).
	 * @throws {Error} If the document cannot be dropped.
	 * @param {string | string[]} uri The URI(s) of the document(s) to drop.
	 * @returns {Promise<boolean | boolean[]>} True if dropped successfully, false otherwise.
	 */
	async drop(uri) {
		if (Array.isArray(uri)) {
			const result = []
			for (const u of uri) {
				result.push(await this.dropDocument(u))
			}
			return result
		}
		return await this.dropDocument(uri)
	}
}
