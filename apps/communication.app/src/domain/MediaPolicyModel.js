import { ModelError } from '@nan0web/types'
import { ModelAsApp } from '@nan0web/ui'

/** @type {readonly number[]} */
const ALLOWED_WEBP_QUALITIES = [60, 75, 90, 100]

/** @type {readonly string[]} */
const ALLOWED_MEDIA_FORMATS = ['webp', 'opus']

/** @type {readonly string[]} */
const ALLOWED_AUDIO_FORMATS = ['opus']

/** @type {readonly string[]} */
const ALLOWED_VOLUME_DRIVERS = ['r2', 's3', 'ssd']

/** @type {readonly string[]} */
const ALLOWED_VOLUME_STATUSES = ['ONLINE', 'OFFLINE']

const SHA256_RE = /^(?:sha256:)?([a-f0-9]{64})$/i

/**
 * Normalizes a CAS sha256 pointer into `sha256:<64-hex>` format.
 * @param {string} hash
 * @returns {string}
 */
function normalizeSha256Pointer(hash) {
	const match = SHA256_RE.exec(String(hash || '').trim())
	if (!match) {
		throw new ModelError({ cas: MediaPolicyModel.UI.errorInvalidCasPointer })
	}
	return `sha256:${match[1].toLowerCase()}`
}

/**
 * @typedef {object} ThemeConfig
 * @property {string} background
 * @property {string} font
 * @property {string[]} palette
 */

/**
 * @typedef {object} CasConfig
 * @property {string} algorithm
 * @property {string[]} pointers
 */

/**
 * @typedef {object} MediaConfig
 * @property {string} format
 * @property {number} quality
 * @property {string} audioFormat
 * @property {CasConfig} cas
 */

/**
 * @typedef {object} VolumeConfig
 * @property {string} id
 * @property {string} driver
 * @property {string} mountPath
 * @property {string} status
 */

/**
 * @typedef {object} VolumeInput
 * @property {string} id
 * @property {string} driver
 * @property {string} mountPath
 * @property {string} [status]
 */

/**
 * @typedef {object} MediaPolicyConfig
 * @property {ThemeConfig} theme
 * @property {MediaConfig} media
 * @property {VolumeConfig[]} volumes
 */

/**
 * @typedef {object} MediaPolicyConfigInput
 * @property {Partial<ThemeConfig> | null} [theme]
 * @property {(Partial<Omit<MediaConfig, 'cas'>> & { cas?: Partial<CasConfig> }) | null} [media]
 * @property {VolumeInput[] | null} [volumes]
 */

/**
 * Chat configuration model for `_.nan0`: theme styles, media compression/CAS, and external volumes.
 */
export class MediaPolicyModel extends ModelAsApp {
	static CONFIG_FILE = '_.nan0'

	static UI = {
		errorInvalidTheme: 'Invalid theme configuration: background, font, and palette[] are required',
		errorInvalidMediaFormat: 'Unsupported media format: expected webp or opus',
		errorInvalidAudioFormat: 'Unsupported audio format: expected opus',
		errorInvalidQuality: 'Invalid WebP quality level: must be 60, 75, 90, or 100',
		errorInvalidCasAlgorithm: 'Unsupported CAS algorithm: expected sha256',
		errorInvalidCasPointer: 'Invalid CAS sha256 pointer: expected 64 hex characters',
		errorInvalidVolume: 'Invalid volume: id and mountPath are required',
		errorInvalidVolumeDriver: 'Unsupported volume driver: expected r2, s3, or ssd',
		errorInvalidVolumeStatus: 'Invalid volume status: expected ONLINE or OFFLINE',
		errorVolumeNotFound: 'Volume not found',
	}

	static repo = {
		help: 'Repository base URI',
		default: '.',
	}

	/**
	 * @param {Partial<MediaPolicyModel>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Repository base URI */ this.repo
	}

	/**
	 * Returns default `_.nan0` chat configuration.
	 * @returns {MediaPolicyConfig}
	 */
	static getDefaults() {
		return {
			theme: {
				background: '#0f172a',
				font: 'system-ui, sans-serif',
				palette: ['#38bdf8', '#a78bfa', '#f8fafc'],
			},
			media: {
				format: 'webp',
				quality: 75,
				audioFormat: 'opus',
				cas: {
					algorithm: 'sha256',
					pointers: [],
				},
			},
			volumes: [],
		}
	}

	/**
	 * Validates and normalizes `theme` configuration.
	 * @param {Partial<ThemeConfig> | null | undefined} theme
	 * @returns {ThemeConfig}
	 */
	validateTheme(theme) {
		const defaults = MediaPolicyModel.getDefaults().theme
		if (theme === undefined || theme === null) return defaults
		if (typeof theme !== 'object' || Array.isArray(theme)) {
			throw new ModelError({ theme: MediaPolicyModel.UI.errorInvalidTheme })
		}
		const background = String(theme.background ?? defaults.background).trim()
		const font = String(theme.font ?? defaults.font).trim()
		const paletteRaw = theme.palette ?? defaults.palette
		if (!background || !font || !Array.isArray(paletteRaw) || paletteRaw.length === 0) {
			throw new ModelError({ theme: MediaPolicyModel.UI.errorInvalidTheme })
		}
		const palette = paletteRaw.map((c) => String(c).trim()).filter(Boolean)
		if (palette.length === 0) {
			throw new ModelError({ theme: MediaPolicyModel.UI.errorInvalidTheme })
		}
		return { background, font, palette }
	}

	/**
	 * Validates and normalizes `media` policy (WebP quality 60/75/90/100, Opus, CAS sha256).
	 * @param {(Partial<Omit<MediaConfig, 'cas'>> & { cas?: Partial<CasConfig> }) | null | undefined} media
	 * @returns {MediaConfig}
	 */
	validateMedia(media) {
		const defaults = MediaPolicyModel.getDefaults().media
		if (media === undefined || media === null) return defaults
		if (typeof media !== 'object' || Array.isArray(media)) {
			throw new ModelError({ media: MediaPolicyModel.UI.errorInvalidMediaFormat })
		}

		const format = String(media.format ?? defaults.format).trim().toLowerCase()
		if (!ALLOWED_MEDIA_FORMATS.includes(format)) {
			throw new ModelError({ format: `${MediaPolicyModel.UI.errorInvalidMediaFormat} (got: ${format})` })
		}

		const quality = Number(media.quality ?? defaults.quality)
		if (!Number.isInteger(quality) || !ALLOWED_WEBP_QUALITIES.includes(quality)) {
			throw new ModelError({ quality: `${MediaPolicyModel.UI.errorInvalidQuality} (got: ${media.quality})` })
		}

		const audioFormat = String(media.audioFormat ?? defaults.audioFormat).trim().toLowerCase()
		if (!ALLOWED_AUDIO_FORMATS.includes(audioFormat)) {
			throw new ModelError({ audioFormat: `${MediaPolicyModel.UI.errorInvalidAudioFormat} (got: ${audioFormat})` })
		}

		const casInput = media.cas ?? defaults.cas
		const algorithm = String(casInput?.algorithm ?? 'sha256').trim().toLowerCase()
		if (algorithm !== 'sha256') {
			throw new ModelError({ cas: `${MediaPolicyModel.UI.errorInvalidCasAlgorithm} (got: ${algorithm})` })
		}
		const pointersRaw = Array.isArray(casInput?.pointers) ? casInput.pointers : []
		const pointers = pointersRaw.map((p) => normalizeSha256Pointer(p))

		return {
			format,
			quality,
			audioFormat,
			cas: { algorithm, pointers },
		}
	}

	/**
	 * Validates and normalizes `volumes` (R2/S3/SSD with ONLINE/OFFLINE status).
	 * @param {VolumeInput[] | null | undefined} volumes
	 * @returns {VolumeConfig[]}
	 */
	validateVolumes(volumes) {
		if (volumes === undefined || volumes === null) return []
		if (!Array.isArray(volumes)) {
			throw new ModelError({ volumes: MediaPolicyModel.UI.errorInvalidVolume })
		}
		return volumes.map((vol) => {
			if (!vol || typeof vol !== 'object') {
				throw new ModelError({ volumes: MediaPolicyModel.UI.errorInvalidVolume })
			}
			const id = String(vol.id || '').trim()
			const mountPath = String(vol.mountPath || '').trim()
			if (!id || !mountPath) {
				throw new ModelError({ volumes: MediaPolicyModel.UI.errorInvalidVolume })
			}
			const driver = String(vol.driver || '').trim().toLowerCase()
			if (!ALLOWED_VOLUME_DRIVERS.includes(driver)) {
				throw new ModelError({ driver: `${MediaPolicyModel.UI.errorInvalidVolumeDriver} (got: ${driver})` })
			}
			const status = String(vol.status ?? 'ONLINE').trim().toUpperCase()
			if (!ALLOWED_VOLUME_STATUSES.includes(status)) {
				throw new ModelError({ status: `${MediaPolicyModel.UI.errorInvalidVolumeStatus} (got: ${status})` })
			}
			return { id, driver, mountPath, status }
		})
	}

	/**
	 * Validates full `_.nan0` chat configuration.
	 * @param {MediaPolicyConfigInput} [config]
	 * @returns {MediaPolicyConfig}
	 */
	validateConfig(config = {}) {
		return {
			theme: this.validateTheme(config?.theme),
			media: this.validateMedia(config?.media),
			volumes: this.validateVolumes(config?.volumes),
		}
	}

	/**
	 * Formats and validates a CAS sha256 pointer.
	 * @param {string} sha256
	 * @returns {string}
	 */
	formatCasPointer(sha256) {
		return normalizeSha256Pointer(sha256)
	}

	/**
	 * Resolves the `_.nan0` config URI inside the repository.
	 * @returns {string}
	 */
	getConfigUri() {
		return this.$db.normalize(this.repo || '.', MediaPolicyModel.CONFIG_FILE)
	}

	/**
	 * Loads and validates `_.nan0` from `$db` (returns defaults if not yet created).
	 * @returns {Promise<MediaPolicyConfig>}
	 */
	async loadConfig() {
		const raw = await this.$db.loadDocument(this.getConfigUri(), null)
		return this.validateConfig(raw || {})
	}

	/**
	 * Validates and persists `_.nan0` into `$db`.
	 * @param {MediaPolicyConfigInput} config
	 * @returns {Promise<MediaPolicyConfig>}
	 */
	async saveConfig(config) {
		const validated = this.validateConfig(config)
		await this.$db.saveDocument(this.getConfigUri(), validated)
		return validated
	}

	/**
	 * Mounts or updates an external volume in `_.nan0`.
	 * @param {VolumeInput} volume
	 * @returns {Promise<MediaPolicyConfig>}
	 */
	async mountVolume(volume) {
		const [validatedVol] = this.validateVolumes([volume])
		const config = await this.loadConfig()
		const idx = config.volumes.findIndex((v) => v.id === validatedVol.id)
		if (idx >= 0) {
			config.volumes[idx] = validatedVol
		} else {
			config.volumes.push(validatedVol)
		}
		return this.saveConfig(config)
	}

	/**
	 * Updates a mounted volume status (`ONLINE` / `OFFLINE`) in `_.nan0`.
	 * @param {string} id
	 * @param {string} status
	 * @returns {Promise<MediaPolicyConfig>}
	 */
	async setVolumeStatus(id, status) {
		const normalizedStatus = String(status || '').trim().toUpperCase()
		if (!ALLOWED_VOLUME_STATUSES.includes(normalizedStatus)) {
			throw new ModelError({ status: `${MediaPolicyModel.UI.errorInvalidVolumeStatus} (got: ${status})` })
		}
		const config = await this.loadConfig()
		const vol = config.volumes.find((v) => v.id === id)
		if (!vol) {
			throw new ModelError({ id: `${MediaPolicyModel.UI.errorVolumeNotFound}: ${id}` })
		}
		vol.status = normalizedStatus
		return this.saveConfig(config)
	}
}
