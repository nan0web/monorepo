/**
 * Parses a string containing OLMUI boundary markers into a structured file map.
 * @param {string} text
 * @returns {Record<string, string>}
 */
export function parseBoundaries(text: string): Record<string, string>;
/**
 * Applies parsed boundaries to original files.
 * @param {Record<string, string>} originalFiles
 * @param {Record<string, string>} parsedBoundaries
 * @returns {Record<string, string>}
 */
export function applyBoundaries(originalFiles: Record<string, string>, parsedBoundaries: Record<string, string>): Record<string, string>;
/**
 * BoundaryParser — parses and applies OLMUI boundary markers into structured file maps.
 */
export class BoundaryParser extends Model {
    static markerStart: {
        help: string;
        default: string;
    };
    static markerEnd: {
        help: string;
        default: string;
    };
    static UI: {
        errorHeaderNotClosed: string;
        errorBoundaryNotClosed: string;
        errorSnippetLength: string;
        errorInvalidStartLine: string;
    };
    /**
     * @param {Partial<BoundaryParser>} [data] Initial state
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
     */
    constructor(data?: Partial<BoundaryParser>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Opening boundary marker prefix */ markerStart: string;
    /** @type {string} Closing boundary marker */ markerEnd: string;
    /**
     * Parses a string containing OLMUI boundary markers into a structured file map.
     * @param {string} text The raw text received from the LLM or external agent.
     * @throws {ModelError} If a boundary is not closed or snippet constraints are violated.
     * @returns {Record<string, string>} Hash map of updated file contents.
     */
    parse(text: string): Record<string, string>;
    /**
     * Applies parsed boundaries (full files or line-range snippets) to a set of original files.
     * @param {Record<string, string>} originalFiles Map of original file paths to their contents.
     * @param {Record<string, string>} parsedBoundaries Map of parsed boundary keys to their contents.
     * @throws {ModelError} If snippet boundaries fall out of bounds of the original file.
     * @returns {Record<string, string>} Map of updated file contents.
     */
    apply(originalFiles: Record<string, string>, parsedBoundaries: Record<string, string>): Record<string, string>;
}
import { Model } from '@nan0web/types';
