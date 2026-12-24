import { show, ask, result, progress } from '@nan0web/ui'
import { AiStrategyModel } from '../../strategy/AiStrategyModel.js'
import { StrictBoundaryInterpreter } from '../../../utils/StrictBoundaryInterpreter.js'
import { StatsLogger } from '../../../utils/StatsLogger.js'
import { evaluateValidation, buildValidationCorrectionPrompt, formatValidationSummary, formatValidationNote, isReadOnlyDiscovery } from '../commands/ValidateCommand.js'
import { createSessionStats, recordSessionCall, formatSessionSummary, extractTitleText, saveSessionMeta } from './SessionMeta.js'
import { presentAnswer } from './AnswerActions.js'

export { createSessionStats, recordSessionCall, formatSessionSummary, extractTitleText, saveSessionMeta }

/** Resolves model info via `ai.findModel()`, parsing `<modelId>@<provider>` before falling back to openrouter. */
export function resolveModelInfo(ai, modelId) {
	const found = ai?.findModel ? ai.findModel(modelId) : null
	if (found) return found
	const raw = String(modelId || ''), atIdx = raw.lastIndexOf('@')
	return atIdx > 0 && atIdx < raw.length - 1 ? { id: raw.slice(0, atIdx), provider: raw.slice(atIdx + 1) } : { id: modelId, provider: 'openrouter' }
}

/** Loads conversation history from a session's messages.jsonl. */
export async function loadSessionHistory(sessionDb) {
	const messages = []
	try {
		const raw = await sessionDb.loadDocument('messages.jsonl')
		if (Array.isArray(raw)) for (const m of raw) if (m?.role && m.content) messages.push({ role: m.role, content: m.content })
	} catch {}
	if (messages.length > 0 && messages[0].role === 'system') messages.shift()
	return messages
}

/** Appends a trace event to session_trace.jsonl. */
export async function logTrace(currentDb, event) {
	if (!currentDb) return
	try { await currentDb.writeDocument('session_trace.jsonl', JSON.stringify({ ts: new Date().toISOString(), ...event }) + '\n') } catch {}
}

function formatProviderError(err) {
	let errMsg = err.message || String(err)
	const statusCode = err.statusCode || err.status || err.cause?.statusCode || err.cause?.status
	if (statusCode) errMsg += ` (HTTP ${statusCode})`
	const body = err.responseBody || err.cause?.responseBody
	if (body) errMsg += `\nResponse Body: ${body}`
	if (err.cause) errMsg += `\nCause: ${err.cause.message || String(err.cause)}`
	const isRateLimit = statusCode === 429 || /429|too many|traffic|limit exceeded|rate limit/.test(errMsg.toLowerCase())
	return isRateLimit ? 'Rate limit exceeded (HTTP 429). Switching to fallback model...' : errMsg
}

function normalizeCommandKey(alias, content) {
	return `${alias}:${String(content || '').split(/\r?\n/).map((l) => l.trim().replace(/^\.\//, '')).filter(Boolean).sort().join('\n')}`
}

async function computeAndLogUsage(session, modelInfo, messages, tempAnswer, elapsed, stream, validation) {
	const rawUsage = (await stream.usage) || { promptTokens: 0, completionTokens: 0 }
	const usage = {
		promptTokens: typeof rawUsage.promptTokens === 'number' && !Number.isNaN(rawUsage.promptTokens) ? rawUsage.promptTokens : Math.ceil(JSON.stringify(messages).length / 4),
		completionTokens: typeof rawUsage.completionTokens === 'number' && !Number.isNaN(rawUsage.completionTokens) ? rawUsage.completionTokens : Math.ceil(tempAnswer.length / 4),
		cacheTokens: typeof rawUsage.cachedInputTokens === 'number' && !Number.isNaN(rawUsage.cachedInputTokens) ? rawUsage.cachedInputTokens : (typeof rawUsage.cacheReadInputTokens === 'number' && !Number.isNaN(rawUsage.cacheReadInputTokens) ? rawUsage.cacheReadInputTokens : null),
	}
	const speed = elapsed > 0 ? (usage.promptTokens + usage.completionTokens) / elapsed : 0
	const cost = typeof modelInfo.pricing?.calc === 'function'
		? modelInfo.pricing.calc({ inputTokens: usage.promptTokens, outputTokens: usage.completionTokens, cachedInputTokens: usage.cacheTokens ?? 0 }) : 0
	const vFields = { hallucinationRate: validation.hallucinationRate, missingCount: validation.missing.length, unexpectedCount: validation.unexpected.length }
	await StatsLogger.log({
		modelId: modelInfo.id, provider: modelInfo.provider,
		inputTokens: usage.promptTokens, outputTokens: usage.completionTokens,
		speed: Number(speed.toFixed(2)), taskDuration: Number(elapsed.toFixed(2)), cost, ...vFields,
	}, session.statsBaseDir)
	await session.logTrace({ type: 'llm_call', model: modelInfo.id, provider: modelInfo.provider, usage, duration: elapsed, cost, ...vFields })
	if (!session._sessionStats) session._sessionStats = createSessionStats()
	recordSessionCall(session._sessionStats, usage, cost)
	const s = session._sessionStats
	await saveSessionMeta(session._currentDb, {
		id: session.id,
		promptTokens: s.promptTokens,
		completionTokens: s.completionTokens,
		cacheTokens: s.cacheTokens,
		tokens: s.promptTokens + s.completionTokens,
		cost: Number(s.cost.toFixed(6)),
		calls: s.calls,
	}).catch(() => {})
	return { usage, cost }
}

/** Gathers user input, builds messages, and streams a valid boundary response across the model queue. */
export async function* processInput(session, ctx, UI, inputSchema) {
	const { db, ai, t } = session._
	if (!db) return yield show(t(UI.errorNoDb), 'error'), false
	if (!session._currentDb) return yield show(t(UI.errorNoChatDb), 'error'), false

	if (!session.input) {
		const res = yield ask('input', inputSchema)
		if (!res || res.cancelled || !res.value) return false
		session.input = res.value
		ctx.agentIterations = 0
		session._tddAttempts = 0
		session._previousFailCount = Infinity
		session._degradationCount = 0
		session._currentModelIndex = 0
	}

	await session.logTrace({ type: 'prompt', content: session.input })
	yield progress(t(UI.packing_input), 0)
	const promptText = await session.packInput(session.input)
	yield progress(t(UI.packing_input), 0, { stop: 'hide' })

	if (session.injectedFiles.size > 0) {
		let totalBytes = 0
		for (const bytes of session.injectedFiles.values()) totalBytes += bytes
		yield show(t(UI.injected_files_summary, { count: session.injectedFiles.size, bytes: totalBytes }), 'success')
	}
	await session._currentDb.saveDocument('prompt.md', promptText)

	let outgoingUserText = promptText
	if (ctx.pendingValidationNote) {
		outgoingUserText = `---boundary:@validate---\n${ctx.pendingValidationNote}\n---boundary---\n---boundary:user---\n${promptText}\n---boundary---`
		ctx.pendingValidationNote = null
	}
	if (ctx.messages.length === 0 || ctx.messages[ctx.messages.length - 1].content !== outgoingUserText) {
		ctx.messages.push({ role: 'user', content: outgoingUserText, ts: new Date().toISOString() })
	}

	const strategy = await AiStrategyModel.loadFromDb(db)
	let queue = session.model ? [session.model] : strategy.cascadeQueue
	if (session._currentModelIndex > 0 && !session.model) queue = queue.slice(session._currentModelIndex)
	if (queue.length === 0) return yield show(t(UI.no_strategic_cascade), 'error'), false
	if (ai?.refreshModels && !ai._modelsRefreshed) {
		ai._modelsRefreshed = true
		const refreshKey = db.mounts?.has?.('~') ? '~/models-refresh' : '@local/models-refresh'
		const lastRefresh = Number((await db.loadDocument(refreshKey).catch(() => null))?.updatedAt || 0)
		const currentModels = typeof ai?.getModelsMap === 'function' ? ai.getModelsMap() : ai?.models
		const modelsEmpty = currentModels instanceof Map && currentModels.size === 0
		if (modelsEmpty || !lastRefresh || Date.now() - lastRefresh >= 12 * 60 * 60 * 1000) {
			yield progress(t(UI.refreshing_models), 0)
			try { await ai.refreshModels(); await db.saveDocument(refreshKey, { updatedAt: Date.now() }) } catch {}
			yield progress(t(UI.refreshing_models), 0, { stop: 'hide' })
		}
	}

	for (const currentModelId of queue) {
		const maxHallucinationRetries = strategy.hallucinationAction === 'retry_then_fallback' ? Math.max(0, strategy.hallucinationMaxRetries) : 0
		let retriesUsed = 0
		while (true) {
			try {
				const modelInfo = resolveModelInfo(ai, currentModelId)
				yield progress(t(UI.building_prompt), 0)
				const systemPrompt = await session.buildSystemPrompt()
				yield progress(t(UI.building_prompt), 0, { stop: 'hide' })
				const messages = [
					{ role: 'system', content: systemPrompt || 'You are an autonomous AI coding assistant. Respond ONLY in strict boundary format: ---boundary:filename--- contents ---boundary---' },
					...ctx.extraSystemMessages,
					...ctx.messages,
				]

				const totalChars = messages.reduce((acc, m) => acc + (m.content || '').length, 0)
				const estimatedTokens = Math.ceil(totalChars / 3)
				const contextLimit = modelInfo.context_length || 65000
				if (estimatedTokens > contextLimit) {
					yield show(t(UI.skipping_model_context_overflow, { modelId: currentModelId, estimatedTokens, contextLimit }), 'warn')
					break
				}

				const promptBytes = messages.reduce((acc, m) => acc + Buffer.byteLength(m.content || '', 'utf8'), 0)
				yield progress(t(UI.prompt_details, { bytes: promptBytes.toLocaleString('en-US'), tokens: estimatedTokens.toLocaleString('en-US') }), 0, { stop: 'hide' })
				const estCostText = typeof modelInfo.pricing?.calc === 'function'
					? ` ~ $${modelInfo.pricing.calc({ inputTokens: estimatedTokens, outputTokens: 0 }).toFixed(6)}` : ''
				const modelPrefix = retriesUsed > 0 ? `${'  '.repeat(retriesUsed)}↳ ` : '◆ '
				yield show(modelPrefix + t(UI.trying_model, { modelId: currentModelId }) + estCostText, 'info')
				await session._currentDb.saveDocument('messages.jsonl', messages)

				const apiMessages = messages.map(({ role, content }) => ({ role, content }))
				const stream = await ai.streamText(modelInfo, apiMessages)
				const start = Date.now()
				let tempAnswer = ''
				yield progress(t(UI.streaming), 0)
				for await (const delta of stream.textStream) {
					tempAnswer += delta
					yield progress(t(UI.streaming), tempAnswer.length)
				}
				yield progress(t(UI.streaming_finished), 0, { stop: 'hide' })

				const elapsed = (Date.now() - start) / 1000
				await session._currentDb.saveFile('response.md', tempAnswer)
				const parsed = StrictBoundaryInterpreter.parse(tempAnswer)
				if (!parsed.isValid) throw new Error(`Format validation failed: ${parsed.error}`)

				const validation = evaluateValidation(parsed.files, strategy.skipValidate)
				await session._currentDb.saveDocument('messages.jsonl', [...messages, { role: 'assistant', content: tempAnswer, ts: new Date().toISOString() }])
				const { usage, cost } = await computeAndLogUsage(session, modelInfo, messages, tempAnswer, elapsed, stream, validation)
				yield show(t(UI.metrics_summary, StatsLogger.formatMetrics(usage, elapsed, cost)))

				if (!isReadOnlyDiscovery(parsed.files) && validation.hallucinationRate > strategy.maxHallucinationRate) {
					yield show(formatValidationSummary(validation), 'warn')
					if (strategy.hallucinationAction === 'abort') return result({ ok: false, error: 'hallucination_rate_exceeded', ...validation })
					if (strategy.hallucinationAction === 'defer') { ctx.pendingValidationNote = formatValidationNote(validation); return tempAnswer }
					if (retriesUsed < maxHallucinationRetries) { retriesUsed++; ctx.messages.push({ role: 'assistant', content: tempAnswer }, { role: 'user', content: buildValidationCorrectionPrompt(validation) }); continue }
					break
				}
				if (parsed.files.length === 0 && tempAnswer.trim() && (yield* presentAnswer(tempAnswer.trim(), { ...session._, db: session._currentDb })) === 'exit') return false
				return tempAnswer
			} catch (/** @type {any} */ err) {
				const errorDisplay = formatProviderError(err)
				try { if (session._currentDb) await session._currentDb.saveDocument('error.log', err.stack || errorDisplay) } catch {}
				yield show(t(UI.model_failed, { modelId: currentModelId, error: errorDisplay }), 'warn')
				break
			}
		}
	}

	yield show(t(UI.no_strategic_cascade), 'error')
	try { const meta = (await db.loadDocument('@local/current')) ?? {}; meta.lastFailed = session.id; meta.lastFailedDate = new Date().toISOString(); await db.saveDocument('@local/current.nan0', meta) } catch { yield show(t(UI.errorSavingMeta), 'error') }
	session.input = ''
	return true
}

/** Processes agent commands (@ls, @get, @search, @workflow) and @bash blocks. */
export async function* processRequests(session, parsed, modifiedFiles, ctx, UI) {
	const { t, os } = session._
	const whitelist = ['pnpm test', 'npm run dev', 'pnpm build', 'npm test']
	const agentCommandOutputs = []
	const seenCommands = new Set()

	for (const file of parsed.files) {
		if (!file.filename?.startsWith('@') || file.filename === '@validate') continue
		if (file.filename === '@title') {
			const title = extractTitleText(file.content)
			if (title) {
				await saveSessionMeta(session._currentDb, { id: session.id, title })
				await session.logTrace({ type: 'title', title })
				yield show(title, 'info')
			}
			continue
		}
		if (file.filename === '@error') {
			const msg = String(file.content || '').trim() || 'Model reported an error'
			await session.logTrace({ type: 'model_error', message: msg }); yield show(msg, 'error'); continue
		}
		if (file.filename === '@answer') {
			const text = String(file.content || '').trim()
			if (text && (yield* presentAnswer(text, { ...session._, db: session._currentDb })) === 'exit') {
				return result({ status: 'ok', id: session.id, savedFiles: session.savedFiles || [] })
			}
			continue
		}
		const commandAlias = file.filename.slice(1)
		const CommandClass = session.commandsRegistry.get(commandAlias)
		if (CommandClass) {
			const cmdKey = normalizeCommandKey(commandAlias, file.content)
			if (seenCommands.has(cmdKey)) continue
			seenCommands.add(cmdKey)
			const targets = file.content.split('\n').map((x) => x.trim()).filter(Boolean).join(', ')
			yield progress(t(UI.executing_command, { command: `${file.filename} ${targets}` }), 0)
			const cmdResult = yield* new CommandClass(session, file).run()
			yield progress(t(UI.executing_command, { command: `${file.filename} ${targets}` }), 0, { stop: 'hide' })
			if (commandAlias === 'workflow') {
				if (Array.isArray(cmdResult.data)) ctx.extraSystemMessages.push(...cmdResult.data)
			} else {
				agentCommandOutputs.push(cmdResult.data)
				yield progress(t(UI.command_succeeded, { output: `${file.filename} ${targets}` }), 0, { stop: 'hide' })
			}
			continue
		}
		if (file.filename !== '@bash') continue
		for (const cmdText of file.content.split('\n').map((l) => l.trim()).filter(Boolean)) {
			let shouldExecute = whitelist.includes(cmdText)
			if (!shouldExecute) {
				const res = yield ask('confirm', { help: t(UI.confirm_execute_command, { command: cmdText }), type: 'boolean', hint: 'confirm', default: false })
				shouldExecute = Boolean(res && !res.cancelled && res.value === true)
			}
			if (!shouldExecute) { yield show(t(UI.skipped_command, { command: cmdText }), 'warn'); continue }
			yield progress(t(UI.executing_command, { command: cmdText }), 0)
			const out = await os.executeCommand(cmdText)
			yield progress(t(UI.executing_command, { command: cmdText }), 0, { stop: 'hide' })
			await session.logTrace({ type: 'command', cmd: cmdText, code: out.code, output: out.stdout || out.stderr })
			yield show(out.code === 0 ? t(UI.command_succeeded, { output: out.stdout }) : t(UI.command_failed, { code: out.code, output: out.stderr || out.stdout }), out.code === 0 ? 'success' : 'error')
		}
	}

	if (agentCommandOutputs.length > 0) {
		ctx.agentIterations++
		if (ctx.agentIterations > 5) {
			yield show('Max agent command iterations reached. Terminating loop to prevent resource waste.', 'error')
			return result({ ok: false, error: 'max_agent_iterations_exceeded' })
		}
		session.input = agentCommandOutputs.join('\n---\n')
		ctx.singleShot = false
		yield progress('Agent commands output collected. Sending back to dialog loop.', 0, { stop: 'hide' })
		return false
	}
	return true
}
