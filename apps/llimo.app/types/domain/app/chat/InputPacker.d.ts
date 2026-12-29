/**
 * Checks whether a string is a glob pattern rather than plain prose or a question.
 * @param {string} value
 * @returns {boolean}
 */
export function isGlobPattern(value: string): boolean;
/**
 * InputPacker — expands file paths, globs, checklist references, and CLI positionals into prompt text.
 */
export class InputPacker {
    /**
     * @param {{ db?: any, os?: any, positionals?: string[], injectedFiles?: Map<string, number> }} [options]
     */
    constructor(options?: {
        db?: any;
        os?: any;
        positionals?: string[];
        injectedFiles?: Map<string, number>;
    });
    db: any;
    os: any;
    positionals: string[];
    injectedFiles: Map<any, any>;
    /**
     * Expands a path or glob pattern into an array of `{ path, isDb }` entries.
     * @param {string} relativePath
     * @returns {Promise<Array<{ path: string, isDb: boolean }>>}
     */
    resolvePaths(relativePath: string): Promise<Array<{
        path: string;
        isDb: boolean;
    }>>;
    /**
     * Resolves a glob pattern via DB browse or filesystem fallback.
     * @param {string} relativePath
     * @returns {Promise<Array<{ path: string, isDb: boolean }>>}
     */
    resolveGlob(relativePath: string): Promise<Array<{
        path: string;
        isDb: boolean;
    }>>;
    /**
     * Reads a single entry from DB or OS port.
     * @param {{ path: string, isDb: boolean }} entry
     * @returns {Promise<string | null>}
     */
    readEntry(entry: {
        path: string;
        isDb: boolean;
    }): Promise<string | null>;
    /**
     * Resolves user input, loading referenced files and positional arguments.
     * @param {string} input
     * @returns {Promise<string>}
     */
    packInput(input: string): Promise<string>;
    /**
     * Strictly resolves file/glob positional arguments, reporting missing paths instead of ignoring them.
     * Supports filenames with spaces.
     * @param {string[]} paths
     * @returns {Promise<{ text: string, missing: string[] }>}
     */
    packStrictFiles(paths?: string[]): Promise<{
        text: string;
        missing: string[];
    }>;
    /**
     * Expands `- [label](path)` checklist lines into fenced code blocks.
     * @param {string} line
     * @param {Set<string>} injected
     * @returns {Promise<string[]>}
     */
    expandChecklistLine(line: string, injected: Set<string>): Promise<string[]>;
}
