import { show, ask, result, progress } from '@nan0web/ui'
import DBFS from '@nan0web/db-fs'
import { StrictBoundaryInterpreter } from '../../../utils/StrictBoundaryInterpreter.js'

/**
 * Formats a single-line preview for a session message.
 * @param {{ role?: string, content?: string }} msg
 * @param {number} [maxLen]
 * @returns {string}
 */
export function formatMessagePreview(msg, maxLen = 72) {
	const raw = String(msg?.content || '').replace(/\s+/g, ' ').trim()
	return raw.length > maxLen ? `${raw.slice(0, maxLen - 3)}...` : raw
}

/**
 * Resolves continuation state for `--continue`, `--from <N>`, and `--messages`.
 * @param {any} session
 * @param {any} ctx
 * @param {Record<string, string>} UI
 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, { pendingReplayAnswer: string | null, abortResult?: any }, any>}
 */
export async function* resolveContinueState(session, ctx, UI) {
	const { t, db } = session._
	const chatDb = db.mounts.get('@chat')
	const current = (await db.loadDocument('@local/current')) ?? {}
	const continueId = session.id || current.lastFailed || current.id
	if (!continueId) {
		const error = t(UI.continue_no_session)
		yield show(error, 'error')
		return { pendingReplayAnswer: null, abortResult: result({ status: 'error', error }) }
	}
	session.id = continueId
	session._currentDb = db.mounts.get('@current') || new DBFS({ cwd: chatDb.location(''), root: continueId })
	yield progress(t(UI.continue_loading, { id: continueId }), 0, { stop: 'hide' })

	const history = await session.loadSessionHistory(session._currentDb)
	let fromIndex = Number(session.from || 0)

	if (session.messages && fromIndex === 0) {
		if (history.length === 0) {
			yield show(t(UI.continue_no_messages), 'warn')
			return { pendingReplayAnswer: null, abortResult: result({ status: 'ok', id: session.id, messages: [] }) }
		}
		const options = history.map((m, i) => ({
			title: `[${i + 1}] ${m.role}: ${formatMessagePreview(m)}`,
			value: i + 1,
		}))
		options.push({ title: t(UI.continue_session_option), value: 0 })
		const choice = yield ask('select', { help: t(UI.select_message_help), options, default: history.length })
		if (choice?.cancelled) {
			return { pendingReplayAnswer: null, abortResult: result({ status: 'ok', id: session.id }) }
		}
		fromIndex = Number(choice?.value || 0)
	}

	if (fromIndex > 0) {
		const idx = fromIndex - 1
		if (idx < 0 || idx >= history.length) {
			yield show(t(UI.invalid_from_index, { from: fromIndex, max: history.length }), 'error')
			for (let i = 0; i < history.length; i++) {
				yield show(`[${i + 1}] ${history[i].role}: ${formatMessagePreview(history[i])}`)
			}
			return {
				pendingReplayAnswer: null,
				abortResult: result({ status: 'error', error: `Invalid --from index: ${fromIndex}` }),
			}
		}
		const target = history[idx]
		yield show(t(UI.continue_from_message, { index: fromIndex, role: target.role, preview: formatMessagePreview(target) }), 'info')
		if (target.role === 'user') {
			ctx.messages.push(...history.slice(0, idx))
			if (!session.input) session.input = target.content
		} else {
			ctx.messages.push(...history.slice(0, idx + 1))
		}
		ctx.singleShot = false
		return { pendingReplayAnswer: null }
	}

	ctx.messages.push(...history)
	const lastResponse = await session._currentDb.loadDocumentAs('.txt', 'response.md', '').catch(() => '')
	const parsed = lastResponse ? StrictBoundaryInterpreter.parse(lastResponse) : null
	const hasAction = Boolean(parsed?.isValid && parsed.files.some((f) => f.filename && f.filename !== '@validate'))
	let pendingReplayAnswer = null
	if (hasAction) {
		yield progress(t(UI.continue_replay), 0, { stop: 'hide' })
		pendingReplayAnswer = lastResponse
	} else if (lastResponse && !parsed?.isValid) {
		yield show(t(UI.continue_healing), 'info')
		ctx.messages.push({ role: 'assistant', content: lastResponse })
		session.input = t(UI.llmErrorFormatValidation, { error: parsed?.error })
	} else {
		yield progress(t(UI.continue_resend), 0, { stop: 'hide' })
		session.input = await session._currentDb.loadDocumentAs('.txt', 'prompt.md', '').catch(() => '')
		if (ctx.messages.at(-1)?.role === 'assistant') ctx.messages.pop()
		if (ctx.messages.at(-1)?.role === 'user') ctx.messages.pop()
	}
	ctx.singleShot = false
	return { pendingReplayAnswer }
}
