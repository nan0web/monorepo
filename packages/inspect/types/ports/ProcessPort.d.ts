/**
 * ProcessPort — Platform-specific adapter for executing shell commands outside domain with streaming support.
 */
export class ProcessPort {
    /**
     * Runs a command in the given working directory with streaming onData progress callback.
     * @param {string} cmd
     * @param {string} [cwd='.']
     * @param {number} [timeout=15000]
     * @param {(event: { stream: 'stdout' | 'stderr', chunk: string }) => void} [onData]
     * @returns {Promise<{ ok: boolean, stdout: string, stderr: string }>}
     */
    run(cmd: string, cwd?: string, timeout?: number, onData?: (event: {
        stream: "stdout" | "stderr";
        chunk: string;
    }) => void): Promise<{
        ok: boolean;
        stdout: string;
        stderr: string;
    }>;
}
