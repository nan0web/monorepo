import { ModelAsApp, progress, show, result } from '@nan0web/ui'

/**
 * CleanBrainCommand — ModelAsApp for analyzing and cleaning aged Antigravity IDE brain session logs.
 */
export class CleanBrainCommand extends ModelAsApp {
	static alias = 'clean:brain'

	static UI = {
		title: 'Antigravity IDE Session Cleanup',
		scanning: 'Scanning {targetDir} for sessions older than {days} days...',
		cleaned: 'Cleaned {cleanedCount} sessions ({cleanedSize})',
		remaining: 'Remaining {remainingCount} active sessions ({remainingSize})',
		dryRunNotice: 'Policy: Older than {days} days [DRY RUN - no files deleted]',
		errorNoDb: 'Database ($db) is required for CleanBrainCommand',
	}

	static days = {
		type: 'number',
		default: 7,
		help: 'Days threshold for aged session removal (default: 7)',
	}

	static dryRun = {
		type: 'boolean',
		default: false,
		help: 'Simulate cleanup without deleting any files',
	}

	static targetDir = {
		type: 'string',
		help: 'Target directory for brain logs (defaults to ~/.gemini/antigravity-ide/brain)',
	}

	/**
	 * @param {Partial<CleanBrainCommand>} [data]
	 * @param {import('@nan0web/types').ModelOptions} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {number} */ this.days
		/** @type {boolean} */ this.dryRun
		/** @type {string|undefined} */ this.targetDir
	}

	/**
	 * Format byte count into human-readable string.
	 * @param {number} bytes
	 * @returns {string}
	 */
	static formatBytes(bytes) {
		if (bytes === 0) return '0 B'
		const k = 1024
		const sizes = ['B', 'KB', 'MB', 'GB']
		const i = Math.floor(Math.log(bytes) / Math.log(k))
		return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
	}

	/**
	 * Run the brain cleanup logic.
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, any, any>}
	 */
	async *run() {
		const { t } = this._
		const target = this.targetDir || '~/.gemini/antigravity-ide/brain'
		const resolvedTarget = target.startsWith('~/')
			? this.$db.resolveSync(process.env.HOME || '', target.slice(2))
			: target

		yield progress(t(CleanBrainCommand.UI.scanning, { targetDir: resolvedTarget, days: this.days }))

		const now = Date.now()
		const maxAgeMs = this.days * 24 * 60 * 60 * 1000

		let cleanedCount = 0
		let cleanedSize = 0
		let remainingCount = 0
		let remainingSize = 0

		let entries = []
		try {
			entries = await this.$db.listDir(resolvedTarget)
		} catch {}

		for (const entry of entries) {
			const entryName = entry.name || entry
			const entryPath = this.$db.resolveSync(resolvedTarget, entryName)
			try {
				const stat = await this.$db.stat(entryPath)
				const mtime = stat?.mtimeMs || (stat?.mtime ? new Date(stat.mtime).getTime() : now)
				
				// Calculate recursive size via $db
				let size = stat?.size || 0
				try {
					const subFiles = await this.$db.listDir(entryPath)
					for (const sf of subFiles) {
						const sfPath = this.$db.resolveSync(entryPath, sf.name || sf)
						const sfStat = await this.$db.stat(sfPath)
						size += sfStat?.size || 0
					}
				} catch {}

				if (now - mtime >= maxAgeMs) {
					cleanedCount++
					cleanedSize += size
					if (!this.dryRun) {
						await this.$db.dropDocument(entryPath)
					}
				} else {
					remainingCount++
					remainingSize += size
				}
			} catch {}
		}

		if (this.dryRun) {
			yield show(t(CleanBrainCommand.UI.dryRunNotice, { days: this.days }), 'info')
		}

		yield show(
			t(CleanBrainCommand.UI.cleaned, {
				cleanedCount,
				cleanedSize: CleanBrainCommand.formatBytes(cleanedSize),
			}),
			'success'
		)

		yield show(
			t(CleanBrainCommand.UI.remaining, {
				remainingCount,
				remainingSize: CleanBrainCommand.formatBytes(remainingSize),
			}),
			'info'
		)

		return result({
			success: true,
			days: this.days,
			dryRun: this.dryRun,
			cleanedCount,
			cleanedSize,
			remainingCount,
			remainingSize,
		})
	}
}
