import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

/**
 * Escapes single quotes for AppleScript / PowerShell inline strings.
 * @param {string} str
 * @returns {string}
 */
function sanitize(str) {
	return String(str || '').replace(/["'`$\\]/g, ' ').trim()
}

/**
 * Cross-platform desktop notifier (macOS, Windows, Linux) with zero external deps.
 */
export class Notifier {
	/**
	 * @param {{ platform?: string, exec?: (cmd: string, args: string[]) => Promise<any> }} [options]
	 */
	constructor(options = {}) {
		this.platform = options.platform || process.platform
		this.exec = options.exec || ((cmd, args) => execFileAsync(cmd, args))
	}

	/**
	 * Sends a desktop notification on macOS, Windows, or Linux.
	 * @param {{ title: string, body: string }} payload
	 * @returns {Promise<void>}
	 */
	async notify({ title, body }) {
		const safeTitle = sanitize(title)
		const safeBody = sanitize(body)
		try {
			if (this.platform === 'darwin') {
				const script = `display notification "${safeBody}" with title "${safeTitle}"`
				await this.exec('osascript', ['-e', script])
				return
			}
			if (this.platform === 'win32') {
				const ps = [
					'Add-Type -AssemblyName System.Windows.Forms;',
					'$n = New-Object System.Windows.Forms.NotifyIcon;',
					'$n.Icon = [System.Drawing.SystemIcons]::Information;',
					'$n.Visible = $true;',
					`$n.ShowBalloonTip(5000, '${safeTitle}', '${safeBody}', [System.Windows.Forms.ToolTipIcon]::Info);`,
				].join(' ')
				await this.exec('powershell', ['-NoProfile', '-Command', ps])
				return
			}
			if (this.platform === 'linux') {
				await this.exec('notify-send', [safeTitle, safeBody])
				return
			}
		} catch {
			// Fallback to terminal bell if OS notification fails
		}
		process.stdout.write(`\x07[${safeTitle}] ${safeBody}\n`)
	}
}
