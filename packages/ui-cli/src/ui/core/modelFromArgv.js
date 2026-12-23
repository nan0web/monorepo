import { parseArgs } from 'node:util'
import { resolvePositionalArgs } from '@nan0web/ui'
import { Model, getMetadata } from '@nan0web/types'

/**
 * Creates a Model instance from CLI argv by auto-generating parseArgs config
 * from the Model's static field descriptors.
 *
 * @template {typeof Model} T
 * @param {T} ModelClass - Model class with static field descriptors.
 * @param {string[]} argv - Raw CLI arguments (typically process.argv.slice(2)).
 * @param {Object} [appOptions={}] - Options object to inject into the Model.
 * @returns {InstanceType<T>} A fully resolved Model instance.
 */
export function modelFromArgv(ModelClass, argv = [], appOptions = {}) {
	/** @type {import('node:util').ParseArgsConfig['options']} */
	const options = {}
	/** @type {Record<string, string>} */
	const aliasToKey = {}

	const toKebab = (str) => str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()

	const extract = (TargetClass) => {
		const metadata = getMetadata(TargetClass)
		for (const [key, descriptor] of Object.entries(metadata)) {
			if (Array.isArray(descriptor.options)) {
				descriptor.options.forEach((C) => typeof C === 'function' && extract(C))
			} else if (Array.isArray(descriptor.type)) {
				descriptor.type.forEach((C) => typeof C === 'function' && extract(C))
			}

			if (!descriptor.help && descriptor.default === undefined) continue
			if (['args', 'UI', 'help'].includes(key)) continue

			/** @type {"boolean" | "string"} */
			const parseType =
				descriptor.type === 'boolean' || typeof descriptor.default === 'boolean'
					? 'boolean'
					: 'string'

			const opt = { type: parseType }
			if (
				descriptor.alias &&
				typeof descriptor.alias === 'string' &&
				descriptor.alias.length === 1
			) {
				opt.short = descriptor.alias
			}
			options[key] = opt

			const kebab = toKebab(key)
			if (kebab !== key && !options[kebab]) {
				options[kebab] = { type: parseType }
				aliasToKey[kebab] = key
			}
			if (
				descriptor.alias &&
				typeof descriptor.alias === 'string' &&
				descriptor.alias.length > 1 &&
				!options[descriptor.alias]
			) {
				options[descriptor.alias] = { type: parseType }
				aliasToKey[descriptor.alias] = key
			}
		}
	}

	extract(ModelClass)

	const normalizedArgv = []
	/** @type {Record<string, boolean>} */
	const booleanOverrides = {}
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i]
		if (arg.startsWith('--no-') && !arg.includes('=')) {
			const rawName = arg.slice(2)
			const targetName = arg.slice(5)
			if (options[rawName]?.type === 'boolean') {
				booleanOverrides[aliasToKey[rawName] || rawName] = true
				continue
			}
			if (options[targetName]?.type === 'boolean') {
				booleanOverrides[aliasToKey[targetName] || targetName] = false
				continue
			}
		} else if (arg.startsWith('--') && arg.includes('=')) {
			const eqIdx = arg.indexOf('=')
			const name = arg.slice(2, eqIdx)
			if (options[name]?.type === 'boolean') {
				const rawVal = arg.slice(eqIdx + 1)
				booleanOverrides[aliasToKey[name] || name] = rawVal !== 'false' && rawVal !== '0'
				continue
			}
		} else if (arg.startsWith('--') && !arg.includes('=')) {
			const name = arg.slice(2)
			const opt = options[name]
			if (opt?.type === 'boolean') {
				booleanOverrides[aliasToKey[name] || name] = true
				continue
			}
			if (opt?.type === 'string' && argv[i + 1]?.startsWith('-')) {
				normalizedArgv.push(`${arg}=true`)
				continue
			}
		}
		normalizedArgv.push(arg)
	}

	const { positionals, values } = parseArgs({
		args: normalizedArgv,
		options,
		allowPositionals: true,
		strict: false,
	})

	for (const [alias, key] of Object.entries(aliasToKey)) {
		if (values[alias] !== undefined && values[key] === undefined) {
			values[key] = values[alias]
		}
	}
	Object.assign(values, booleanOverrides)

	const data = resolvePositionalArgs(/** @type {any} */ (ModelClass), positionals, values)
	data._argv = argv
	// @ts-ignore
	return /** @type {InstanceType<T>} */ (new ModelClass(data, appOptions))
}
