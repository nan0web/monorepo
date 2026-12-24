import { result } from '@nan0web/ui'
import { Command } from './Command.js'

export class HelpCommand extends Command {
	static alias = 'help'
	static help = 'Show usage and example for a tool command'
	static usage = '@help <tool>'
	static example = '---boundary:@help---\nget\n---boundary---'

	/**
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
	 */
	async *run() {
		const requested = this.content
			.split(/\r?\n/)
			.map((l) => l.trim().replace(/^@/, ''))
			.filter(Boolean)

		/** @type {Map<string, typeof Command>} */
		const registry = this.chat?.commandsRegistry || new Map()
		const lines = ['---boundary:@help---']

		if (requested.length === 0) {
			for (const [alias, Cmd] of registry.entries()) {
				lines.push(`- ${Cmd.usage || `@${alias}`} — ${Cmd.help || ''}`)
			}
			lines.push('---boundary---')
			return result(lines.join('\n'))
		}

		for (const name of requested) {
			const Cmd = registry.get(name)
			if (!Cmd) {
				lines.push(`Unknown command: @${name}`)
				continue
			}
			lines.push(`#### @${Cmd.alias}`)
			if (Cmd.help) lines.push(Cmd.help)
			if (Cmd.usage) lines.push(`Usage: \`${Cmd.usage}\``)
			if (Cmd.example) lines.push('```txt', Cmd.example, '```')
			lines.push('')
		}

		return result(lines.join('\n').trim() + '\n---boundary---')
	}
}
