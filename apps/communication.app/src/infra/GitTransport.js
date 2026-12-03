import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

/**
 * Runs a git command in the given working directory.
 * @param {string[]} args
 * @param {string} cwd
 * @returns {Promise<string>}
 */
async function runGit(args, cwd) {
	const { stdout } = await execFileAsync('git', args, { cwd })
	return stdout.trim()
}

/**
 * Git CLI transport port for conflict-free message synchronization.
 */
export class GitTransport {
	/**
	 * @param {{ cwd?: string, execGit?: (args: string[], cwd: string) => Promise<string> }} [options]
	 */
	constructor(options = {}) {
		this.cwd = options.cwd || '.'
		this.execGit = options.execGit || runGit
	}

	/**
	 * Stages, commits, and pushes a single file (auto-rebases once if remote is ahead).
	 * @param {string} filePath
	 * @param {string} message
	 * @returns {Promise<{ ok: boolean }>}
	 */
	async commitAndPush(filePath, message) {
		await this.execGit(['add', filePath], this.cwd)
		await this.execGit(['commit', '-m', message], this.cwd)
		try {
			await this.execGit(['push'], this.cwd)
		} catch {
			await this.execGit(['pull', '--rebase'], this.cwd)
			await this.execGit(['push'], this.cwd)
		}
		return { ok: true }
	}

	/**
	 * Fetches remote updates, detects new .md files, and runs git pull --rebase.
	 * @returns {Promise<string[]>} List of newly pulled .md file paths
	 */
	async fetchAndPullRebase() {
		await this.execGit(['fetch'], this.cwd)
		let diffOutput = ''
		try {
			diffOutput = await this.execGit(
				['diff', '--name-only', '--diff-filter=A', 'HEAD..@{u}'],
				this.cwd,
			)
		} catch {
			return []
		}
		const newFiles = diffOutput
			.split('\n')
			.map((s) => s.trim())
			.filter((s) => s.endsWith('.md'))
		if (newFiles.length > 0) {
			await this.execGit(['pull', '--rebase'], this.cwd)
		}
		return newFiles
	}
}
