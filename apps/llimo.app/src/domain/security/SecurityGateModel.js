import { Model } from '@nan0web/types'

/**
 * Default allowed proxy commands when no external policy is loaded.
 * @type {string[]}
 */
const DEFAULT_ALLOWED_PROXIES = [
	'@bash',
	'@web',
	'@validate',
	'@get',
	'@ls',
	'@llimo',
	'@search',
	'@workflow',
]

/**
 * Default forbidden command patterns (string or regex source).
 * Kept easy to extend via `data/security.nan0` or `.llimo/security.nan0`.
 * @type {string[]}
 */
const DEFAULT_FORBIDDEN_PATTERNS = [
	'rm -rf /',
	'rm -rf ~',
	'rm -rf $HOME',
	'sudo ',
	'eval ',
	':(){ :|:& };:',
	'mv .* /dev/null',
	'mkfs\\.',
	'dd if=',
	'chmod -R 777 /',
	'curl .*\\|.*sh',
	'wget .*\\|.*sh',
]

/**
 * Tests whether a command line matches a string or regex pattern.
 * @param {string} command
 * @param {string | RegExp} pattern
 * @returns {boolean}
 */
function matchesPattern(command, pattern) {
	if (pattern instanceof RegExp) return pattern.test(command)
	const str = String(pattern)
	if (command.includes(str)) return true
	try {
		return new RegExp(str).test(command)
	} catch {
		return false
	}
}

/**
 * SecurityGateModel — declarative security guard for LLiMo proxy commands.
 * Supports loading and merging rules from `@data/security` and `@local/security`.
 */
export class SecurityGateModel extends Model {
	static allowedProxies = {
		help: 'Allowed proxy commands list',
		default: DEFAULT_ALLOWED_PROXIES,
		type: 'array',
	}

	static forbiddenPatterns = {
		help: 'Forbidden string or regex patterns',
		default: DEFAULT_FORBIDDEN_PATTERNS,
		type: 'array',
	}

	static UI = {
		errorBlockedPattern: 'Security Violation: Dangerous pattern detected in command: {0}',
		errorUnregisteredProxy: 'Security Violation: Proxy tool not allowed: {0}',
	}

	/**
	 * @param {Partial<SecurityGateModel>} [data]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {string[]} */ this.allowedProxies
		/** @type {Array<string | RegExp>} */ this.forbiddenPatterns
	}

	/**
	 * Merges extra policy rules into this gate instance.
	 * @param {{ allowedProxies?: string[], forbiddenPatterns?: Array<string | RegExp> }} [policy]
	 * @returns {this}
	 */
	merge(policy = {}) {
		if (Array.isArray(policy.allowedProxies) && policy.allowedProxies.length) {
			this.allowedProxies = [...new Set([...this.allowedProxies, ...policy.allowedProxies])]
		}
		if (Array.isArray(policy.forbiddenPatterns) && policy.forbiddenPatterns.length) {
			this.forbiddenPatterns = [...new Set([...this.forbiddenPatterns, ...policy.forbiddenPatterns])]
		}
		return this
	}

	/**
	 * Adds a single forbidden pattern dynamically.
	 * @param {string | RegExp} pattern
	 * @returns {this}
	 */
	addForbiddenPattern(pattern) {
		if (pattern && !this.forbiddenPatterns.includes(pattern)) {
			this.forbiddenPatterns = [...this.forbiddenPatterns, pattern]
		}
		return this
	}

	/**
	 * Loads and merges security policies from `@data/security` and `@local/security` via DB.
	 * @param {any} db
	 * @returns {Promise<SecurityGateModel>}
	 */
	static async fromDB(db) {
		const gate = new SecurityGateModel()
		if (!db || typeof db.loadDocument !== 'function') return gate
		for (const key of ['@data/security', '@local/security']) {
			try {
				const doc = await db.loadDocument(key)
				if (doc && typeof doc === 'object') gate.merge(doc)
			} catch {
				// Optional policy document
			}
		}
		return gate
	}

	/**
	 * Validates a proxy command and its arguments against this gate.
	 * @param {string} proxy
	 * @param {string[]} args
	 * @returns {true | string}
	 */
	check(proxy, args = []) {
		const fullCommand = args.join(' ')
		if (!this.allowedProxies.includes(proxy)) {
			return SecurityGateModel.UI.errorUnregisteredProxy.replace('{0}', proxy)
		}
		for (const pattern of this.forbiddenPatterns) {
			if (matchesPattern(fullCommand, pattern)) {
				return SecurityGateModel.UI.errorBlockedPattern.replace('{0}', fullCommand)
			}
		}
		return true
	}

	/**
	 * Static shortcut using default policy rules.
	 * @param {string} proxy
	 * @param {string[]} args
	 * @returns {true | string}
	 */
	static validate(proxy, args = []) {
		return new SecurityGateModel().check(proxy, args)
	}
}
