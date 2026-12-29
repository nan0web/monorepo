/**
 * VerboseReporter — emits structured VerboseMetric intents on the `debug` level.
 */
export class VerboseReporter {
    static UI: {
        metricLine: string;
        input: string;
        output: string;
    };
    /**
     * Builds a VerboseMetric for a single direction (input or output).
     * @param {{ label: string, tokens: number, seconds: number, cost: number, precision?: number, t?: Function }} params
     * @returns {VerboseMetric}
     */
    static createLine({ label, tokens, seconds, cost, precision, t }: {
        label: string;
        tokens: number;
        seconds: number;
        cost: number;
        precision?: number;
        t?: Function;
    }): VerboseMetric;
    /**
     * Yields debug show intents for input/output usage metrics.
     * @param {{ inputTokens?: number, outputTokens?: number, inputSec?: number, outputSec?: number, inputCost?: number, outputCost?: number, precision?: number }} stats
     * @param {Function} [t=(k) => k]
     * @returns {Generator<any, void, any>}
     */
    static report(stats: {
        inputTokens?: number;
        outputTokens?: number;
        inputSec?: number;
        outputSec?: number;
        inputCost?: number;
        outputCost?: number;
        precision?: number;
    }, t?: Function): Generator<any, void, any>;
}
import { VerboseMetric } from './VerboseMetric.js';
