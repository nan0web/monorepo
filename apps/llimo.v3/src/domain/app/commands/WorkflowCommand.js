import { show, result } from '@nan0web/ui'
import { Command } from './Command.js'

/**
 * Normalizes a workflow argument to a bare `<name>.md` filename.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeWorkflowName(raw) {
	const cleaned = String(raw || '')
		.trim()
		.replace(/^@?data\/[^/]+\/workflows\//, '')
		.replace(/^@?workflows\//, '')
		.replace(/^\/+/, '')
	if (!cleaned) return ''
	return cleaned.endsWith('.md') ? cleaned : `${cleaned}.md`
}

export class WorkflowCommand extends Command {
	static alias = 'workflow'
	static help = 'Load workflow instructions into system context'
	static usage = '@workflow <name.md>'
	static example = '---boundary:@workflow---\ncode-style.md\n---boundary---'
	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const { t } = this.chat._
		const UI = /** @type {typeof import('../ChatSessionModel.js').ChatSessionModel} */ (
			this.chat.constructor
		).UI
		const lines = this.content
			.split('\n')
			.map((l) => normalizeWorkflowName(l))
			.filter(Boolean)

		const wfLocale = this.chat?.lang || this.chat?.locale || this.chat?.llmLang || 'uk'
		/** @type {Array<{role: string, content: string}>} */
		const loadedWorkflows = []

		for (const wfName of lines) {
			yield show(t(UI.loading_workflow, { name: wfName }), 'info')
			const wfContent = await this.chat.loadWorkflow(wfName, wfLocale)
			if (wfContent) {
				loadedWorkflows.push({
					role: 'system',
					content: `---boundary:@data/${wfLocale}/workflows/${wfName}---\n${wfContent}\n---boundary---`,
				})
				yield show(t(UI.workflow_loaded, { name: wfName }), 'success')
			} else {
				yield show(t(UI.workflow_not_found, { name: wfName }), 'warn')
			}
		}

		return result(loadedWorkflows)
	}
}
