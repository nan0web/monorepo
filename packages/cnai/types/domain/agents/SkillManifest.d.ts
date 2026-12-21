/**
 * @typedef {Object} ManifestEntry
 * @property {string} name
 * @property {string} locale
 * @property {string} hash
 * @property {string} updatedAt
 */
/**
 * SkillManifest — manages .nan0web/cnai/manifest.jsonl for tracking synced skills.
 */
export class SkillManifest extends Model {
    /**
     * Computes a deterministic short hex hash for skill content.
     * @param {string} content
     * @returns {string}
     */
    static hashContent(content: string): string;
    /**
     * @param {Partial<SkillManifest>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions & { db?: any }>} [options]
     */
    constructor(data?: Partial<SkillManifest>, options?: Partial<import("@nan0web/types").ModelOptions & {
        db?: any;
    }>);
    /** @type {any} Injected database provider */ $db: any;
    /**
     * Loads manifest entries from JSONL file via $db.
     * @param {string} manifestUri
     * @returns {Promise<Map<string, ManifestEntry>>}
     */
    load(manifestUri: string): Promise<Map<string, ManifestEntry>>;
    /**
     * Saves manifest entries to JSONL file via $db.
     * @param {string} manifestUri
     * @param {ManifestEntry[]} entries
     * @returns {Promise<void>}
     */
    save(manifestUri: string, entries: ManifestEntry[]): Promise<void>;
    /**
     * Returns skill filenames present in previous manifest but missing from current list.
     * @param {Map<string, ManifestEntry>} previous
     * @param {Set<string>} currentNames
     * @returns {string[]}
     */
    computeLegacy(previous: Map<string, ManifestEntry>, currentNames: Set<string>): string[];
}
export type ManifestEntry = {
    name: string;
    locale: string;
    hash: string;
    updatedAt: string;
};
import { Model } from '@nan0web/types';
