/**
 * Resolves database document key for models cache.
 * @param {any} db
 * @returns {string}
 */
export function resolveModelsCacheKey(db: any): string;
/**
 * Serializes a models Map into plain objects compatible with `.nan0` / DBFS persistence.
 * @param {Map<string, any> | null} map
 * @returns {Array<Record<string, any>>}
 */
export function serializeModelsMap(map: Map<string, any> | null): Array<Record<string, any>>;
/**
 * Checks whether persisted models cache exists and is within TTL.
 * @param {any} db
 * @param {{ ttlMs?: number, now?: number }} [options]
 * @returns {Promise<boolean>}
 */
export function isModelsCacheFresh(db: any, options?: {
    ttlMs?: number;
    now?: number;
}): Promise<boolean>;
/**
 * Restores models from db cache if fresh, otherwise refreshes from remote and persists cache.
 * @param {any} ai
 * @param {any} db
 * @param {{ forceRefresh?: boolean, ttlMs?: number, now?: number }} [options]
 * @returns {Promise<{ source: 'none' | 'memory' | 'cache' | 'remote', refreshed: boolean, count: number }>}
 */
export function ensureModelsLoaded(ai: any, db: any, options?: {
    forceRefresh?: boolean;
    ttlMs?: number;
    now?: number;
}): Promise<{
    source: "none" | "memory" | "cache" | "remote";
    refreshed: boolean;
    count: number;
}>;
/** @type {number} Default models cache TTL (12 hours in milliseconds). */
export const DEFAULT_MODELS_CACHE_TTL_MS: number;
