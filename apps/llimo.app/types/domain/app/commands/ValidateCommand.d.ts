/**
 * Returns true when parsed boundary blocks contain only read-only discovery commands
 * (plus optional @validate / metadata blocks), so they should execute without blocking on H_r mismatch.
 * @param {Array<{ filename?: string }>} files
 * @returns {boolean}
 */
export function isReadOnlyDiscovery(files: Array<{
    filename?: string;
}>): boolean;
/**
 * Normalizes a boundary target name for @validate comparison.
 * Trims whitespace, strips leading './', keeps bare command alias for '@cmd args',
 * and drops ':startLine:lineCount'.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeTargetName(raw: string): string;
/**
 * Computes Jaccard dissimilarity hallucination rate H_r between declared (@validate)
 * and actual parsed boundary targets.
 * @param {string[]} declaredNames
 * @param {string[]} actualNames
 * @param {boolean} [skipValidate=false]
 * @returns {{ hallucinationRate: number, missing: string[], unexpected: string[], declared: string[], actual: string[] }}
 */
export function computeHallucinationRate(declaredNames: string[], actualNames: string[], skipValidate?: boolean): {
    hallucinationRate: number;
    missing: string[];
    unexpected: string[];
    declared: string[];
    actual: string[];
};
/**
 * Evaluates @validate block consistency against all parsed boundary targets.
 * @param {Array<{ filename?: string, content?: string }>} files
 * @param {boolean} [skipValidate=false]
 * @returns {{ hallucinationRate: number, missing: string[], unexpected: string[], declared: string[], actual: string[] }}
 */
export function evaluateValidation(files: Array<{
    filename?: string;
    content?: string;
}>, skipValidate?: boolean): {
    hallucinationRate: number;
    missing: string[];
    unexpected: string[];
    declared: string[];
    actual: string[];
};
/**
 * Formats a compact deferred @validate note prepended before the next user message.
 * @param {{ hallucinationRate?: number, missing?: string[], unexpected?: string[] }} report
 * @returns {string}
 */
export function formatValidationNote(report: {
    hallucinationRate?: number;
    missing?: string[];
    unexpected?: string[];
}): string;
/**
 * Formats a concise human-readable summary for CLI output when H_r exceeds maxHallucinationRate.
 * @param {{ hallucinationRate: number, missing: string[], unexpected: string[] }} report
 * @returns {string}
 */
export function formatValidationSummary(report: {
    hallucinationRate: number;
    missing: string[];
    unexpected: string[];
}): string;
/**
 * Formats a concise correction prompt when H_r exceeds maxHallucinationRate.
 * @param {{ hallucinationRate: number, missing: string[], unexpected: string[] }} report
 * @returns {string}
 */
export function buildValidationCorrectionPrompt(report: {
    hallucinationRate: number;
    missing: string[];
    unexpected: string[];
}): string;
export const READ_ONLY_COMMANDS: Set<string>;
export const METADATA_BLOCKS: Set<string>;
export class ValidateCommand extends Command {
    /**
     * Parses declared target names from the @validate block content.
     * @returns {string[]}
     */
    getTargets(): string[];
}
import { Command } from './Command.js';
