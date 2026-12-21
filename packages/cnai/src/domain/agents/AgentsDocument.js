import { ModelAsApp } from '@nan0web/ui-cli'
import { Markdown, MDHeading1, MDHeading2 } from '@nan0web/markdown'
import { show, result } from '@nan0web/ui'
import { AgentsRule, AGENT_LAYERS, validateAgentLayer } from './AgentsRule.js'

/**
 * Formats a UI template string by replacing `{key}` placeholders.
 * @param {string} template Template string with placeholders
 * @param {Record<string, string | number>} [params] Values for substitution
 * @returns {string} Formatted message
 */
function formatTemplate(template, params = {}) {
	return String(template || '').replace(/\{(\w+)\}/g, (_, k) =>
		params[k] !== undefined ? String(params[k]) : `{${k}}`
	)
}

/**
 * Checks whether resolving a relative parent path escapes above the VFS root.
 * @param {string} baseDir Base directory path (e.g. '' or 'src/sub')
 * @param {string} parentRef Relative parent path (e.g. '../AGENTS.md')
 * @returns {boolean} True if parent traversal climbs above VFS root
 */
function escapesRoot(baseDir, parentRef) {
	const dir = baseDir === '.' ? '' : String(baseDir || '')
	let depth = dir
		.replace(/^\/+/, '')
		.split('/')
		.filter((s) => s && s !== '.').length
	const parentParts = String(parentRef || '')
		.replace(/^\/+/, '')
		.split('/')
		.filter((s) => s && s !== '.')
	for (const part of parentParts) {
		if (part === '..') {
			depth -= 1
			if (depth < 0) return true
		} else {
			depth += 1
		}
	}
	return false
}

/**
 * Parses heading text into clean title, normalized tags, key, role, and mode.
 * @param {string} rawHeading Raw H2 heading text
 * @returns {{ title: string, tags: string[], key: string, role: 'system' | 'user', mode: 'replace' | 'append' }} Parsed heading metadata
 */
function parseHeadingMeta(rawHeading) {
	const tokens = String(rawHeading || '')
		.trim()
		.split(/\s+/)
		.filter(Boolean)
	const titleParts = []
	/** @type {string[]} */
	const tags = []
	/** @type {'system' | 'user'} */
	let role = 'system'
	/** @type {'replace' | 'append'} */
	let mode = 'replace'

	for (const token of tokens) {
		if (!token.startsWith('#') || token.length <= 1) {
			titleParts.push(token)
			continue
		}
		let tag = token.slice(1).toLowerCase()
		if (tag.endsWith('+')) {
			mode = 'append'
			tag = tag.slice(0, -1)
		}
		if (!tag) continue
		if (tag === 'user' || tag === 'system') role = tag
		tags.push(tag)
	}
	const functional = tags.filter((t) => t !== 'user' && t !== 'system')
	return { title: titleParts.join(' '), tags, key: functional[0] || 'unknown', role, mode }
}

/**
 * Extracts AgentsRule entries from parsed markdown AST children (H2 sections).
 * @param {import('@nan0web/markdown').MDElement[]} elements Markdown AST elements
 * @param {string} source Source document path
 * @param {string} layer Hierarchy layer
 * @returns {AgentsRule[]} Parsed rules
 */
function extractRules(elements, source, layer) {
	/** @type {AgentsRule[]} */
	const rules = []
	/** @type {{ meta: ReturnType<typeof parseHeadingMeta>, body: any[] } | null} */
	let current = null

	const flush = () => {
		if (!current) return
		const content = current.body
			.map((el) => el.toString())
			.join('\n')
			.trim()
		rules.push(new AgentsRule({ ...current.meta, content, source, layer }))
		current = null
	}

	for (const el of elements || []) {
		if (el instanceof MDHeading2 || el.heading === 2) {
			flush()
			current = { meta: parseHeadingMeta(String(el.content || '')), body: [] }
		} else if (el instanceof MDHeading1 || el.heading === 1) {
			flush()
		} else if (current) {
			current.body.push(el)
		}
	}
	flush()
	return rules
}

/**
 * Formats an ordered list of AgentsRule items into a markdown prompt string.
 * @param {AgentsRule[]} rules Ordered list of rules
 * @returns {string} Combined markdown prompt
 */
function formatRules(rules) {
	return rules
		.map((r) => `## ${r.title}\n${r.content}`.trim())
		.filter(Boolean)
		.join('\n\n')
}

/**
 * Tracks a duplicate key occurrence within the same source document.
 * @param {Array<{ key: string, sources: string[] }>} duplicates Duplicate trace list
 * @param {string} key Rule key
 * @param {string} source Source path
 */
function recordDuplicate(duplicates, key, source) {
	const existing = duplicates.find((d) => d.key === key)
	if (existing) existing.sources.push(source)
	else duplicates.push({ key, sources: [source, source] })
}

/**
 * @typedef {Object} AgentsWarning
 * @property {string} path Document path containing the unresolved parent reference
 * @property {string} parent Relative parent path blocked by the VFS root boundary
 * @property {string} message Formatted warning message
 */

/**
 * @typedef {Object} AgentsTrace
 * @property {Array<{ path: string, layer: string, rulesCount: number }>} loaded Loaded layers
 * @property {string[]} added Added rule keys
 * @property {Array<{ key: string, sources: string[] }>} duplicates Duplicate rule keys
 * @property {Array<{ key: string, from: string, to: string }>} overridden Overridden rule keys
 * @property {Array<{ key: string, from: string, to: string }>} appended Appended rule keys
 * @property {Array<{ title: string, source: string }>} unknown Headings without tags
 * @property {string | null} unresolvedParent Parent path blocked by VFS root boundary
 * @property {AgentsWarning[]} warnings Boundary warnings collected during cascade
 */

/**
 * Applies a single rule onto the merged list and updates trace metadata.
 * @param {AgentsRule} rule Rule to apply
 * @param {AgentsRule[]} merged Current merged rules
 * @param {Map<string, string>} keySources Map of rule key to previous source
 * @param {Set<string>} seenInDoc Keys seen in the current layer
 * @param {AgentsTrace} trace Trace accumulator
 * @returns {AgentsRule[]} Updated merged rules
 */
function applyRule(rule, merged, keySources, seenInDoc, trace) {
	if (rule.key === 'unknown') {
		trace.unknown.push({ title: rule.title, source: rule.source })
		return [...merged, rule]
	}
	if (seenInDoc.has(rule.key)) {
		recordDuplicate(trace.duplicates, rule.key, rule.source)
		return merged
	}
	seenInDoc.add(rule.key)
	const prevSource = keySources.get(rule.key)
	keySources.set(rule.key, rule.source)
	if (!prevSource) {
		trace.added.push(rule.key)
		return [...merged, rule]
	}
	if (rule.mode === 'append') {
		trace.appended.push({ key: rule.key, from: prevSource, to: rule.source })
		const target = merged.find((r) => r.key === rule.key && r.role === rule.role)
		if (target) {
			target.content = `${target.content}\n\n${rule.content}`.trim()
			return merged
		}
		return [...merged, rule]
	}
	trace.overridden.push({ key: rule.key, from: prevSource, to: rule.source })
	return [...merged.filter((r) => r.key !== rule.key), rule]
}

/**
 * AgentsDocument — ModelAsApp for validating and composing cascading AGENTS.md rules.
 */
export class AgentsDocument extends ModelAsApp {
	static alias = 'agents'
	static UI = {
		title: 'AgentsDocument',
		icon: '📜',
		errorNoDb: 'Database ($db) is required for AgentsDocument',
		loadedLayer: 'Loaded {layer}: {path}',
		shortLayer: '{path} — {intent}',
		defaultLayer: 'layer',
		parentAboveRoot:
			'Parent AGENTS.md ({parent}) is above the current working root. Move up to apply the full cascade.',
		usageExamples: [
			'{cmd}                              — Compose AGENTS.md cascade from current directory',
			'{cmd} packages/cnai/AGENTS.md      — Compose cascade for a specific file',
			'{cmd} --short                      — Show only path and intent for each layer',
			'{cmd} --json                       — Output clean JSON without text or warnings in stdout',
			'{cmd} --short --json               — Output { layers, warnings } as clean JSON',
			'{cmd} --no-cascade                 — Parse only the target file without parent layers',
		],
	}

	static path = {
		help: 'Path to AGENTS.md file',
		type: 'string',
		default: 'AGENTS.md',
		positional: true,
	}
	static cascade = { help: 'Load parent AGENTS.md cascade', type: 'boolean', default: true }
	static short = {
		alias: 's',
		help: 'Show only path and intent for each layer',
		type: 'boolean',
		default: false,
	}
	static json = {
		help: 'Output results in JSON format without text noise',
		type: 'boolean',
		default: false,
	}
	static $schema = { help: 'Schema URI', type: 'string', default: '' }
	static fractal = { help: 'Fractal domain name', type: 'string', default: '' }
	static layer = {
		help: 'Hierarchy layer (L0..L4)',
		type: 'string',
		options: AGENT_LAYERS,
		validate: validateAgentLayer,
		default: '',
	}
	static locale = { help: 'Intent language locale', type: 'string', default: 'uk' }
	static parent = { help: 'Relative path to parent AGENTS.md', type: 'string', default: '' }
	static intent = { help: 'Document intent (defaults to first H1)', type: 'string', default: '' }
	static rules = { help: 'Parsed H2 rules', type: 'array', default: [] }

	/**
	 * Creates a new AgentsDocument instance.
	 * @param {Partial<AgentsDocument>} [data] Initial document data
	 * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options] Model options
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string} Path to AGENTS.md file */ this.path
		/** @type {boolean} Whether to follow parent cascade */ this.cascade
		/** @type {boolean} Show only path and intent for each layer */ this.short
		/** @type {boolean} Output results in JSON format without text noise */ this.json
		/** @type {string} Schema URI */ this.$schema
		/** @type {string} Fractal domain name */ this.fractal
		/** @type {string} Hierarchy layer identifier (L0..L4) */ this.layer
		/** @type {string} Intent language locale */ this.locale
		/** @type {string} Relative path to parent AGENTS.md */ this.parent
		/** @type {string} Document intent (defaults to first H1) */ this.intent
		/** @type {AgentsRule[]} Parsed H2 rules */ this.rules
	}

	/**
	 * Parses raw AGENTS.md content via @nan0web/markdown (zero regex frontmatter).
	 * @param {string} raw Raw markdown text
	 * @param {string} [docPath='AGENTS.md'] Logical document path
	 * @returns {AgentsDocument} Parsed document model
	 */
	static parse(raw, docPath = 'AGENTS.md') {
		const md = new Markdown(String(raw || ''))
		const vars = md.vars || {}
		const firstH1 = (md.document?.children || []).find(
			(el) => el instanceof MDHeading1 || el.heading === 1
		)
		const intent = String(vars.intent || firstH1?.content || '').trim()
		const layer = String(vars.layer || '')
		const rules = extractRules(md.document?.children || [], docPath, layer)
		return new AgentsDocument({ ...vars, intent, layer, path: docPath, rules })
	}

	/**
	 * Composes ordered layers (L0 -> leaf), splitting system/user prompts and building trace.
	 * @param {AgentsDocument[]} layers Ordered layer documents
	 * @param {{ unresolvedParent?: string | null, warnings?: AgentsWarning[] }} [meta] Optional cascade metadata
	 * @returns {{ system: string, user: string, rules: AgentsRule[], trace: AgentsTrace }} Composed output
	 */
	static compose(layers, meta = {}) {
		/** @type {AgentsTrace} */
		const trace = {
			loaded: [],
			added: [],
			duplicates: [],
			overridden: [],
			appended: [],
			unknown: [],
			unresolvedParent: meta.unresolvedParent || null,
			warnings: Array.isArray(meta.warnings) ? meta.warnings : [],
		}
		/** @type {AgentsRule[]} */
		let merged = []
		/** @type {Map<string, string>} */
		const keySources = new Map()

		for (const doc of layers) {
			const rules = Array.isArray(doc.rules) ? doc.rules : []
			trace.loaded.push({ path: doc.path, layer: doc.layer, rulesCount: rules.length })
			const seenInDoc = new Set()
			for (const rule of rules) {
				merged = applyRule(rule, merged, keySources, seenInDoc, trace)
			}
		}
		return {
			system: formatRules(merged.filter((r) => r.role === 'system')),
			user: formatRules(merged.filter((r) => r.role === 'user')),
			rules: merged,
			trace,
		}
	}

	/**
	 * Streams loaded documents (L0 -> leaf) via show() and yields composed result with trace.
	 * @returns {AsyncGenerator<any, any, any>} Intent stream
	 */
	async *run() {
		if (!this.$db) {
			yield show(AgentsDocument.UI.errorNoDb, 'error')
			return
		}
		/** @type {AgentsDocument[]} */
		const chain = []
		/** @type {AgentsWarning[]} */
		const warnings = []
		/** @type {string | null} */
		let unresolvedParent = null
		let currentPath = this.path || 'AGENTS.md'
		const visited = new Set()

		while (currentPath && !visited.has(currentPath)) {
			visited.add(currentPath)
			const raw = await this.$db.loadDocumentAs('.txt', currentPath).catch(() => null)
			if (typeof raw !== 'string') break
			const parsed = AgentsDocument.parse(raw, currentPath)
			chain.unshift(parsed)
			if (!this.cascade || !parsed.parent) break
			const dir = this.$db.dirname(currentPath)
			if (escapesRoot(dir, parsed.parent)) {
				unresolvedParent = parsed.parent
				const message = formatTemplate(AgentsDocument.UI.parentAboveRoot, {
					parent: parsed.parent,
				})
				warnings.push({ path: currentPath, parent: parsed.parent, message })
				if (!this.json) {
					yield show(message, 'warn')
				}
				break
			}
			currentPath = this.$db.normalize(dir === '.' ? '' : dir, parsed.parent)
		}

		if (this.json) {
			if (this.short) {
				const layers = chain.map((doc) => ({ path: doc.path, intent: doc.intent }))
				yield result({ layers, warnings }, true)
				return
			}
			yield result(AgentsDocument.compose(chain, { unresolvedParent, warnings }), true)
			return
		}

		if (this.short) {
			for (const doc of chain) {
				const msg = formatTemplate(AgentsDocument.UI.shortLayer, {
					path: doc.path,
					intent: doc.intent,
				})
				yield show(msg, 'info')
			}
			return
		}

		for (const doc of chain) {
			const msg = formatTemplate(AgentsDocument.UI.loadedLayer, {
				layer: doc.layer || AgentsDocument.UI.defaultLayer,
				path: doc.path,
			})
			yield show(msg, 'info')
		}

		const composed = AgentsDocument.compose(chain, { unresolvedParent, warnings })
		if (this._?.adapter?.constructor?.name === 'CLiInputAdapter') {
			const body = [composed.system, composed.user].filter(Boolean).join('\n\n')
			if (body) {
				yield show(body, 'info', /** @type {any} */ ({ format: 'markdown', raw: true }))
			}
			return
		}
		yield result(composed, true)
	}
}
