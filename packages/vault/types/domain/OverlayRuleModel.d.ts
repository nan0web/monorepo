/**
 * OverlayRuleModel - OverlayFS mount configuration with optional sync on umount.
 */
export class OverlayRuleModel extends Model {
    static lower: {
        help: string;
        default: string;
    };
    static merged: {
        help: string;
        default: string;
    };
    static syncExistingOnUmount: {
        help: string;
        default: boolean;
    };
    /**
     * @param {Partial<OverlayRuleModel>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
     */
    constructor(data?: Partial<OverlayRuleModel>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Base lower directory path */ lower: string;
    /** @type {string} Merged target mount point */ merged: string;
    /** @type {boolean} Sync existing files back on umount */ syncExistingOnUmount: boolean;
}
import { Model } from '@nan0web/types';
