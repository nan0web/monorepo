/**
 * GateApp — Fast fail-fast iteration pipeline: Scope (git diff) -> release:spec -> test:changed -> nan0inspect.
 */
export class GateApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        starting: string;
        stage: string;
        passed: string;
        failed: string;
        fixScope: string;
        fixSpec: string;
        fixTest: string;
    };
    static dir: {
        help: string;
        type: string;
        default: string;
        positional: boolean;
    };
    static fast: {
        help: string;
        type: string;
        default: boolean;
    };
    /**
     * @param {Partial<GateApp>} [data={}]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions> & { runner?: (cmd: string, cwd: string) => Promise<{ ok: boolean, stdout: string, stderr: string }>, processPort?: ProcessPort }} [options={}]
     */
    constructor(data?: Partial<GateApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions> & {
        runner?: (cmd: string, cwd: string) => Promise<{
            ok: boolean;
            stdout: string;
            stderr: string;
        }>;
        processPort?: ProcessPort;
    });
    /** @type {string} Target directory */ dir: string;
    /** @type {boolean} Fast local mode */ fast: boolean;
    /** @type {import('../config/InspectConfig.js').InspectConfig | undefined} Injected inspect configuration */
    config: import("../config/InspectConfig.js").InspectConfig | undefined;
    /** @type {((cmd: string, cwd: string) => Promise<{ ok: boolean, stdout: string, stderr: string }>) | undefined} Injected command runner */
    $runner: ((cmd: string, cwd: string) => Promise<{
        ok: boolean;
        stdout: string;
        stderr: string;
    }>) | undefined;
    /** @type {ProcessPort} Injected platform process port */
    $process: ProcessPort;
    /**
     * Executes a shell command via injected runner or ProcessPort.
     * @param {string} cmd
     * @returns {Promise<{ ok: boolean, stdout: string, stderr: string }>}
     * @private
     */
    private _exec;
    /**
     * Runs fail-fast Gate stages.
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
     */
    run(): AsyncGenerator<import("@nan0web/ui").Intent, import("@nan0web/ui").ResultIntent, any>;
}
import { ModelAsApp } from '@nan0web/ui';
import { ProcessPort } from '../../ports/ProcessPort.js';
