/**
 * Node.js Port extending YouTubeDownloader domain ModelAsApp.
 */
export class YouTubeDownloaderPort extends YouTubeDownloader {
    /**
     * Detects original video language via yt-dlp metadata.
     * @param {string} normalizedUrl
     * @param {string[]} cookieArgs
     * @param {string[]} impersonateArgs
     * @returns {Promise<string | null>}
     */
    static _detectOriginalLanguage(normalizedUrl: string, cookieArgs: string[], impersonateArgs: string[]): Promise<string | null>;
    /**
     * Spawns yt-dlp to download subtitles for a specific language selector.
     * @param {string} normalizedUrl
     * @param {string} outputDir
     * @param {string} prefix
     * @param {string} lang
     * @param {string[]} cookieArgs
     * @param {string[]} impersonateArgs
     * @returns {Promise<{ subFile: string | undefined, stderr: string }>}
     */
    static _runSubtitlesDownload(normalizedUrl: string, outputDir: string, prefix: string, lang: string, cookieArgs: string[], impersonateArgs: string[]): Promise<{
        subFile: string | undefined;
        stderr: string;
    }>;
    /**
     * Downloads available subtitles (VTT/SRT) without downloading media.
     * @param {string} url
     * @param {string} [outputDir='/tmp']
     * @param {object} [options]
     * @returns {Promise<{ content: string, format: string, language: string, filePath: string } | null>}
     */
    static downloadSubtitles(url: string, outputDir?: string, options?: object): Promise<{
        content: string;
        format: string;
        language: string;
        filePath: string;
    } | null>;
    /**
     * Shared yt-dlp runner for audio or video downloads.
     * @param {string} url
     * @param {string} outputDir
     * @param {function} [onProgress]
     * @param {object} [options]
     * @param {boolean} isVideo
     * @returns {Promise<{ filePath: string, title: string }>}
     */
    static _download(url: string, outputDir?: string, onProgress?: Function, options?: object, isVideo?: boolean): Promise<{
        filePath: string;
        title: string;
    }>;
    /**
     * @param {string} normalizedUrl
     * @param {string[]} cookieArgs
     * @returns {Promise<string>}
     */
    static _fetchTitle(normalizedUrl: string, cookieArgs: string[]): Promise<string>;
    /**
     * @param {string[]} args
     * @param {string} outputDir
     * @param {string} filePrefix
     * @param {string} rawTitle
     * @param {function} [onProgress]
     * @returns {Promise<{ filePath: string, title: string }>}
     */
    static _spawnDownload(args: string[], outputDir: string, filePrefix: string, rawTitle: string, onProgress?: Function): Promise<{
        filePath: string;
        title: string;
    }>;
    /**
     * Resolves cookie flags for yt-dlp.
     * Supports browser names ('chrome', 'safari'), local file paths ('./cookies.txt'), or Netscape string content.
     * @param {object} [options]
     * @returns {string[]}
     */
    static _getCookiesArgs(options?: object): string[];
}
import { YouTubeDownloader } from '../domain/YouTubeDownloader.js';
