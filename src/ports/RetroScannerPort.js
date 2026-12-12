/**
 * Abstract port for scanning repositories, git history, modified files, and npm releases.
 */
export class RetroScannerPort {
	/**
	 * @param {string} _rootDir
	 * @param {number} [_maxDepth=5]
	 * @returns {string[]}
	 */
	findGitRepos(_rootDir, _maxDepth = 5) {
		return []
	}

	/**
	 * @param {string} _repoDir
	 * @param {string} _rootDir
	 * @param {string} _sinceIso
	 * @param {number} _dayStartHour
	 * @returns {Array<object>}
	 */
	collectRepoCommits(_repoDir, _rootDir, _sinceIso, _dayStartHour) {
		return []
	}

	/**
	 * @param {string} _repoDir
	 * @param {string} _rootDir
	 * @returns {object|null}
	 */
	collectRepoDirty(_repoDir, _rootDir) {
		return null
	}

	/**
	 * @param {string} _rootDir
	 * @param {number} _sinceMs
	 * @param {{ dayStartHour?: number, excludes?: string[] }} [_options]
	 * @returns {Array<object>}
	 */
	collectModifiedFiles(_rootDir, _sinceMs, _options = {}) {
		return []
	}

	/**
	 * @param {string[]} _pkgDirs
	 * @param {string} _rootDir
	 * @param {number} _sinceMs
	 * @returns {Array<object>}
	 */
	collectNpmReleases(_pkgDirs, _rootDir, _sinceMs) {
		return []
	}

	/**
	 * Checks if a directory exists on host (for --7ios roots filtering).
	 * @param {string} _dir
	 * @returns {boolean}
	 */
	exists(_dir) {
		return false
	}

	/**
	 * Reads text content of a host file if present (e.g. arch/diary todo.md).
	 * @param {string} _filePath
	 * @returns {string|null}
	 */
	readText(_filePath) {
		return null
	}
}
