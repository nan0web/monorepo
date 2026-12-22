/**
 * Lightweight AST call graph and import/export index powered by a single
 * `ts.createSourceFile` pass per file (no full type-checker program).
 */
export class CallGraphIndex extends Model {
    /**
     * Returns true when a relative file path touches an ignored directory.
     * @param {string} relPath
     * @returns {boolean}
     */
    static shouldIgnore(relPath: string): boolean;
    /**
     * @param {Partial<CallGraphIndex>} [data={}]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
     */
    constructor(data?: Partial<CallGraphIndex>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {Map<string, FileGraph>} Map of relative file paths to extracted call graph data */
    _files: Map<string, FileGraph>;
    /** @type {Map<string, ReferenceMatch[]>} Inverted index mapping symbol names to reference matches */
    _refs: Map<string, ReferenceMatch[]>;
    /**
     * Converts a character position to 1-based line and column numbers.
     * @param {ts.SourceFile} sourceFile
     * @param {number} pos
     * @returns {{ line: number, column: number }}
     * @private
     */
    private _getLocation;
    /**
     * Checks whether a node has an `export` modifier.
     * @param {ts.Node} node
     * @returns {boolean}
     * @private
     */
    private _hasExportModifier;
    /**
     * Extracts import specifier and local binding names from an ImportDeclaration.
     * @param {ts.ImportDeclaration} node
     * @param {ts.SourceFile} sourceFile
     * @returns {ImportEntry | null}
     * @private
     */
    private _collectImport;
    /**
     * Extracts export entries from top-level statements.
     * @param {ts.Statement} node
     * @param {ts.SourceFile} sourceFile
     * @returns {ExportEntry[]}
     * @private
     */
    private _collectExports;
    /**
     * Recursively collects call expression names and locations inside a node.
     * @param {ts.Node} node
     * @param {ts.SourceFile} sourceFile
     * @param {CallEntry[]} calls
     * @private
     */
    private _collectCalls;
    /**
     * Extracts imports, exports, and calls from a single source file.
     * The temporary AST `sourceFile` is never retained after this method returns.
     * @param {string} relPath
     * @param {string} content
     * @returns {FileGraph | null}
     */
    extractFile(relPath: string, content: string): FileGraph | null;
    /**
     * Adds a single reference match to the symbol lookup map.
     * @param {string} name
     * @param {ReferenceMatch} match
     * @private
     */
    private _addRef;
    /**
     * Indexes extracted imports, exports, and calls for fast symbol lookup.
     * @param {FileInput[] | Record<string, string>} files
     * @returns {BuildIndexResult}
     */
    buildIndex(files: FileInput[] | Record<string, string>): BuildIndexResult;
    /**
     * Returns all indexed import, export, and call references for a symbol name.
     * @param {string} symbolName
     * @returns {ReferenceMatch[]}
     */
    findReferences(symbolName: string): ReferenceMatch[];
}
export type ImportEntry = {
    specifier: string;
    names: string[];
    line: number;
};
export type ExportEntry = {
    name: string;
    kind: "class" | "function" | "variable" | "type" | "reexport" | "default";
    line: number;
    from?: string;
};
export type CallEntry = {
    name: string;
    line: number;
    column: number;
};
export type FileGraph = {
    path: string;
    imports: ImportEntry[];
    exports: ExportEntry[];
    calls: CallEntry[];
};
export type FileInput = {
    path: string;
    content: string;
};
export type ReferenceMatch = {
    file: string;
    line: number;
    column: number;
    kind: "import" | "export" | "call";
};
export type BuildIndexResult = {
    fileCount: number;
    ignoredCount: number;
    symbolCount: number;
};
import { Model } from '@nan0web/types';
