/**
 * Convenience helper delegating to AudioReaderPort.removeTempFile.
 * @param {string} filePath
 * @param {import('@nan0web/db').DB} [db]
 * @returns {Promise<void>}
 */
export function removeTempFile(filePath: string, db?: import("@nan0web/db").DB): Promise<void>;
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
    static removeTempFile(filePath: string, db?: import("@nan0web/db").DB): Promise<void>;
}
