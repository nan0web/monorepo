import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

/**
 * Structured Git transport error with actionable hint.
 */
export class GitTransportError extends Error {
	/**
	 * @param {string} message
	 * @param {{ code: string, hint: string, command: string, cause?: unknown }} meta
	 */
	constructor(message, meta) {
		super(message, { cause: meta.cause })
		this.name = 'GitTransportError'
		/** @type {string} */ this.code = meta.code
		/** @type {string} */ this.hint = meta.hint
		/** @type {string} */ this.command = meta.command
	}
}

/**
 * Extracts SSH target (user@host) from git stderr/message if present.
 * @param {string} text
 * @returns {string}
 */
function extractSshTarget(text) {
	const match = text.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+):/)
	return match ? match[1] : 'git@gitlab.com'
}

/**
 * Classifies raw git CLI errors into structured GitTransportError instances.
 * @param {any} err
 * @param {string} command
 * @returns {GitTransportError}
 */
export function classifyGitError(err, command = 'git') {
	if (err instanceof GitTransportError) return err
	const raw = [err?.stderr, err?.message].filter(Boolean).join('\n')

	if (/Permission denied \(publickey\)|Could not read from remote repository|Host key verification failed/i.test(raw)) {
		const target = extractSshTarget(raw)
		const hint = `Check SSH key with "ssh -T ${target}", run "ssh-add", and verify repository access rights.`
		return new GitTransportError(`Git SSH authentication failed (${target}). ${hint}`, {
			code: 'SSH_AUTH_FAILED',
			hint,
			command,
			cause: err,
		})
	}

	if (/Could not resolve host|Connection timed out|Operation timed out|Connection refused|Network is unreachable|unable to access|Temporary failure in name resolution|kex_exchange_identification/i.test(raw)) {
		const hint = 'Check internet/VPN connection and remote server availability, then retry.'
		return new GitTransportError(`Git network error during "${command}". ${hint}`, {
			code: 'NETWORK_ERROR',
			hint,
			command,
			cause: err,
		})
	}

	const firstLine = String(err?.message || 'Git command failed').split('\n')[0]
	const hint = 'Check repository state with "git status".'
	return new GitTransportError(`${firstLine}. ${hint}`, {
		code: 'GIT_ERROR',
		hint,
		command,
		cause: err,
	})
}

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
		try {
			await this.execGit(['add', filePath], this.cwd)
			await this.execGit(['commit', '-m', message], this.cwd)
			try {
				await this.execGit(['push'], this.cwd)
			} catch (pushErr) {
				const classified = classifyGitError(pushErr, 'git push')
				if (classified.code === 'SSH_AUTH_FAILED' || classified.code === 'NETWORK_ERROR') {
					throw classified
				}
				await this.execGit(['pull', '--rebase', '--autostash'], this.cwd)
				await this.execGit(['push'], this.cwd)
			}
			return { ok: true }
		} catch (err) {
			throw classifyGitError(err, 'git push')
		}
	}

	/**
	 * Fetches remote updates, detects new .md files, and runs git pull --rebase.
	 * @returns {Promise<string[]>} List of newly pulled .md file paths
	 */
	async fetchAndPullRebase() {
		try {
			await this.execGit(['fetch'], this.cwd)
		} catch (err) {
			throw classifyGitError(err, 'git fetch')
		}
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
			try {
				await this.execGit(['pull', '--rebase', '--autostash'], this.cwd)
			} catch (err) {
				throw classifyGitError(err, 'git pull --rebase')
			}
		}
		return newFiles
	}
}
