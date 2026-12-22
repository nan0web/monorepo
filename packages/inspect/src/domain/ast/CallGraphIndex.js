import ts from 'typescript'
import { Model } from '@nan0web/types'

/**
 * @typedef {Object} ImportEntry
 * @property {string} specifier
 * @property {string[]} names
 * @property {number} line
 */

/**
 * @typedef {Object} ExportEntry
 * @property {string} name
 * @property {'class' | 'function' | 'variable' | 'type' | 'reexport' | 'default'} kind
 * @property {number} line
 * @property {string} [from]
 */

/**
 * @typedef {Object} CallEntry
 * @property {string} name
 * @property {number} line
 * @property {number} column
 */

/**
 * @typedef {Object} FileGraph
 * @property {string} path
 * @property {ImportEntry[]} imports
 * @property {ExportEntry[]} exports
 * @property {CallEntry[]} calls
 */

/**
 * @typedef {Object} FileInput
 * @property {string} path
 * @property {string} content
 */

/**
 * @typedef {Object} ReferenceMatch
 * @property {string} file
 * @property {number} line
 * @property {number} column
 * @property {'import' | 'export' | 'call'} kind
 */

/**
 * @typedef {Object} BuildIndexResult
 * @property {number} fileCount
 * @property {number} ignoredCount
 * @property {number} symbolCount
 */

const IGNORED_SEGMENTS = new Set(['node_modules', '.git', 'dist', 'coverage'])

/**
 * Lightweight AST call graph and import/export index powered by a single
 * `ts.createSourceFile` pass per file (no full type-checker program).
 */
export class CallGraphIndex extends Model {
	/**
	 * @param {Partial<CallGraphIndex>} [data={}]
	 * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
	 */
	constructor(data = {}, options = {}) {
		super(data, options)
		/** @type {Map<string, FileGraph>} Map of relative file paths to extracted call graph data */
		this._files = new Map()
		/** @type {Map<string, ReferenceMatch[]>} Inverted index mapping symbol names to reference matches */
		this._refs = new Map()
	}

	/**
	 * Returns true when a relative file path touches an ignored directory.
	 * @param {string} relPath
	 * @returns {boolean}
	 */
	static shouldIgnore(relPath) {
		if (!relPath) return true
		const segments = String(relPath).replace(/\\/g, '/').split('/')
		return segments.some((seg) => IGNORED_SEGMENTS.has(seg))
	}

	/**
	 * Converts a character position to 1-based line and column numbers.
	 * @param {ts.SourceFile} sourceFile
	 * @param {number} pos
	 * @returns {{ line: number, column: number }}
	 * @private
	 */
	_getLocation(sourceFile, pos) {
		const { line, character } = sourceFile.getLineAndCharacterOfPosition(pos)
		return { line: line + 1, column: character + 1 }
	}

	/**
	 * Checks whether a node has an `export` modifier.
	 * @param {ts.Node} node
	 * @returns {boolean}
	 * @private
	 */
	_hasExportModifier(node) {
		const mods = ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined
		return Boolean(mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
	}

	/**
	 * Extracts import specifier and local binding names from an ImportDeclaration.
	 * @param {ts.ImportDeclaration} node
	 * @param {ts.SourceFile} sourceFile
	 * @returns {ImportEntry | null}
	 * @private
	 */
	_collectImport(node, sourceFile) {
		if (!ts.isStringLiteral(node.moduleSpecifier)) return null
		const names = []
		const clause = node.importClause
		if (clause?.name) names.push(clause.name.text)
		const bindings = clause?.namedBindings
		if (bindings && ts.isNamespaceImport(bindings)) {
			names.push(bindings.name.text)
		} else if (bindings && ts.isNamedImports(bindings)) {
			for (const el of bindings.elements) names.push(el.name.text)
		}
		const { line } = this._getLocation(sourceFile, node.getStart(sourceFile))
		return { specifier: node.moduleSpecifier.text, names, line }
	}

	/**
	 * Extracts export entries from top-level statements.
	 * @param {ts.Statement} node
	 * @param {ts.SourceFile} sourceFile
	 * @returns {ExportEntry[]}
	 * @private
	 */
	_collectExports(node, sourceFile) {
		const { line } = this._getLocation(sourceFile, node.getStart(sourceFile))
		if (ts.isExportAssignment(node)) {
			return [{ name: 'default', kind: 'default', line }]
		}
		if (ts.isExportDeclaration(node)) {
			const from =
				node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
					? node.moduleSpecifier.text
					: undefined
			if (!node.exportClause || !ts.isNamedExports(node.exportClause)) {
				return [{ name: '*', kind: 'reexport', line, ...(from ? { from } : {}) }]
			}
			return node.exportClause.elements.map((el) => ({
				name: el.name.text,
				kind: 'reexport',
				line,
				...(from ? { from } : {}),
			}))
		}
		if (!this._hasExportModifier(node)) return []
		if (ts.isClassDeclaration(node) && node.name) {
			return [{ name: node.name.text, kind: 'class', line }]
		}
		if (ts.isFunctionDeclaration(node) && node.name) {
			return [{ name: node.name.text, kind: 'function', line }]
		}
		if (ts.isVariableStatement(node)) {
			return node.declarationList.declarations
				.filter((d) => ts.isIdentifier(d.name))
				.map((d) => ({ name: /** @type {ts.Identifier} */ (d.name).text, kind: 'variable', line }))
		}
		if (ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) {
			return [{ name: node.name.text, kind: 'type', line }]
		}
		return []
	}

	/**
	 * Recursively collects call expression names and locations inside a node.
	 * @param {ts.Node} node
	 * @param {ts.SourceFile} sourceFile
	 * @param {CallEntry[]} calls
	 * @private
	 */
	_collectCalls(node, sourceFile, calls) {
		if (ts.isCallExpression(node)) {
			const expr = node.expression
			let name = ''
			let pos = expr.getStart(sourceFile)
			if (ts.isIdentifier(expr)) {
				name = expr.text
			} else if (ts.isPropertyAccessExpression(expr)) {
				name = expr.name.text
				pos = expr.name.getStart(sourceFile)
			}
			if (name) {
				const { line, column } = this._getLocation(sourceFile, pos)
				calls.push({ name, line, column })
			}
		}
		ts.forEachChild(node, (child) => this._collectCalls(child, sourceFile, calls))
	}

	/**
	 * Extracts imports, exports, and calls from a single source file.
	 * The temporary AST `sourceFile` is never retained after this method returns.
	 * @param {string} relPath
	 * @param {string} content
	 * @returns {FileGraph | null}
	 */
	extractFile(relPath, content) {
		if (CallGraphIndex.shouldIgnore(relPath)) return null
		const sourceFile = ts.createSourceFile(relPath, content, ts.ScriptTarget.Latest, true)
		/** @type {ImportEntry[]} */ const imports = []
		/** @type {ExportEntry[]} */ const exports = []
		/** @type {CallEntry[]} */ const calls = []
		for (const stmt of sourceFile.statements) {
			if (ts.isImportDeclaration(stmt)) {
				const imp = this._collectImport(stmt, sourceFile)
				if (imp) imports.push(imp)
			} else {
				exports.push(...this._collectExports(stmt, sourceFile))
			}
			this._collectCalls(stmt, sourceFile, calls)
		}
		return { path: relPath, imports, exports, calls }
	}

	/**
	 * Adds a single reference match to the symbol lookup map.
	 * @param {string} name
	 * @param {ReferenceMatch} match
	 * @private
	 */
	_addRef(name, match) {
		if (!name) return
		let list = this._refs.get(name)
		if (!list) {
			list = []
			this._refs.set(name, list)
		}
		list.push(match)
	}

	/**
	 * Indexes extracted imports, exports, and calls for fast symbol lookup.
	 * @param {FileInput[] | Record<string, string>} files
	 * @returns {BuildIndexResult}
	 */
	buildIndex(files) {
		this._files.clear()
		this._refs.clear()
		const entries = Array.isArray(files)
			? files
			: Object.entries(files).map(([path, content]) => ({ path, content }))
		let ignoredCount = 0
		for (const { path, content } of entries) {
			const graph = this.extractFile(path, content)
			if (!graph) {
				ignoredCount += 1
				continue
			}
			this._files.set(path, graph)
			for (const imp of graph.imports) {
				for (const name of imp.names) {
					this._addRef(name, { file: path, line: imp.line, column: 1, kind: 'import' })
				}
			}
			for (const exp of graph.exports) {
				this._addRef(exp.name, { file: path, line: exp.line, column: 1, kind: 'export' })
			}
			for (const call of graph.calls) {
				this._addRef(call.name, { file: path, line: call.line, column: call.column, kind: 'call' })
			}
		}
		return {
			fileCount: this._files.size,
			ignoredCount,
			symbolCount: this._refs.size,
		}
	}

	/**
	 * Returns all indexed import, export, and call references for a symbol name.
	 * @param {string} symbolName
	 * @returns {ReferenceMatch[]}
	 */
	findReferences(symbolName) {
		return this._refs.get(symbolName) ? [...this._refs.get(symbolName)] : []
	}
}
