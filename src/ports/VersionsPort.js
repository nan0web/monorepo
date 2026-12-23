/**
 * Abstract port for reading git status, git tags, and npm package versions.
 */
export class VersionsPort {
	/**
	 * Returns `git status --porcelain` output.
	 * @returns {Promise<string>}
	 */
	async gitStatus() {
		return ''
	}

	/**
	 * Returns `git tag -l --sort=-v:refname` output.
	 * @returns {Promise<string>}
	 */
	async gitTags() {
		return ''
	}

	/**
	 * Looks up the latest published version of a package in npm registry.
	 * @param {string} _name
	 * @returns {Promise<string>}
	 */
	async npmVersion(_name) {
		return ''
	}
}
