/**
 * Embedder — computes text embeddings via an OpenAI-compatible endpoint.
 * Inherits from EmbeddingProviderModel to follow Model-as-Schema v2.
 */
export class Embedder extends EmbeddingProviderModel {
    static UI: {
        errorFetchFailed: string;
        errorVaultNonLoopback: string;
        errorServiceUnavailable: string;
    };
    static baseURL: {
        help: string;
        default: string;
    };
    static vault: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * @param {Partial<Embedder> & { fetch?: typeof globalThis.fetch } | Record<string, any>} [data] Initial state with optional fetch override
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options] Model options
     */
    constructor(data?: (Partial<Embedder> & {
        fetch?: typeof globalThis.fetch;
    }) | Record<string, any>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} API root without slash */ baseURL: string;
    /** @type {boolean} Vault Mode loopback guard */ vault: boolean;
    /** @type {typeof globalThis.fetch} Fetch platform override */
    _fetch: typeof globalThis.fetch;
    /**
     * Ensures baseURL is a loopback address when Vault Mode is active.
     */
    assertLoopback(): void;
    /**
     * Checks whether the current model is an E5-Instruct variant
     * that requires query:/passage: prefix injection.
     * @returns {boolean}
     */
    isE5Instruct(): boolean;
    /**
     * Conditionally prepends E5-Instruct prefix to input texts.
     * @param {string[]} texts
     * @param {{ type?: 'query' | 'passage' }} [opts]
     * @returns {string[]}
     */
    prefixInput(texts: string[], opts?: {
        type?: "query" | "passage";
    }): string[];
    /**
     * Verifies that the embedding service endpoint is reachable before sending payloads.
     * @returns {Promise<void>}
     */
    checkAvailability(): Promise<void>;
    #private;
}
import { EmbeddingProviderModel } from './EmbeddingProviderModel.js';
