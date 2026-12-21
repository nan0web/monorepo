/**
 * EmbeddingProviderModel — base Model-as-Schema contract for embedding providers.
 * Subclasses implement `embedBatch(texts, opts)` to compute vector representations.
 */
export class EmbeddingProviderModel extends Model {
    static id: {
        help: string;
        default: string;
    };
    static model: {
        help: string;
        default: string;
    };
    static dimensions: {
        help: string;
        default: number;
    };
    /**
     * @param {Partial<EmbeddingProviderModel> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
     */
    constructor(data?: Partial<EmbeddingProviderModel> | Record<string, any>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Unique provider identifier */ id: string;
    /** @type {string} Embedding model identifier */ model: string;
    /** @type {number} Output embedding vector dimensionality */ dimensions: number;
    /**
     * Computes embeddings for single or multiple inputs.
     * @param {string | string[]} input
     * @param {{ type?: 'query' | 'passage' }} [opts]
     * @returns {Promise<number[] | number[][]>}
     */
    embed(input: string | string[], opts?: {
        type?: "query" | "passage";
    }): Promise<number[] | number[][]>;
    /**
     * Computes embeddings for a batch of texts. Must be implemented by subclasses.
     * @param {string[]} texts
     * @param {{ type?: 'query' | 'passage' }} [opts]
     * @returns {Promise<number[][]>}
     */
    embedBatch(texts: string[], opts?: {
        type?: "query" | "passage";
    }): Promise<number[][]>;
}
import { Model } from '@nan0web/types';
