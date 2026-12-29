import { show, ask, result, progress } from '@nan0web/ui'
import { AiStrategyModel } from '../../strategy/AiStrategyModel.js'
import { StrictBoundaryInterpreter } from '../../../utils/StrictBoundaryInterpreter.js'
import { truncateOutput } from '../../../utils/truncateOutput.js'
import { StatsLogger } from '../../../utils/StatsLogger.js'
import { ensureModelsLoaded, isModelsCacheFresh } from '../../../utils/ModelsCache.js'
import { evaluateValidation, buildValidationCorrectionPrompt, formatValidationSummary, formatValidationNote, isReadOnlyDiscovery } from '../commands/ValidateCommand.js'
import { createSessionStats, recordSessionCall, formatSessionSummary, extractTitleText, saveSessionMeta } from './SessionMeta.js'
import { presentAnswer } from './AnswerActions.js'

export { createSessionStats, recordSessionCall, formatSessionSummary, extractTitleText, saveSessionMeta }

/** Resolves model info via `ai.findModel()`, parsing `<modelId>@<provider>` before falling back to openrouter. */
export function resolveModelInfo(ai, modelId) {
	const raw = String(modelId || ''), atIdx = raw.lastIndexOf('@')
	const parsedProvider = atIdx > 0 && atIdx < raw.length - 1 ? raw.slice(atIdx + 1) : 'openrouter'
	const found = ai?.findModel ? ai.findModel(modelId) : null
	if (found) {
		if (!found.provider) found.provider = parsedProvider
		return found
	}
	return atIdx > 0 && atIdx < raw.length - 1 ? { id: raw.slice(0, atIdx), provider: parsedProvider } : { id: modelId, provider: 'openrouter' }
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

function formatCompactBytes(bytes) {
	const n = Math.max(0, Number(bytes) || 0)
	if (n < 1024) return `${n}B`
	if (n < 1024 * 1024) return `${Math.round(n / 1024)}KB`
	return `${(n / (1024 * 1024)).toFixed(1)}MB`
}

function formatProviderError(err, t) {
	let errMsg = err?.message || String(err)
	if (err?.fields && typeof err.fields === 'object') {
		const vars = {}
		for (const [k, v] of Object.entries(err.fields)) {
			if (k.startsWith('$')) {
				vars[k] = v
				vars[k.slice(1)] = v
			}
		}
		if (typeof t === 'function') {
			const parts = Object.entries(err.fields)
				.filter(([k]) => !k.startsWith('$'))
				.map(([, v]) => (Array.isArray(v) ? t(v[0], { ...vars, ...(v[1] || {}) }) : t(String(v), vars)))
			if (parts.length > 0) errMsg = parts.join('\n---\n')
		} else {
			errMsg = errMsg.replace(/\{(\w+)\}/g, (_, x) => (vars[x] !== undefined ? String(vars[x]) : `{${x}}`))
		}
	}
	const statusCode = err?.statusCode || err?.status || err?.cause?.statusCode || err?.cause?.status
	if (statusCode) errMsg += ` (HTTP ${statusCode})`
	const body = err?.responseBody || err?.cause?.responseBody
	if (body) errMsg += `\nResponse Body: ${body}`
	if (err?.cause) errMsg += `\nCause: ${err.cause.message || String(err.cause)}`
	const isRateLimit = statusCode === 429 || /429|too many|traffic|limit exceeded|rate limit/.test(errMsg.toLowerCase())
	return isRateLimit ? 'Rate limit exceeded (HTTP 429). Switching to fallback model...' : errMsg
}

async function* emitTitleIfNew(session, ctx, content) {
	const title = extractTitleText(content)
	if (!title || title === ctx.lastPrintedTitle) return
	ctx.lastPrintedTitle = title
	await saveSessionMeta(session._currentDb, { id: session.id, title })
	await session.logTrace({ type: 'title', title })
	yield show(`\x1b[36m🏷️ ${title}\x1b[0m\n`, 'info')
}

function normalizePathLine(line) {
	const trimmed = String(line || '').trim()
	if (!trimmed) return ''
	if (trimmed.startsWith('@')) return trimmed.replace(/\/+$/, '')
	const cleaned = trimmed.replace(/^\.\//, '').replace(/\/+$/, '')
	return cleaned || '.'
}

function normalizeCommandKey(alias, content) {
	const lines = Array.from(new Set(String(content || '').split(/\r?\n/).map(normalizePathLine).filter(Boolean))).sort()
	return `${alias}:${lines.join('\n')}`
}

// Extracts recursive `**` base prefix (e.g. `src/**`, `src/**/*.*` -> `src`).
function recursiveGlobPrefix(target) {
	if (target === '**' || /^\*\*\/\*+(?:\.[^/]+)?$/.test(target)) return '.'
	const match = target.match(/^(.*?)\/\*\*(?:\/\*+(?:\.[^/]+)?)?$/)
	return match ? (match[1] || '.') : null
}

// Deduplicates `@ls` targets, subsuming only recursive `**` patterns under broader `**` prefixes.
export function deduplicateLsTargets(targets = []) {
	const unique = []
	const seen = new Set()
	for (const raw of targets) {
		const norm = normalizePathLine(raw)
		if (!norm || seen.has(norm)) continue
		seen.add(norm)
		unique.push(norm)
	}
	const recursivePrefixes = unique
		.map((t) => ({ target: t, prefix: recursiveGlobPrefix(t) }))
		.filter((x) => x.prefix !== null)
	return unique.filter((target) => {
		const prefix = recursiveGlobPrefix(target)
		if (prefix === null) return true
		const isGenericTail = target === `${prefix}/**` || (prefix === '.' && target === '**')
		return !recursivePrefixes.some((other) => {
			if (other.target === target) return false
			if (other.prefix === '.') return prefix !== '.' || !isGenericTail
			if (prefix === other.prefix) return !isGenericTail && (other.target === `${other.prefix}/**`)
			return prefix.startsWith(`${other.prefix}/`)
		})
	})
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
		cachedTokens: usage.cacheTokens ?? 0,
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
		ctx.seenCommands?.clear?.()
	}

	await session.logTrace({ type: 'prompt', content: session.input })
	yield progress(t(UI.packing_input), 0)
	const promptText = await session.packInput(session.input)
	yield progress(t(UI.packing_input), 0, { stop: 'hide' })

	if (session.injectedFiles.size > 0) {
		let totalBytes = 0
		for (const bytes of session.injectedFiles.values()) totalBytes += bytes
		yield show(t(UI.injected_files_summary, { count: session.injectedFiles.size, bytes: formatCompactBytes(totalBytes) }), 'success')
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
	if (ai?.refreshModels && (!ai._modelsRefreshed || session.refreshModels)) {
		const needsNetwork = Boolean(session.refreshModels) || !(await isModelsCacheFresh(db))
		if (needsNetwork) yield progress(t(UI.refreshing_models), 0)
		try { await ensureModelsLoaded(ai, db, { forceRefresh: Boolean(session.refreshModels) }) } catch {}
		if (needsNetwork) yield progress(t(UI.refreshing_models), 0, { stop: 'hide' })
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
				let streamError = null
				const stream = await ai.streamText(modelInfo, apiMessages, {
					onError: (event) => {
						if (!streamError) streamError = event?.error ?? event
					},
					onFallback: ({ from, to, reason }) => {
						if (!streamError && reason) {
							streamError = new Error(`${from?.id}@${from?.provider}: ${reason} (fallback -> ${to?.id}@${to?.provider})`)
						}
					},
				})
				const start = Date.now()
				let tempAnswer = ''
				yield progress(t(UI.streaming), 0)
				try {
					for await (const delta of stream.textStream) {
						tempAnswer += delta
						yield progress(t(UI.streaming), tempAnswer.length)
					}
				} catch (/** @type {any} */ streamErr) {
					throw streamError || streamErr
				}
				if (streamError && !tempAnswer) throw streamError
				yield progress(t(UI.streaming_finished), 0, { stop: 'hide' })

				const elapsed = (Date.now() - start) / 1000
				tempAnswer = StrictBoundaryInterpreter.normalizeBoundaries(tempAnswer)
				await session._currentDb.saveFile('response.md', tempAnswer)
				const parsed = StrictBoundaryInterpreter.parse(tempAnswer)
				if (!parsed.isValid) throw new Error(`Format validation failed: ${parsed.error}`)

				const titleBlock = parsed.files.find((f) => f.filename === '@title')
				if (titleBlock) yield* emitTitleIfNew(session, ctx, titleBlock.content)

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
				const errorDisplay = formatProviderError(err, t)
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
	if (!ctx.seenCommands) ctx.seenCommands = new Set()
	if (Array.isArray(modifiedFiles) && modifiedFiles.length > 0) ctx.seenCommands.clear()
	const lsTargets = parsed.files
		.filter((f) => f.filename === '@ls')
		.flatMap((f) => String(f.content || '').split(/\r?\n/))
	let lsProcessed = false
	let hasAnswerOrError = false

	for (const file of parsed.files) {
		if (!file.filename?.startsWith('@') || file.filename === '@validate') continue
		if (file.filename === '@ls') {
			if (lsProcessed || !session.commandsRegistry.has('ls')) continue
			lsProcessed = true
			const grouped = deduplicateLsTargets(lsTargets)
			const fresh = grouped.filter((target) => !ctx.seenCommands.has(`ls:${target}`))
			if (fresh.length > 0) {
				for (const target of fresh) ctx.seenCommands.add(`ls:${target}`)
				const targetsText = fresh.join(', ')
				const LsCmd = session.commandsRegistry.get('ls')
				yield progress(t(UI.executing_command, { command: `@ls ${targetsText}` }), 0)
				const cmdResult = yield* new LsCmd(session, { filename: '@ls', content: fresh.join('\n') }).run()
				yield progress(t(UI.executing_command, { command: `@ls ${targetsText}` }), 0, { stop: 'hide' })
				agentCommandOutputs.push(cmdResult.data)
				yield progress(t(UI.command_succeeded, { output: `@ls ${targetsText}` }), 0, { stop: 'hide' })
			} else if (grouped.length > 0) {
				agentCommandOutputs.push(`---boundary:@ls---\nAlready executed without file changes: @ls ${grouped.join(', ')}\n---boundary---`)
			}
			continue
		}
		if (file.filename === '@title') { yield* emitTitleIfNew(session, ctx, file.content); continue }
		if (file.filename === '@error') {
			hasAnswerOrError = true
			const msg = String(file.content || '').trim() || 'Model reported an error'
			await session.logTrace({ type: 'model_error', message: msg }); yield show(msg, 'error'); continue
		}
		if (file.filename === '@answer') {
			hasAnswerOrError = true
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
			const targets = file.content.split('\n').map((x) => x.trim()).filter(Boolean).join(', ')
			if (ctx.seenCommands.has(cmdKey)) {
				agentCommandOutputs.push(`---boundary:@${commandAlias}---\nAlready executed without file changes: ${file.filename} ${targets}\n---boundary---`)
				continue
			}
			ctx.seenCommands.add(cmdKey)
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
			ctx.seenCommands.clear()
			const safeStdout = truncateOutput(out.stdout || '')
			const safeStderr = truncateOutput(out.stderr || '')
			await session.logTrace({ type: 'command', cmd: cmdText, code: out.code, output: safeStdout || safeStderr })
			yield show(out.code === 0 ? t(UI.command_succeeded, { output: safeStdout }) : t(UI.command_failed, { code: out.code, output: safeStderr || safeStdout }), out.code === 0 ? 'success' : 'error')
		}
	}

	if (agentCommandOutputs.length > 0) {
		ctx.agentIterations++
		if (ctx.agentIterations > 5) {
			yield show('Max agent command iterations reached. Terminating loop to prevent resource waste.', 'error')
			return result({ ok: false, error: 'max_agent_iterations_exceeded' })
		}
		session.input = agentCommandOutputs.map((out) => truncateOutput(out)).join('\n\n')
		ctx.singleShot = false
		yield progress('Agent commands output collected. Sending back to dialog loop.', 0, { stop: 'hide' })
		return false
	}
	const hasFiles = Array.isArray(modifiedFiles) && modifiedFiles.length > 0
	if (ctx.agentIterations > 0 && !hasAnswerOrError && !hasFiles) {
		ctx.agentIterations++
		if (ctx.agentIterations > 5) {
			yield show('Max agent command iterations reached. Terminating loop to prevent resource waste.', 'error')
			return result({ ok: false, error: 'max_agent_iterations_exceeded' })
		}
		yield show('Model returned no @answer or file changes after agent commands. Requesting @answer...', 'warn')
		session.input = 'You returned only @validate without @answer or file edits. Please provide @answer summarizing what was done or what to do next.'
		ctx.singleShot = false
		return false
	}
	return true
}
