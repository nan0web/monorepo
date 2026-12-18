/**
 * TopProvider — represents provider-specific configuration and constraints.
 */
export class TopProvider extends Model {
    static context_length: {
        help: string;
        default: number;
    };
    static is_moderated: {
        help: string;
        default: boolean;
    };
    static max_completion_tokens: {
        help: string;
        default: number;
    };
    /**
     * @param {Partial<TopProvider>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
     */
    constructor(data?: Partial<TopProvider>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {number} Provider-specific context length limit */ context_length: number;
    /** @type {boolean} Is the model output moderated by this provider */ is_moderated: boolean;
    /** @type {number} Maximum tokens allowed for completion */ max_completion_tokens: number;
}
import { Model } from '@nan0web/types';
