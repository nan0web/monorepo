/**
 * Formats an array of file entries into strict `---boundary:path---` blocks.
 * @param {Array<{ filename: string, content: string }>} files
 * @returns {string}
 */
export function formatBoundaryBlocks(files?: Array<{
    filename: string;
    content: string;
}>): string;
/**
 * PackCommand — packs checklist/paths into strict boundary format (stdout/file friendly for pbcopy).
 */
export class PackCommand extends ModelAsApp {
    static alias: string;
    static UI: {
        packed: string;
        noInput: string;
    };
    static input: {
        help: string;
        default: string;
        positional: boolean;
    };
    static output: {
        help: string;
        default: string;
        positional: boolean;
    };
    /**
     * @param {Partial<PackCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<PackCommand>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} */ input: string;
    /** @type {string} */ output: string;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").RenderIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
/**
 * UnpackCommand — parses strict boundary output (stdin/file friendly for pbpaste) and writes files.
 */
export class UnpackCommand extends ModelAsApp {
    static alias: string;
    static UI: {
        noInput: string;
        invalid: string;
        dryRun: string;
        written: string;
    };
    static input: {
        help: string;
        default: string;
        positional: boolean;
    };
    static dry: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * @param {Partial<UnpackCommand>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<UnpackCommand>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {string} */ input: string;
    /** @type {boolean} */ dry: boolean;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
}
import { ModelAsApp } from '@nan0web/ui';
