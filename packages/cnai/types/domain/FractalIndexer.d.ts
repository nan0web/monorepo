/**
 * FractalIndexer — 3-level fractal RAG indexer (L0 Map -> L1 Contracts -> L2 <=40-line chunks)
 * with incremental SHA-256 invalidation and Zero-Leak Vault support.
 */
export class FractalIndexer extends Model {
    static tier: {
        help: string;
        type: string;
        default: string;
        options: string[];
    };
    static maxChunkLines: {
        help: string;
        type: string;
        default: number;
    };
    /**
     * Computes SHA-256 hex digest of content.
     * @param {string} content
     * @returns {string}
     */
    static hashSha256(content: string): string;
    /**
     * @param {Partial<FractalIndexer> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
     */
    constructor(data?: Partial<FractalIndexer> | Record<string, any>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {'L0' | 'L1' | 'L2' | 'all'} Target fractal tier */ tier: "L0" | "L1" | "L2" | "all";
    /** @type {number} Maximum lines per L2 code chunk */ maxChunkLines: number;
    /** @type {FastApiDiscovery} API contract extractor from @nan0web/inspect */ _apiDiscovery: FastApiDiscovery;
    /** @type {CallGraphIndex} Lightweight AST call graph index */ _callGraph: CallGraphIndex;
    /**
     * Scans workspace files via injected DB without node:fs.
     * @param {any} db
     * @param {string} [dir='.']
     * @returns {Promise<string[]>}
     */
    _scanFiles(db: any, dir?: string): Promise<string[]>;
    /**
     * Extracts YAML frontmatter from AGENTS.md content.
     * @param {string} content
     * @returns {string}
     */
    _extractFrontmatter(content: string): string;
    /**
     * Extracts compact API contract card for L1 via FastApiDiscovery (@nan0web/inspect).
     * @param {string} relPath
     * @param {string} content
     * @returns {string}
     */
    _extractApiCard(relPath: string, content: string): string;
    /**
     * Builds lightweight AST import/export/call graph via CallGraphIndex (@nan0web/inspect).
     * @param {import('@nan0web/inspect/domain/ast/CallGraphIndex').FileInput[] | Record<string, string>} files
     */
    buildCallGraph(files: import("@nan0web/inspect/domain/ast/CallGraphIndex").FileInput[] | Record<string, string>): import("@nan0web/inspect/domain/ast/CallGraphIndex").BuildIndexResult;
    /**
     * Finds indexed import, export, and call references for a symbol name.
     * @param {string} symbolName
     */
    findReferences(symbolName: string): import("@nan0web/inspect/domain/ast/CallGraphIndex").ReferenceMatch[];
    /**
     * Splits content into <= maxChunkLines chunks for L2.
     * @param {string} relPath
     * @param {string} content
     * @returns {string[]}
     */
    _chunkLines(relPath: string, content: string): string[];
    /**
     * Builds raw text chunks for a specific fractal tier.
     * @param {any} db
     * @param {string[]} files
     * @param {'L0'|'L1'|'L2'} tier
     * @returns {Promise<Array<{ file: string, fileHash: string, chunks: Array<{ content: string, hash: string }> }>>}
     */
    _collectTierItems(db: any, files: string[], tier: "L0" | "L1" | "L2"): Promise<Array<{
        file: string;
        fileHash: string;
        chunks: Array<{
            content: string;
            hash: string;
        }>;
    }>>;
    /**
     * Indexes requested tiers incrementally using SHA-256 hashes.
     * @param {import('./Embedder.js').Embedder} embedder
     * @param {{ force?: boolean }} [opts]
     */
    indexAll(embedder: import("./Embedder.js").Embedder, opts?: {
        force?: boolean;
    }): Promise<{
        kbDir: string;
        vault: boolean;
        tiers: Record<string, {
            indexed: number;
            cached: number;
        }>;
    }>;
    /**
     * Indexes a single tier and skips unchanged files via SHA-256 cache.
     * @param {any} db
     * @param {string} kbDir
     * @param {'L0'|'L1'|'L2'} tier
     * @param {string[]} files
     * @param {import('./Embedder.js').Embedder} embedder
     * @param {boolean} force
     */
    _indexTier(db: any, kbDir: string, tier: "L0" | "L1" | "L2", files: string[], embedder: import("./Embedder.js").Embedder, force: boolean): Promise<{
        indexed: number;
        cached: number;
    }>;
    /**
     * @param {any} db
     * @param {string} cachePath
     * @returns {Promise<IndexCacheModel>}
     */
    _loadCache(db: any, cachePath: string): Promise<IndexCacheModel>;
    /**
     * Searches a specific tier or cascades across L0 -> L1 -> L2.
     * @param {string} query
     * @param {import('./Embedder.js').Embedder} embedder
     * @param {{ tier?: 'L0'|'L1'|'L2'|'all', limit?: number }} [opts]
     */
    search(query: string, embedder: import("./Embedder.js").Embedder, opts?: {
        tier?: "L0" | "L1" | "L2" | "all";
        limit?: number;
    }): Promise<any[]>;
}
import { Model } from '@nan0web/types';
import { FastApiDiscovery } from '@nan0web/inspect/domain/ast/FastApiDiscovery';
import { CallGraphIndex } from '@nan0web/inspect/domain/ast/CallGraphIndex';
import { IndexCacheModel } from './IndexCacheModel.js';
