/**
 * BindRuleModel - Bind mount mapping between decrypted container and host root.
 */
export class BindRuleModel extends Model {
    static from: {
        help: string;
        default: string;
    };
    static to: {
        help: string;
        default: string;
    };
    /**
     * @param {Partial<BindRuleModel>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
     */
    constructor(data?: Partial<BindRuleModel>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Relative source path inside mountPoint */ from: string;
    /** @type {string} Relative target path inside hostRoot */ to: string;
}
import { Model } from '@nan0web/types';
