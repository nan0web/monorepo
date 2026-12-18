import fs from 'node:fs/promises'

/**
 * Node.js Port for temporary audio/media file cleanup via injected DB or filesystem fallback.
 */
export class AudioReaderPort {
	/**
	 * Removes a temporary file through the injected DB mount or falls back to local fs unlink.
	 * @param {string} filePath - Path or DB key to remove.
	 * @param {import('@nan0web/db').DB} [db] - Injected DB instance.
	 * @returns {Promise<void>}
	 */
	static async removeTempFile(filePath, db) {
		if (!filePath) return
		if (db) {
			if (typeof db.dropDocument === 'function') {
				await db.dropDocument(filePath).catch(() => {})
				return
			}
			if (typeof db.rm === 'function') {
				await db.rm(filePath).catch(() => {})
				return
			}
		}
		await fs.unlink(filePath).catch(() => {})
	}
}

/**
 * Convenience helper delegating to AudioReaderPort.removeTempFile.
 * @param {string} filePath
 * @param {import('@nan0web/db').DB} [db]
 * @returns {Promise<void>}
 */
export async function removeTempFile(filePath, db) {
	return AudioReaderPort.removeTempFile(filePath, db)
}
