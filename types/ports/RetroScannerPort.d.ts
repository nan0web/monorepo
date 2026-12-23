/**
 * Abstract port for scanning repositories, git history, modified files, and npm releases.
 */
export class RetroScannerPort {
    /**
     * @param {string} _rootDir
     * @param {number} [_maxDepth=5]
     * @returns {string[]}
     */
    findGitRepos(_rootDir: string, _maxDepth?: number): string[];
    /**
     * @param {string} _repoDir
     * @param {string} _rootDir
     * @param {string} _sinceIso
     * @param {number} _dayStartHour
     * @returns {Array<object>}
     */
    collectRepoCommits(_repoDir: string, _rootDir: string, _sinceIso: string, _dayStartHour: number): Array<object>;
    /**
     * @param {string} _repoDir
     * @param {string} _rootDir
     * @returns {object|null}
     */
    collectRepoDirty(_repoDir: string, _rootDir: string): object | null;
    /**
     * @param {string} _rootDir
     * @param {number} _sinceMs
     * @param {{ dayStartHour?: number, excludes?: string[] }} [_options]
     * @returns {Array<object>}
     */
    collectModifiedFiles(_rootDir: string, _sinceMs: number, _options?: {
        dayStartHour?: number;
        excludes?: string[];
    }): Array<object>;
    /**
     * @param {string[]} _pkgDirs
     * @param {string} _rootDir
     * @param {number} _sinceMs
     * @returns {Array<object>}
     */
    collectNpmReleases(_pkgDirs: string[], _rootDir: string, _sinceMs: number): Array<object>;
    /**
     * Checks if a directory exists on host (for --7ios roots filtering).
     * @param {string} _dir
     * @returns {boolean}
     */
    exists(_dir: string): boolean;
    /**
     * Reads text content of a host file if present (e.g. arch/diary todo.md).
     * @param {string} _filePath
     * @returns {string|null}
     */
    readText(_filePath: string): string | null;
}
