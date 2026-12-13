import { spawn } from 'node:child_process'

/**
 * ProcessPort — Platform-specific adapter for executing shell commands outside domain with streaming support.
 */
export class ProcessPort {
	/**
	 * Runs a command in the given working directory with streaming onData progress callback.
	 * @param {string} cmd
	 * @param {string} [cwd='.']
	 * @param {number} [timeout=15000]
	 * @param {(event: { stream: 'stdout' | 'stderr', chunk: string }) => void} [onData]
	 * @returns {Promise<{ ok: boolean, stdout: string, stderr: string }>}
	 */
	run(cmd, cwd = '.', timeout = 15_000, onData) {
		return new Promise((resolve) => {
			let stdout = ''
			let stderr = ''
			let settled = false
			const child = spawn(cmd, { cwd, shell: true })

			const timer = setTimeout(() => {
				if (settled) return
				settled = true
				child.kill('SIGTERM')
				resolve({
					ok: false,
					stdout,
					stderr: `${stderr}\nCommand timed out after ${timeout}ms`.trim(),
				})
			}, timeout)

			child.stdout?.on('data', (buf) => {
				const chunk = String(buf)
				stdout += chunk
				if (onData) onData({ stream: 'stdout', chunk })
			})

			child.stderr?.on('data', (buf) => {
				const chunk = String(buf)
				stderr += chunk
				if (onData) onData({ stream: 'stderr', chunk })
			})

			child.on('error', (err) => {
				if (settled) return
				settled = true
				clearTimeout(timer)
				resolve({ ok: false, stdout, stderr: err.message })
			})

			child.on('close', (code) => {
				if (settled) return
				settled = true
				clearTimeout(timer)
				resolve({ ok: code === 0, stdout, stderr })
			})
		})
	}
}
