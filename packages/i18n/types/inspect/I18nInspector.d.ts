/**
 * I18nInspector — Validates i18n compliance across the project.
 * Scans for translation keys and verifies they exist in the vocabulary.
 */
export class I18nInspector extends AuditorModel {
    static UI: {
        title: string;
        scanning: string;
        missing_keys: string;
        untranslated_key: string;
        missing_base_vocab: string;
        missing_langs: string;
        parity_missing_key: string;
        ok: string;
    };
    /**
     * @param {any} data
     * @param {any} options
     */
    constructor(data?: any, options?: any);
    /**
     * Normalizes a loaded DB document into a flat key-value vocabulary map.
     * @param {any} doc
     * @returns {Record<string, any>}
     */
    _toVocabMap(doc: any): Record<string, any>;
    /**
     * Checks presence of data/_/t, data/_/langs, and key parity across locales.
     * @param {(rel: string) => string} resolve
     * @param {any} db
     * @param {import('@nan0web/types').TFunction} t
     * @param {any} baseDoc
     * @param {Record<string, any>} baseVocab
     */
    _checkParity(resolve: (rel: string) => string, db: any, t: import("@nan0web/types").TFunction, baseDoc: any, baseVocab: Record<string, any>): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, void, unknown>;
}
import { AuditorModel } from '@nan0web/inspect';
