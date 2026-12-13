/**
 * ContainerProfileModel - Declarative profile for encrypted container mounting.
 */
export class ContainerProfileModel extends Model {
    static name: {
        help: string;
        default: string;
    };
    static container: {
        help: string;
        default: string;
    };
    static size: {
        help: string;
        default: string;
    };
    static mountPoint: {
        help: string;
        default: string;
    };
    static hostRoot: {
        help: string;
        default: string;
    };
    static kdf: {
        help: string;
        type: typeof KdfConfigModel;
        default: KdfConfigModel;
    };
    static binds: {
        help: string;
        type: (typeof BindRuleModel)[];
        default: never[];
    };
    static overlays: {
        help: string;
        type: (typeof OverlayRuleModel)[];
        default: never[];
    };
    /**
     * @param {Partial<ContainerProfileModel>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
     */
    constructor(data?: Partial<ContainerProfileModel>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {string} Neutral profile name */ name: string;
    /** @type {string} Path to .img container */ container: string;
    /** @type {string} Volume size for init */ size: string;
    /** @type {string} Decrypted mount point */ mountPoint: string;
    /** @type {string} Host root for binds */ hostRoot: string;
    /** @type {KdfConfigModel} KDF config */
    kdf: KdfConfigModel;
    /** @type {BindRuleModel[]} Bind mount rules */
    binds: BindRuleModel[];
    /** @type {OverlayRuleModel[]} OverlayFS rules */
    overlays: OverlayRuleModel[];
}
import { Model } from '@nan0web/types';
import { KdfConfigModel } from './KdfConfigModel.js';
import { BindRuleModel } from './BindRuleModel.js';
import { OverlayRuleModel } from './OverlayRuleModel.js';
