import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { VersionsPort } from '../ports/VersionsPort.js'

const execFileAsync = promisify(execFile)

/**
 * Node.js adapter implementing VersionsPort via `git` and `pnpm info`.
 */
export class NodeVersionsAdapter extends VersionsPort {
	/** @override */
	async gitStatus() {
		const { stdout } = await execFileAsync('git', ['status', '--porcelain'], {
			maxBuffer: 8 * 1024 * 1024,
		})
		return stdout
	}

	/** @override */
	async gitTags() {
		const { stdout } = await execFileAsync('git', ['tag', '-l', '--sort=-v:refname'], {
			maxBuffer: 8 * 1024 * 1024,
		})
		return stdout
	}

	/** @override */
	async npmVersion(name) {
		try {
			const { stdout } = await execFileAsync('pnpm', ['info', name, 'version'], {
				timeout: 15000,
			})
			const lines = stdout.trim().split('\n').filter(Boolean)
			return lines.at(-1) || ''
		} catch {
			return ''
		}
	}
}
