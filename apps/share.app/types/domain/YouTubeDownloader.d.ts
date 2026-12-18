/**
 * YouTubeDownloader domain model (Model-as-App).
 * Platform-agnostic domain application controller for media download capability.
 */
export class YouTubeDownloader extends ModelAsApp {
    static alias: string;
    static url: {
        help: string;
        type: string;
        required: boolean;
    };
    static outputDir: {
        help: string;
        type: string;
        default: string;
    };
    /**
     * Parses a single line of yt-dlp stderr output for progress data.
     * Pure domain helper.
     * @param {string} line
     * @returns {{ percent: number, speed: string, eta: string } | null}
     */
    static _parseProgress(line: string): {
        percent: number;
        speed: string;
        eta: string;
    } | null;
    /**
     * Resolves port and downloads audio.
     * @param {string} url - Video URL.
     * @param {string} [outputDir='/tmp'] - Target directory.
     * @param {function} [onProgress] - Progress callback.
     * @param {Object} [options] - Options context containing injected port.
     * @returns {Promise<{ filePath: string, title: string }>}
     */
    static downloadAudio(url: string, outputDir?: string, onProgress?: Function, options?: any): Promise<{
        filePath: string;
        title: string;
    }>;
    /**
     * Resolves port and downloads video.
     * @param {string} url - Video URL.
     * @param {string} [outputDir='/tmp'] - Target directory.
     * @param {function} [onProgress] - Progress callback.
     * @param {Object} [options] - Options context containing injected port and optional filename.
     * @returns {Promise<{ filePath: string, title: string }>}
     */
    static downloadVideo(url: string, outputDir?: string, onProgress?: Function, options?: any): Promise<{
        filePath: string;
        title: string;
    }>;
    /**
     * Resolves port and downloads subtitles if available.
     * @param {string} url - Video URL.
     * @param {string} [outputDir='/tmp'] - Target directory.
     * @param {Object} [options] - Options context containing injected port, cookies, language.
     * @returns {Promise<{ content: string, format: string, language: string, filePath?: string } | null>}
     */
    static downloadSubtitles(url: string, outputDir?: string, options?: any): Promise<{
        content: string;
        format: string;
        language: string;
        filePath?: string;
    } | null>;
    /**
     * @param {Object} [options]
     * @returns {Promise<any>}
     */
    static _resolvePort(options?: any): Promise<any>;
    constructor(data?: {}, options?: {});
    /** @type {string} */ url: string;
    /** @type {string} */ outputDir: string;
}
import { ModelAsApp } from '@nan0web/ui';
