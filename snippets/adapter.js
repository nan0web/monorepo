import { runGenerator } from '@nan0web/ui'

/**
 * Minimal OLMUI Adapter bridging ModelAsApp generator intents to UI.
 * @param {AsyncGenerator} generator
 * @param {(msg: string, level?: string) => void} [onShow]
 */
export async function runWithAdapter(generator, onShow = console.log) {
	const handlers = {
		show: async (intent) => onShow(intent.message, intent.level),
		progress: async (intent) => {
			if (intent.message) onShow(intent.message, 'progress')
		},
		ask: async () => ({ value: null }),
		render: async (intent) => onShow(intent.props?.content || intent.component, 'render'),
	}
	return runGenerator(generator, handlers)
}
