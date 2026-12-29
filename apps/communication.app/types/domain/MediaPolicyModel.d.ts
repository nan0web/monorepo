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
    static CONFIG_FILE: string;
    static UI: {
        errorInvalidTheme: string;
        errorInvalidMediaFormat: string;
        errorInvalidAudioFormat: string;
        errorInvalidQuality: string;
        errorInvalidCasAlgorithm: string;
        errorInvalidCasPointer: string;
        errorInvalidVolume: string;
        errorInvalidVolumeDriver: string;
        errorInvalidVolumeStatus: string;
        errorVolumeNotFound: string;
    };
    static repo: {
        help: string;
        default: string;
    };
    /**
     * Returns default `_.nan0` chat configuration.
     * @returns {MediaPolicyConfig}
     */
    static getDefaults(): MediaPolicyConfig;
    /**
     * @param {Partial<MediaPolicyModel>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
     */
    constructor(data?: Partial<MediaPolicyModel>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Repository base URI */ repo: string;
    /**
     * Validates and normalizes `theme` configuration.
     * @param {Partial<ThemeConfig> | null | undefined} theme
     * @returns {ThemeConfig}
     */
    validateTheme(theme: Partial<ThemeConfig> | null | undefined): ThemeConfig;
    /**
     * Validates and normalizes `media` policy (WebP quality 60/75/90/100, Opus, CAS sha256).
     * @param {(Partial<Omit<MediaConfig, 'cas'>> & { cas?: Partial<CasConfig> }) | null | undefined} media
     * @returns {MediaConfig}
     */
    validateMedia(media: (Partial<Omit<MediaConfig, "cas">> & {
        cas?: Partial<CasConfig>;
    }) | null | undefined): MediaConfig;
    /**
     * Validates and normalizes `volumes` (R2/S3/SSD with ONLINE/OFFLINE status).
     * @param {VolumeInput[] | null | undefined} volumes
     * @returns {VolumeConfig[]}
     */
    validateVolumes(volumes: VolumeInput[] | null | undefined): VolumeConfig[];
    /**
     * Validates full `_.nan0` chat configuration.
     * @param {MediaPolicyConfigInput} [config]
     * @returns {MediaPolicyConfig}
     */
    validateConfig(config?: MediaPolicyConfigInput): MediaPolicyConfig;
    /**
     * Formats and validates a CAS sha256 pointer.
     * @param {string} sha256
     * @returns {string}
     */
    formatCasPointer(sha256: string): string;
    /**
     * Resolves the `_.nan0` config URI inside the repository.
     * @returns {string}
     */
    getConfigUri(): string;
    /**
     * Loads and validates `_.nan0` from `$db` (returns defaults if not yet created).
     * @returns {Promise<MediaPolicyConfig>}
     */
    loadConfig(): Promise<MediaPolicyConfig>;
    /**
     * Validates and persists `_.nan0` into `$db`.
     * @param {MediaPolicyConfigInput} config
     * @returns {Promise<MediaPolicyConfig>}
     */
    saveConfig(config: MediaPolicyConfigInput): Promise<MediaPolicyConfig>;
    /**
     * Mounts or updates an external volume in `_.nan0`.
     * @param {VolumeInput} volume
     * @returns {Promise<MediaPolicyConfig>}
     */
    mountVolume(volume: VolumeInput): Promise<MediaPolicyConfig>;
    /**
     * Updates a mounted volume status (`ONLINE` / `OFFLINE`) in `_.nan0`.
     * @param {string} id
     * @param {string} status
     * @returns {Promise<MediaPolicyConfig>}
     */
    setVolumeStatus(id: string, status: string): Promise<MediaPolicyConfig>;
}
export type ThemeConfig = {
    background: string;
    font: string;
    palette: string[];
};
export type CasConfig = {
    algorithm: string;
    pointers: string[];
};
export type MediaConfig = {
    format: string;
    quality: number;
    audioFormat: string;
    cas: CasConfig;
};
export type VolumeConfig = {
    id: string;
    driver: string;
    mountPath: string;
    status: string;
};
export type VolumeInput = {
    id: string;
    driver: string;
    mountPath: string;
    status?: string;
};
export type MediaPolicyConfig = {
    theme: ThemeConfig;
    media: MediaConfig;
    volumes: VolumeConfig[];
};
export type MediaPolicyConfigInput = {
    theme?: Partial<ThemeConfig> | null;
    media?: (Partial<Omit<MediaConfig, "cas">> & {
        cas?: Partial<CasConfig>;
    }) | null;
    volumes?: VolumeInput[] | null;
};
import { ModelAsApp } from '@nan0web/ui';
