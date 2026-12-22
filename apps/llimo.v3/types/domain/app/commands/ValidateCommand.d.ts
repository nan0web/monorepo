/**
 * Normalizes a boundary target name for @validate comparison.
 * Trims whitespace, strips leading './', and drops ':startLine:lineCount'.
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
 * Formats a concise correction prompt when H_r exceeds maxHallucinationRate.
 * @param {{ hallucinationRate: number, missing: string[], unexpected: string[] }} report
 * @returns {string}
 */
export function buildValidationCorrectionPrompt(report: {
    hallucinationRate: number;
    missing: string[];
    unexpected: string[];
}): string;
export class ValidateCommand extends Command {
    /**
     * Parses declared target names from the @validate block content.
     * @returns {string[]}
     */
    getTargets(): string[];
}
import { Command } from './Command.js';
