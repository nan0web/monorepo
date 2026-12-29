/** @type {number} Default models cache TTL (12 hours in milliseconds). */
export const DEFAULT_MODELS_CACHE_TTL_MS = 12 * 60 * 60 * 1000

/**
 * Resolves database document key for models cache.
 * @param {any} db
 * @returns {string}
 */
export function resolveModelsCacheKey(db) {
	if (db?.mounts?.has?.('~')) return '~/models-cache'
	if (db?.mounts?.has?.('@local')) return '@local/models-cache'
	return '.llimo/models-cache'
}

/**
 * Recursively converts Model/ModelInfo instances into plain objects without `_` options or functions.
 * @param {any} value
 * @returns {any}
 */
function toPlainData(value) {
	if (value === null || value === undefined || typeof value !== 'object') {
		return typeof value === 'function' ? undefined : value
	}
	if (Array.isArray(value)) {
		return value.map((item) => toPlainData(item))
	}
	const out = /** @type {Record<string, any>} */ ({})
	for (const [k, v] of Object.entries(value)) {
		if (k === '_' || typeof v === 'function') continue
		out[k] = toPlainData(v)
	}
	return out
}

/**
 * Returns internal models Map from AI instance.
 * @param {any} ai
 * @returns {Map<string, any> | null}
 */
function getModelsMap(ai) {
	const map = typeof ai?.getModelsMap === 'function' ? ai.getModelsMap() : ai?.models
	return map instanceof Map ? map : null
}

/**
 * Converts a ModelInfo entry into a plain serializable object.
 * @param {any} info
 * @returns {Record<string, any>}
 */
function toPlainModelInfo(info) {
	const item = Array.isArray(info) ? info[0] : info
	if (!item || typeof item !== 'object') return {}
	return toPlainData(item)
}

/**
 * Serializes a models Map into plain objects compatible with `.nan0` / DBFS persistence.
 * @param {Map<string, any> | null} map
 * @returns {Array<Record<string, any>>}
 */
export function serializeModelsMap(map) {
	if (!(map instanceof Map) || map.size === 0) return []
	const entries = []
	for (const [id, info] of map.entries()) {
		entries.push({ ...toPlainModelInfo(info), cacheKey: id })
	}
	return entries
}

/**
 * Restores a Map from serialized model entries.
 * @param {Array<any>} cachedModels
 * @returns {Map<string, Record<string, any>>}
 */
function deserializeModelsMap(cachedModels) {
	const map = new Map()
	for (const entry of cachedModels) {
		if (Array.isArray(entry) && entry.length >= 2) {
			map.set(entry[0], entry[1])
		} else if (entry && typeof entry === 'object') {
			const key = entry.cacheKey || (entry.provider ? `${entry.id}@${entry.provider}` : entry.id)
			if (key) {
				const { cacheKey: _, ...rest } = entry
				map.set(key, rest)
			}
		}
	}
	return map
}

/**
 * Checks whether persisted models cache exists and is within TTL.
 * @param {any} db
 * @param {{ ttlMs?: number, now?: number }} [options]
 * @returns {Promise<boolean>}
 */
export async function isModelsCacheFresh(db, options = {}) {
	if (!db || typeof db.loadDocument !== 'function') return false
	const { ttlMs = DEFAULT_MODELS_CACHE_TTL_MS, now = Date.now() } = options
	const cached = await db.loadDocument(resolveModelsCacheKey(db)).catch(() => null)
	const updatedAt = Number(cached?.updatedAt || 0)
	return updatedAt > 0 && now - updatedAt < ttlMs
}

/**
 * Restores models from db cache if fresh, otherwise refreshes from remote and persists cache.
 * @param {any} ai
 * @param {any} db
 * @param {{ forceRefresh?: boolean, ttlMs?: number, now?: number }} [options]
 * @returns {Promise<{ source: 'none' | 'memory' | 'cache' | 'remote', refreshed: boolean, count: number }>}
 */
export async function ensureModelsLoaded(ai, db, options = {}) {
	if (!ai) return { source: 'none', refreshed: false, count: 0 }
	const { forceRefresh = false, ttlMs = DEFAULT_MODELS_CACHE_TTL_MS, now = Date.now() } = options
	const current = getModelsMap(ai)

	if (!forceRefresh && ai._modelsRefreshed && (!current || current.size > 0)) {
		return { source: 'memory', refreshed: false, count: current?.size || 0 }
	}

	const cacheKey = resolveModelsCacheKey(db)
	if (!forceRefresh && db && typeof db.loadDocument === 'function') {
		const cached = await db.loadDocument(cacheKey).catch(() => null)
		const updatedAt = Number(cached?.updatedAt || 0)
		const cachedModels = Array.isArray(cached?.models) ? cached.models : []
		const canRestore = typeof ai.setModels !== 'function' || cachedModels.length > 0
		if (updatedAt > 0 && now - updatedAt < ttlMs && canRestore) {
			if (typeof ai.setModels === 'function' && cachedModels.length > 0) {
				ai.setModels(Array.from(deserializeModelsMap(cachedModels).entries()))
			}
			ai._modelsRefreshed = true
			const restored = getModelsMap(ai)
			return { source: 'cache', refreshed: false, count: restored?.size ?? cachedModels.length }
		}
	}

	if (typeof ai.refreshModels === 'function') {
		await ai.refreshModels()
		ai._modelsRefreshed = true
		const refreshedMap = getModelsMap(ai)
		if (db && typeof db.saveDocument === 'function') {
			await db.saveDocument(cacheKey, {
				updatedAt: now,
				models: serializeModelsMap(refreshedMap),
			}).catch(() => {})
		}
		return { source: 'remote', refreshed: true, count: refreshedMap?.size || 0 }
	}

	return { source: 'memory', refreshed: false, count: current?.size || 0 }
}
