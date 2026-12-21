/**
 * MarkdownLinkChecker — validates relative links, images, and frontmatter parent
 * references across Markdown files using @nan0web/markdown and VFS db.statDocument.
 */
export class MarkdownLinkChecker extends Model {
    /**
     * @param {string} href
     * @returns {boolean}
     */
    static isRelativeRef(href: string): boolean;
    /**
     * Strips hash fragment and query string from a reference URL.
     * @param {string} href
     * @returns {string}
     */
    static stripHashAndQuery(href: string): string;
    /**
     * Resolves a relative href from a source file path using pure segment arithmetic.
     * @param {string} fromFile
     * @param {string} targetHref
     * @returns {string}
     */
    static resolveRelative(fromFile: string, targetHref: string): string;
    /**
     * Finds 1-based line number of a substring inside raw text.
     * @param {string} raw
     * @param {string} needle
     * @returns {number}
     */
    _findLine(raw: string, needle: string): number;
    /**
     * Walks parsed MDElement tree to collect links and images (skipping code blocks).
     * @param {any[]} elements
     * @param {string} raw
     * @param {Array<{ target: string, kind: 'link'|'image', line: number }>} found
     */
    _walkElements(elements: any[], raw: string, found: Array<{
        target: string;
        kind: "link" | "image";
        line: number;
    }>): void;
    /**
     * Extracts all unique relative Markdown references (links, images, frontmatter parent).
     * @param {string} relPath
     * @param {string} content
     * @returns {Array<{ source: string, target: string, resolved: string, kind: string, line: number }>}
     */
    extractLinks(relPath: string, content: string): Array<{
        source: string;
        target: string;
        resolved: string;
        kind: string;
        line: number;
    }>;
    /**
     * Checks whether a resolved relative target exists in the injected DB.
     * @param {any} db
     * @param {string} resolved
     * @returns {Promise<boolean>}
     */
    _targetExists(db: any, resolved: string): Promise<boolean>;
    /**
     * Checks link integrity across given Markdown files via injected VFS db.
     * @param {any} db
     * @param {string[]} mdFiles
     * @param {{ targetFile?: string }} [opts]
     */
    checkIntegrity(db: any, mdFiles: string[], opts?: {
        targetFile?: string;
    }): Promise<{
        totalFiles: number;
        totalLinks: number;
        links: {
            source: string;
            target: string;
            resolved: string;
            kind: string;
            line: number;
        }[];
        broken: {
            source: string;
            target: string;
            resolved: string;
            kind: string;
            line: number;
            reason: string;
        }[];
        inbound: {
            source: string;
            target: string;
            resolved: string;
            kind: string;
            line: number;
        }[];
        valid: boolean;
    }>;
}
import { Model } from '@nan0web/types';
