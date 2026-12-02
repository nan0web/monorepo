/**
 * VaultContext — detects `.nan0vault.nan0` or `NAN0_VAULT_ROOT` and enforces
 * zero-leak isolation inside the encrypted container (`.nan0kb`).
 */
export class VaultContext extends Model {
    static UI: {
        errorHostLeak: string;
    };
    static active: {
        help: string;
        type: string;
        default: boolean;
    };
    static root: {
        help: string;
        type: string;
        default: string;
    };
    static source: {
        help: string;
        type: string;
        default: string;
    };
    static markerFile: {
        help: string;
        type: string;
        default: string;
    };
    static kbDir: {
        help: string;
        type: string;
        default: string;
    };
    /**
     * Checks whether a URL points to a loopback address (localhost / 127.0.0.1 / ::1).
     * @param {string} urlStr
     * @returns {boolean}
     */
    static isLoopbackUrl(urlStr: string): boolean;
    /**
     * Detects Vault Mode from NAN0_VAULT_ROOT or `.nan0vault.nan0` marker upward from startDir.
     * @param {import('@nan0web/db').DB | any} db
     * @param {string} [startDir='.']
     * @returns {Promise<VaultContext>}
     */
    static detect(db: import("@nan0web/db").DB | any, startDir?: string): Promise<VaultContext>;
    /**
     * Walks upward from startDir using db.statDocument / db.createRootUp to find marker.
     * @param {any} db
     * @param {string} startDir
     * @param {string} marker
     * @returns {Promise<string | null>}
     */
    static _findMarkerUp(db: any, startDir: string, marker: string): Promise<string | null>;
    /**
     * @param {Partial<VaultContext> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
     */
    constructor(data?: Partial<VaultContext> | Record<string, any>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {boolean} Whether Vault Mode is active */ active: boolean;
    /** @type {string} Resolved vault root directory */ root: string;
    /** @type {string} Detection source (marker, env, or none) */ source: string;
    /** @type {string} Vault marker filename */ markerFile: string;
    /** @type {string} Local knowledge base directory */ kbDir: string;
    /**
     * @returns {boolean}
     */
    isActive(): boolean;
    /**
     * @returns {string}
     */
    getKbDir(): string;
    /**
     * @returns {string}
     */
    getStoreDir(): string;
    /**
     * @returns {string}
     */
    getCacheDir(): string;
    /**
     * Throws ModelError if targetPath attempts to access ~/.nan0web or ~/.cache/nan0ai in Vault Mode.
     * @param {string} targetPath
     * @returns {boolean}
     */
    assertSafePath(targetPath: string): boolean;
}
import { Model } from '@nan0web/types';
