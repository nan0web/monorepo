/**
 * KdfConfigModel - Key Derivation Function configuration for container keys.
 */
export class KdfConfigModel extends Model {
    static type: {
        help: string;
        default: string;
    };
    static iterations: {
        help: string;
        default: number;
    };
    static memoryPow2: {
        help: string;
        default: number;
    };
    static parallelism: {
        help: string;
        default: number;
    };
    static salt: {
        help: string;
        default: string;
    };
    /**
     * @param {Partial<KdfConfigModel>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
     */
    constructor(data?: Partial<KdfConfigModel>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} KDF algorithm */ type: string;
    /** @type {number} Time cost iterations */ iterations: number;
    /** @type {number} Memory cost power of 2 (KiB) */ memoryPow2: number;
    /** @type {number} Parallelism factor */ parallelism: number;
    /** @type {string} Neutral salt identifier */ salt: string;
}
import { Model } from '@nan0web/types';
