/**
 * Git CLI transport port for conflict-free message synchronization.
 */
export class GitTransport {
    /**
     * @param {{ cwd?: string, execGit?: (args: string[], cwd: string) => Promise<string> }} [options]
     */
    constructor(options?: {
        cwd?: string;
        execGit?: (args: string[], cwd: string) => Promise<string>;
    });
    cwd: string;
    execGit: (args: string[], cwd: string) => Promise<string>;
    /**
     * Stages, commits, and pushes a single file (auto-rebases once if remote is ahead).
     * @param {string} filePath
     * @param {string} message
     * @returns {Promise<{ ok: boolean }>}
     */
    commitAndPush(filePath: string, message: string): Promise<{
        ok: boolean;
    }>;
    /**
     * Fetches remote updates, detects new .md files, and runs git pull --rebase.
     * @returns {Promise<string[]>} List of newly pulled .md file paths
     */
    fetchAndPullRebase(): Promise<string[]>;
}
