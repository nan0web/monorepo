import { show } from '@nan0web/ui'

import { DomainAuditor } from '../DomainAuditor.js'

export class JsDomainAuditor extends DomainAuditor {
	/**
	 * Checks constructor JSDoc for Partial<...> on data and ModelOptions / ModelAsAppOptions.
	 * @param {string} classBody
	 * @param {RegExpExecArray | null} ctorMatch
	 * @param {string} className
	 * @param {string} file
	 * @param {import('@nan0web/i18n').TFunction} t
	 * @returns {{ level: 'error' | 'warn', message: string } | null}
	 */
	_checkModelOptionsJsDoc(classBody, ctorMatch, className, file, t) {
		if (!ctorMatch) return null
		const ruleLevel =
			/** @type {any} */ (this._).config?.rules?.missing_model_options_jsdoc ?? 'warn'
		if (ruleLevel === 'off' || ruleLevel === false) return null

		const beforeCtor = classBody.slice(0, ctorMatch.index)
		const jsdocMatch = /\/\*\*([\s\S]*?)\*\/\s*$/.exec(beforeCtor)
		const jsdoc = jsdocMatch ? jsdocMatch[1] : ''
		const hasPartialOptions =
			/@param\s+\{[^}]*\bPartial<[^>]*Model(?:AsApp)?Options[^>]*>[^}]*\}\s+\[?options\b/.test(
				jsdoc
			)
		const hasDataParam = /\bdata\b/.test(ctorMatch[0].split('{')[0])
		const hasPartialData =
			!hasDataParam || /@param\s+\{[^}]*\bPartial<[^>]+>[^}]*\}\s+\[?data\b/.test(jsdoc)

		if (hasPartialOptions && hasPartialData) return null

		const message =
			t(DomainAuditor.UI.missing_model_options_jsdoc, { file, className }) ||
			`Missing or invalid constructor options JSDoc in ${file} (${className}).`
		return { level: ruleLevel === 'error' ? 'error' : 'warn', message }
	}

	/**
	 * Checks constructor field JSDoc, hardcoded initialization, and this._ duplication.
	 * @param {string} classBody
	 * @param {string} ctorBody
	 * @param {string[]} staticFields
	 * @param {string} className
	 * @param {string} file
	 * @param {import('@nan0web/i18n').TFunction} t
	 * @returns {Array<{ level: 'error' | 'warn', check: string, field: string, error: string }>}
	 */
	_checkConstructorFields(classBody, ctorBody, staticFields, className, file, t) {
		const findings = []
		const rules = /** @type {any} */ (this._).config?.rules || {}
		const hasSuper = /\bsuper\s*\(/.test(ctorBody)
		const seenFields = new Set()

		const declRegex =
			/(?:^|\n|;)\s*(?:\/\*\*([\s\S]*?)\*\/\s*)?this\.([a-zA-Z0-9_$]+)(?=\s*(?:;|=|\n|$))/g
		let m
		while ((m = declRegex.exec(ctorBody)) !== null) {
			const [, jsdoc = '', fieldName] = m
			if (fieldName === '_' || seenFields.has(fieldName)) continue
			seenFields.add(fieldName)
			const typeMatch = /@type\s*\{[^}]+\}([^\n*]*)/.exec(jsdoc)
			if (typeMatch && !typeMatch[1].trim()) {
				const level = rules.missing_field_description === 'error' ? 'error' : 'warn'
				findings.push({
					level,
					check: 'missing_field_description',
					field: fieldName,
					error: `Missing JSDoc description after @type for 'this.${fieldName}' in ${file} (${className})`,
				})
			}
		}

		for (const fieldName of staticFields) {
			this._checkStaticFieldInCtor(
				classBody,
				ctorBody,
				fieldName,
				hasSuper,
				rules,
				className,
				file,
				t,
				findings
			)
		}
		return findings
	}

	/**
	 * Validates a single static schema field inside constructor.
	 * @param {string} classBody
	 * @param {string} ctorBody
	 * @param {string} fieldName
	 * @param {boolean} hasSuper
	 * @param {Record<string, any>} rules
	 * @param {string} className
	 * @param {string} file
	 * @param {import('@nan0web/i18n').TFunction} t
	 * @param {Array<{ level: 'error' | 'warn', check: string, field: string, error: string }>} findings
	 */
	_checkStaticFieldInCtor(
		classBody,
		ctorBody,
		fieldName,
		hasSuper,
		rules,
		className,
		file,
		t,
		findings
	) {
		const hasCtorDecl = new RegExp(
			`/\\*\\*[\\s\\S]*?@type[\\s\\S]*?\\*/\\s*this\\.${fieldName}\\b`
		).test(ctorBody)
		if (!hasCtorDecl) {
			findings.push({
				level: 'error',
				check: 'missing_constructor_field',
				field: fieldName,
				error: `Missing constructor declaration or JSDoc @type for static schema field '${fieldName}' in ${file} (${className})`,
			})
		}

		if (hasSuper && rules.hardcoded_field_init !== 'off' && rules.hardcoded_field_init !== false) {
			const assignMatch = new RegExp(`this\\.${fieldName}\\s*=\\s*([^;\\n]+)`).exec(ctorBody)
			if (assignMatch) {
				const rhs = assignMatch[1].trim()
				const isDataCopy = new RegExp(
					`^(?:data\\.${fieldName}|Boolean\\(data\\.${fieldName}|String\\(data\\.${fieldName})`
				).test(rhs)
				const isSelfClone = new RegExp(`\\bthis\\.${fieldName}\\b`).test(rhs)
				if (isDataCopy) {
					const staticDeclRegex = new RegExp(
						`static\\s+${fieldName}\\s*=\\s*(\\{[\\s\\S]*?\\n\\s*\\}|[^;\\n]+)`
					)
					const declMatch = staticDeclRegex.exec(classBody)
					let helpDesc = ''
					if (declMatch) {
						const helpMatch = /help\s*:\s*['"`]([^'"`]+)['"`]/.exec(declMatch[1])
						if (helpMatch?.[1]) helpDesc = ` ${helpMatch[1]}`
					}
					findings.push({
						level: 'warn',
						check: 'redundant_field_assignment',
						field: fieldName,
						error: `Notice (Smell): redundant manual assignment 'this.${fieldName} = ${rhs}' in ${file} (${className}). Field is automatically initialized by super(data, options). Consider using '/** @type {...}${helpDesc} */ this.${fieldName}' unless specific preprocessing is required.`,
					})
				} else if (!isSelfClone) {
					findings.push({
						level: rules.hardcoded_field_init === 'warn' ? 'warn' : 'error',
						check: 'hardcoded_field_init',
						field: fieldName,
						error:
							t(DomainAuditor.UI.hardcoded_field_init, { field: fieldName, file, className }) ||
							`Hardcoded initialization 'this.${fieldName} = ...' in ${file} (${className}).`,
					})
				}
			}
		}

		if (rules.duplicate_underscore_field !== 'off' && rules.duplicate_underscore_field !== false) {
			if (new RegExp(`this\\._\\.${fieldName}\\b`).test(ctorBody)) {
				findings.push({
					level: rules.duplicate_underscore_field === 'warn' ? 'warn' : 'error',
					check: 'duplicate_underscore_field',
					field: fieldName,
					error:
						t(DomainAuditor.UI.duplicate_underscore_field, { field: fieldName, file, className }) ||
						`Duplicate schema field 'this._.${fieldName}' in ${file} (${className}).`,
				})
			}
		}
	}

	/**
	 * @param {string} dir
	 * @param {string[]} [collected]
	 * @returns {Promise<string[]>}
	 */
	async _collectJsFiles(dir, collected = []) {
		if (!this._.db) throw new Error('DB not found in context')
		try {
			for await (const entry of this._.db.readDir(dir, { depth: 0, includeDirs: true })) {
				if (entry.name.startsWith('.')) continue
				if (entry.name === 'node_modules') continue

				if (entry.isDirectory) {
					await this._collectJsFiles(entry.path, collected)
				} else if (entry.isFile) {
					if (
						entry.name.endsWith('.js') &&
						!entry.name.endsWith('.test.js') &&
						!entry.name.endsWith('.md.js') &&
						!entry.name.endsWith('.spec.js') &&
						!entry.name.endsWith('.story.js')
					) {
						collected.push(entry.path)
					}
				}
			}
		} catch {}
		return collected
	}

	/**
	 * @param {import('../DomainAuditor.js').DomainError[]} errors
	 * @param {import('@nan0web/i18n').TFunction} t
	 */
	async *checkPlatformDomain(errors, t) {
		if (!this._.db) throw new Error('DB not found in context')
		const srcDir = this._.db.resolveSync(this.dir, 'src')
		const domainDir = this._.db.resolveSync(this.dir, 'src/domain')

		const hasSrc = await this._.db.statDocument(srcDir).catch(() => null)
		if (
			!hasSrc ||
			(hasSrc.isDirectory !== true &&
				typeof hasSrc.isDirectory !== 'function' &&
				hasSrc.size === undefined)
		) {
			return { domain: { violations: [] } }
		}

		const allFiles = await this._collectJsFiles(srcDir)
		const pkgPath = this._.db.resolveSync(this.dir, 'package.json')
		const pkg = await this._.db.loadDocument(pkgPath).catch(() => null)
		const isI18nPkg = pkg?.name === '@nan0web/i18n'
		let uiFile = ''

		for (const file of allFiles) {
			const normalizedFile = file.replace(/\\/g, '/')
			if (
				!isI18nPkg &&
				(normalizedFile.includes('/src/i18n/') ||
					normalizedFile.startsWith('src/i18n/') ||
					normalizedFile.includes('/src/locales/') ||
					normalizedFile.startsWith('src/locales/'))
			) {
				const error = t(DomainAuditor.UI.bespoke_i18n_dir, { file })
				errors.push({ file, error, check: 'bespoke_i18n_dir' })
				yield show(error, 'error')
			}
			const isDomain =
				normalizedFile.includes('/src/domain/') ||
				normalizedFile.startsWith('src/domain/') ||
				normalizedFile.endsWith('/src/domain')

			const val = await this._.db.loadDocument(file).catch(() => '')
			const content = typeof val === 'string' ? val : val && val.toString ? val.toString() : ''
			if (
				!uiFile &&
				(/\bextends\s+ModelAsApp\b/.test(content) || /\bstatic\s+UI\s*=/.test(content))
			) {
				uiFile = file
			}
			const lines = content.split('\n')

			// Parse classes in file for Model-as-Schema validation
			const classRegex = /class\s+([A-Za-z0-9_$]+)(?:\s+extends\s+([A-Za-z0-9_$.]+))?\s*\{/g
			let classMatch
			while ((classMatch = classRegex.exec(content)) !== null) {
				const className = classMatch[1]
				const extendsClause = classMatch[2] || ''
				const classStartIndex = classMatch.index

				// Find class matching closing brace or limit to class scope
				let depth = 0
				let classEndIndex = content.length
				for (let idx = content.indexOf('{', classStartIndex); idx < content.length; idx++) {
					if (content[idx] === '{') depth++
					else if (content[idx] === '}') {
						depth--
						if (depth === 0) {
							classEndIndex = idx
							break
						}
					}
				}

				const classBody = content.slice(classStartIndex, classEndIndex)

				// Only check classes that extend Model or are in domain
				const isModelClass = extendsClause.includes('Model') || className.endsWith('Model')

				if (isModelClass) {
					// Extract constructor body
					const ctorMatch = /constructor\s*\([^)]*\)\s*\{([\s\S]*?)(?:\n[\t ]*\})/.exec(classBody)
					const ctorBody = ctorMatch ? ctorMatch[1] : ''

					const jsdocCheck = this._checkModelOptionsJsDoc(classBody, ctorMatch, className, file, t)
					if (jsdocCheck) {
						if (jsdocCheck.level === 'error') {
							errors.push({ file, error: jsdocCheck.message, check: 'missing_model_options_jsdoc' })
						}
						yield show(jsdocCheck.message, jsdocCheck.level)
					}

					// Collect static field declarations
					const staticFieldRegex = /^\s*static\s+([a-zA-Z0-9_$]+)\s*=/gm
					const staticFields = []
					let sfMatch
					while ((sfMatch = staticFieldRegex.exec(classBody)) !== null) {
						const fieldName = sfMatch[1]
						if (fieldName.startsWith('$') || /^[A-Z]/.test(fieldName) || fieldName === 'alias') {
							continue
						}
						staticFields.push(fieldName)
					}

					if (!ctorMatch && staticFields.length > 0) {
						for (const fieldName of staticFields) {
							const error = `Missing constructor in Model class '${className}' in ${file}`
							errors.push({ file, field: fieldName, error, check: 'missing_constructor' })
							yield show(error, 'error')
						}
					} else if (ctorMatch) {
						const findings = this._checkConstructorFields(
							classBody,
							ctorBody,
							staticFields,
							className,
							file,
							t
						)
						for (const f of findings) {
							if (f.level === 'error') {
								errors.push({ file, field: f.field, error: f.error, check: f.check })
							}
							yield show(f.error, f.level)
						}
					}
				}
			}

			for (let i = 0; i < lines.length; i++) {
				const line = lines[i]

				const isAppCommand =
					normalizedFile.includes('/src/app/') || normalizedFile.startsWith('src/app/')
				if (!isDomain && !isAppCommand && /extends\s+Model\b/.test(line)) {
					const error = t(DomainAuditor.UI.violation_found, { file })
					errors.push({ file, error, check: 'model_location' })
					yield show(error, 'error')
					break
				}

				if (isDomain) {
					if (/import\s+.*from\s+['"](node:fs|fs|node:fs\/promises)['"]/.test(line)) {
						const error = t(DomainAuditor.UI.raw_fs_found, { file, line: i + 1 })
						errors.push({ file, line: i + 1, error, check: 'raw_fs' })
						yield show(error, 'error')
					}
					if (
						/import\s+.*from\s+['"](node:path|path|node:path\/posix|node:path\/win32)['"]/.test(
							line
						)
					) {
						const error = t(DomainAuditor.UI.raw_path_found, { file, line: i + 1 })
						errors.push({ file, line: i + 1, error, check: 'raw_path' })
						yield show(error, 'error')
					}

					if (
						/(?:from|import\s*\()\s*['"](node:child_process|child_process|node:os|node:http|node:https|node:net|node:worker_threads)['"]/.test(
							line
						)
					) {
						const error = `Platform import in domain ${file}:${i + 1}. Move to src/ports/ and inject via options.`
						errors.push({
							file,
							line: i + 1,
							error,
							check: 'platform_import',
							suggestion: 'Move platform-specific import to src/ports/',
						})
						yield show(error, 'error')
					}

					// Architectural smell: passing explicit file extensions to saveDocument / loadDocument
					const dbCallMatch =
						/(?:this\.\$db|\bdb)\.(saveDocument|loadDocument)\s*\(\s*([^,\)]+)/.exec(line)
					if (dbCallMatch) {
						const method = dbCallMatch[1]
						const targetArg = dbCallMatch[2].trim()
						if (
							/\.(nan0|yaml|yml|json)['"]\s*$/.test(targetArg) ||
							/['"][^'"]+\.(nan0|yaml|yml|json)['"]/.test(targetArg)
						) {
							const error = t(DomainAuditor.UI.explicit_extension_found, {
								method,
								path: targetArg,
								file,
								line: i + 1,
							})
							errors.push({ file, line: i + 1, error, check: 'explicit_db_extension' })
							yield show(error, 'warn')
						}
					}
				}

				if (/^\t[a-zA-Z_$][a-zA-Z0-9_$]* = /.test(line)) {
					const context = lines.slice(Math.max(0, i - 20), i).join('\n')
					if (/\bclass\b/.test(context) && !/\bconstructor\b/.test(context)) {
						const error = t(DomainAuditor.UI.class_field_found, { file, line: i + 1 })
						errors.push({ file, error, check: 'class_field' })
						yield show(error, 'error')
					}
				}

				// Performance smell: regex replace inside streaming loop / map
				if (
					/(\.map|\.forEach|\.filter)\s*\([^)]*=>[^)]*\.replace\s*\(\s*\/[^^]/i.test(line) ||
					/(\.map|\.forEach|\.filter)\s*\([^)]*=>[^)]*\.replace\s*\(\s*\/\^/i.test(line)
				) {
					const error = `Performance smell: RegExp replace inside loop/map in ${file}:${i + 1}. Use startsWith/slice instead.`
					errors.push({ file, error, check: 'regex_in_loop' })
					yield show(error, 'warn')
				}

				if (!isI18nPkg && /\b(locale|lang|loc)\s*===\s*['"][a-z]{2}['"]\s*\?/.test(line)) {
					const error = t(DomainAuditor.UI.locale_branching_found, { file, line: i + 1 })
					errors.push({ file, line: i + 1, error, check: 'locale_branching_found' })
					yield show(error, 'error')
				}
			}
		}

		if (uiFile && pkg && !isI18nPkg && !this.config?.skip?.i18n) {
			const genI18n = this._checkPackageI18n(pkg, uiFile, errors, t)
			while (true) {
				const step = await genI18n.next()
				if (step.done) break
				yield step.value
			}
		}

		if (errors.length === 0) {
			yield show(t(DomainAuditor.UI.domain_ok, {}), 'success')
		}

		return {
			domain: { violations: [...errors] },
		}
	}

	/**
	 * Verifies that packages with ModelAsApp / static UI declare @nan0web/i18n and data/_/t.
	 * @param {Record<string, any>} pkg
	 * @param {string} uiFile
	 * @param {import('./DomainAuditor.js').DomainError[]} errors
	 * @param {import('@nan0web/i18n').TFunction} t
	 * @returns {AsyncGenerator<import('@nan0web/ui').Intent, void, any>}
	 */
	async *_checkPackageI18n(pkg, uiFile, errors, t) {
		const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) }
		if (!deps['@nan0web/i18n']) {
			const error = t(DomainAuditor.UI.missing_i18n_dep, {})
			errors.push({ file: 'package.json', error, check: 'missing_i18n_dep' })
			yield show(error, 'error')
		}
		const candidates = ['data/_/t', 'data/uk/_/t', 'data/en/_/t', 'data/uk/t', 'data/en/t']
		let hasDataT = false
		for (const rel of candidates) {
			const p = this._.db.resolveSync(this.dir, rel)
			const doc = await this._.db.loadDocument(p).catch(() => null)
			if (doc && typeof doc === 'object') {
				hasDataT = true
				break
			}
		}
		if (!hasDataT) {
			const error = t(DomainAuditor.UI.missing_i18n_data, { file: uiFile })
			errors.push({ file: 'data/_/t', error, check: 'missing_i18n_data' })
			yield show(error, 'error')
		}
	}
}
