import ts from 'typescript'
import { Model, NaN0 } from '@nan0web/types'

/**
 * @typedef {Object} MemberInfo
 * @property {string} name
 * @property {string} [type]
 * @property {string} [returnType]
 * @property {string[]} [parameters]
 * @property {boolean} [isAsync]
 * @property {boolean} [isStatic]
 * @property {string} [description]
 * @property {Record<string, any>} [schema]
 * @property {any} [value]
 */

/**
 * @typedef {Object} ClassContract
 * @property {string} name
 * @property {string} [description]
 * @property {MemberInfo[]} [fields]
 * @property {MemberInfo[]} [methods]
 */

/**
 * FastApiDiscovery — High-speed AST extraction of class declarations, fields, and method contracts.
 */
export class FastApiDiscovery extends Model {
	/**
	 * @param {Partial<FastApiDiscovery>} [data={}]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {import('@nan0web/db').DB} Injected DB */
		this.$db = options.db || data.db
	}

	/**
	 * Extracts JSDoc comment text from an AST node.
	 * @param {ts.Node} node
	 * @returns {string}
	 * @private
	 */
	_getJsDocComment(node) {
		const jsDoc = /** @type {any} */ (node).jsDoc
		if (!Array.isArray(jsDoc) || jsDoc.length === 0) return ''
		return jsDoc
			.map((doc) => {
				if (typeof doc.comment === 'string') return doc.comment
				if (Array.isArray(doc.comment)) return doc.comment.map((c) => c.text).join('')
				return ''
			})
			.filter(Boolean)
			.join('\n')
			.trim()
	}

	/**
	 * Extracts a literal or shallow object/array value from an AST initializer.
	 * @param {ts.Expression} node
	 * @param {ts.SourceFile} sourceFile
	 * @returns {any}
	 * @private
	 */
	_extractValue(node, sourceFile) {
		if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
			return node.text
		}
		if (ts.isNumericLiteral(node)) return Number(node.text)
		if (node.kind === ts.SyntaxKind.TrueKeyword) return true
		if (node.kind === ts.SyntaxKind.FalseKeyword) return false
		if (ts.isArrayLiteralExpression(node)) {
			return node.elements.map((el) => this._extractValue(el, sourceFile))
		}
		if (ts.isObjectLiteralExpression(node)) {
			/** @type {Record<string, any>} */
			const obj = {}
			for (const prop of node.properties) {
				if (ts.isPropertyAssignment(prop) && prop.name && prop.initializer) {
					const pName = prop.name.getText(sourceFile).replace(/^['"]|['"]$/g, '')
					obj[pName] = this._extractValue(prop.initializer, sourceFile)
				}
			}
			return obj
		}
		return node.getText(sourceFile).replace(/^['"]|['"]$/g, '')
	}

	/**
	 * Extracts fields and methods from a ClassDeclaration AST node.
	 * @param {ts.ClassDeclaration} statement
	 * @param {ts.SourceFile} sourceFile
	 * @param {boolean} includeValues
	 * @returns {{ rawFields: MemberInfo[], rawMethods: MemberInfo[] }}
	 * @private
	 */
	_extractClassMembers(statement, sourceFile, includeValues) {
		/** @type {MemberInfo[]} */ const rawFields = []
		/** @type {MemberInfo[]} */ const rawMethods = []
		for (const member of statement.members) {
			const mods = member.modifiers || []
			const isStatic = mods.some((m) => m.kind === ts.SyntaxKind.StaticKeyword)
			const isAsync = mods.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword)
			const description = this._getJsDocComment(member) || undefined
			if (ts.isPropertyDeclaration(member) && member.name) {
				const name = member.name.getText(sourceFile)
				const type = member.type ? member.type.getText(sourceFile) : undefined
				let schema
				let value
				if (member.initializer) {
					if (ts.isObjectLiteralExpression(member.initializer)) {
						schema = this._extractValue(member.initializer, sourceFile)
					} else if (includeValues) {
						value = this._extractValue(member.initializer, sourceFile)
					}
				}
				rawFields.push({ name, type, isStatic, isAsync, description, schema, value })
			} else if (ts.isMethodDeclaration(member) && member.name) {
				rawMethods.push({
					name: member.name.getText(sourceFile),
					returnType: member.type ? member.type.getText(sourceFile) : 'void',
					parameters: member.parameters.map((p) => p.getText(sourceFile)),
					isStatic,
					isAsync,
					description,
				})
			}
		}
		return { rawFields, rawMethods }
	}

	/**
	 * Extracts API contract from TypeScript/JavaScript source string.
	 * @param {string} source
	 * @param {Object} [options]
	 * @param {string} [options.fileName]
	 * @param {string} [options.level] 'classes' | 'methods' | 'fields' | 'all'
	 * @param {string} [options.only] 'static' | 'async' | 'methods' | 'fields'
	 * @param {number} [options.depth] 0=classes, 1=signatures, 2=values
	 * @param {boolean} [options.includeValues]
	 * @param {boolean} [options.includeDeps]
	 * @returns {{ exports: Record<string, ClassContract>, deps?: string[], constants?: Record<string, any> }}
	 */
	extractFromSource(source, options = {}) {
		const fileName = options.fileName || 'source.d.ts'
		const sourceFile = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
		const depth = options.depth !== undefined ? Number(options.depth) : 1
		const level = options.level || (depth === 0 ? 'classes' : 'all')
		const only = options.only || null
		const includeDeps = Boolean(options.includeDeps)
		const includeValues =
			options.includeValues !== undefined ? Boolean(options.includeValues) : depth >= 2

		/** @type {Record<string, ClassContract>} */ const exports = {}
		/** @type {string[]} */ const deps = []
		/** @type {Record<string, any>} */ const constants = {}

		for (const statement of sourceFile.statements) {
			if (
				includeDeps &&
				ts.isImportDeclaration(statement) &&
				ts.isStringLiteral(statement.moduleSpecifier)
			) {
				deps.push(statement.moduleSpecifier.text)
			}
			if (includeValues && ts.isVariableStatement(statement)) {
				for (const decl of statement.declarationList.declarations) {
					if (ts.isIdentifier(decl.name) && decl.initializer) {
						constants[decl.name.text] = this._extractValue(decl.initializer, sourceFile)
					}
				}
			}
			if (ts.isClassDeclaration(statement) && statement.name) {
				const className = statement.name.text
				const { rawFields, rawMethods } = this._extractClassMembers(
					statement,
					sourceFile,
					includeValues
				)
				const { fields, methods } = this._filterMembers(rawFields, rawMethods, only)
				/** @type {ClassContract} */
				const cls = { name: className, description: this._getJsDocComment(statement) || undefined }
				if (level === 'all') {
					cls.fields = fields
					cls.methods = methods
				} else if (level === 'methods') cls.methods = methods
				else if (level === 'fields') cls.fields = fields
				exports[className] = cls
			}
		}

		/** @type {{ exports: Record<string, ClassContract>, deps?: string[], constants?: Record<string, any> }} */
		const res = { exports }
		if (includeDeps) res.deps = deps
		if (includeValues && Object.keys(constants).length > 0) res.constants = constants
		return res
	}

	/**
	 * Filters class fields and methods by 'only' constraint.
	 * @param {MemberInfo[]} fields
	 * @param {MemberInfo[]} methods
	 * @param {string | null} only
	 * @returns {{ fields: MemberInfo[], methods: MemberInfo[] }}
	 * @private
	 */
	_filterMembers(fields, methods, only) {
		if (only === 'static')
			return {
				fields: fields.filter((f) => f.isStatic),
				methods: methods.filter((m) => m.isStatic),
			}
		if (only === 'async')
			return { fields: fields.filter((f) => f.isAsync), methods: methods.filter((m) => m.isAsync) }
		if (only === 'methods') return { fields: [], methods }
		if (only === 'fields') return { fields, methods: [] }
		return { fields, methods }
	}

	/**
	 * Reads file via injected DB and extracts API contract.
	 * @param {string} filePath
	 * @param {Object} [options]
	 * @returns {Promise<{ exports: Record<string, ClassContract>, deps?: string[], constants?: Record<string, any> }>}
	 */
	async extractFromFile(filePath, options = {}) {
		if (!this.$db) throw new Error('FastApiDiscovery: DB not injected')
		const doc = await this.$db.loadDocument(filePath)
		const content = typeof doc === 'string' ? doc : doc?.$content || doc?.content || ''
		return this.extractFromSource(content, { ...options, fileName: filePath })
	}

	/**
	 * Formats extracted contract into structured dictionary for NaN0 serialization.
	 * @param {{ exports: Record<string, ClassContract>, deps?: string[], constants?: Record<string, any> }} extracted
	 * @param {Object} [options]
	 * @param {'short' | 'full'} [options.style]
	 * @returns {Record<string, any>}
	 */
	toContractObject(extracted, options = {}) {
		const style = options.style || 'short'
		/** @type {Record<string, any>} */
		const root = {}
		if (extracted.deps?.length) root.deps = extracted.deps
		if (extracted.constants && Object.keys(extracted.constants).length)
			root.constants = extracted.constants

		for (const [className, cls] of Object.entries(extracted.exports || {})) {
			/** @type {Record<string, any>} */
			const classObj = {}
			if (cls.description) classObj.description = cls.description
			if (cls.fields?.length) {
				/** @type {Record<string, any>} */
				const fieldsObj = {}
				for (const f of cls.fields) {
					const key = `${f.isStatic ? 'static ' : ''}${f.name}`
					fieldsObj[key] =
						style === 'short'
							? f.schema?.help ||
								f.description ||
								f.type ||
								(f.value !== undefined ? String(f.value) : '')
							: {
									...(f.type ? { type: f.type } : {}),
									...(f.description ? { description: f.description } : {}),
									...(f.schema || {}),
									...(f.value !== undefined ? { value: f.value } : {}),
								}
				}
				classObj.fields = fieldsObj
			}
			if (cls.methods?.length) {
				/** @type {Record<string, any>} */
				const methodsObj = {}
				for (const m of cls.methods) {
					const sig = `${m.name}(${m.parameters?.length ? '...' : ''})`
					methodsObj[sig] =
						style === 'short'
							? m.description || ''
							: {
									...(m.description ? { description: m.description } : {}),
									...(m.parameters?.length ? { params: m.parameters } : {}),
									...(m.returnType ? { result: m.returnType } : {}),
								}
				}
				classObj.methods = methodsObj
			}
			root[className] = classObj
		}
		return root
	}

	/**
	 * Formats extracted contract as ultra-compact API Card text (>= 3x smaller than .d.ts).
	 * @param {{ exports: Record<string, ClassContract>, deps?: string[], constants?: Record<string, any> }} extracted
	 * @returns {string}
	 */
	toApiCard(extracted) {
		const lines = []
		for (const [k, v] of Object.entries(extracted.constants || {})) {
			lines.push(`const ${k}=${JSON.stringify(v)}`)
		}
		for (const [name, cls] of Object.entries(extracted.exports || {})) {
			lines.push(`class ${name}`)
			for (const f of cls.fields || []) {
				const prefix = f.isStatic ? 'static ' : ''
				if (f.schema) {
					const parts = []
					if (f.schema.default !== undefined)
						parts.push(`default=${JSON.stringify(f.schema.default)}`)
					if (f.schema.options !== undefined)
						parts.push(`options=${JSON.stringify(f.schema.options)}`)
					if (!parts.length) {
						for (const [sk, sv] of Object.entries(f.schema)) {
							if (sk !== 'help') parts.push(`${sk}=${JSON.stringify(sv)}`)
						}
					}
					lines.push(`  ${prefix}${f.name}: ${parts.join(', ') || f.schema.help || ''}`)
				} else {
					const val =
						f.value !== undefined ? `=${JSON.stringify(f.value)}` : f.type ? `:${f.type}` : ''
					lines.push(`  ${prefix}${f.name}${val}`)
				}
			}
			for (const m of cls.methods || []) {
				const params = (m.parameters || []).map((p) => p.split(':')[0].trim()).join(',')
				const ret = m.returnType && m.returnType !== 'void' ? `->${m.returnType}` : ''
				lines.push(`  ${m.isAsync ? 'async ' : ''}${m.name}(${params})${ret}`)
			}
		}
		return lines.join('\n')
	}

	/**
	 * Formats extracted contract into concise Nano string via NaN0.stringify.
	 * @param {{ exports: Record<string, ClassContract>, deps?: string[], constants?: Record<string, any> }} extracted
	 * @param {Object} [options]
	 * @param {'short' | 'full' | 'card'} [options.style]
	 * @returns {string}
	 */
	stringify(extracted, options = {}) {
		if (options.style === 'card') return this.toApiCard(extracted)
		return NaN0.stringify(this.toContractObject(extracted, options))
	}

	/**
	 * Backward compatibility helper for toNanoYaml.
	 * @param {{ exports: Record<string, ClassContract>, deps?: string[] }} extracted
	 * @param {Object} [options]
	 * @returns {string}
	 */
	toNanoYaml(extracted, options = {}) {
		return this.stringify(extracted, options)
	}
}
