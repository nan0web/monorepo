export class SearchCommand extends Command {
    /**
     * Executes bounded text fallback search, refusing recursive home directory scans.
     * @param {string} query
     * @param {string} searchDir
     * @param {string} workspaceRoot
     * @param {string} ragNote
     * @returns {Promise<string>}
     */
    _runFallbackSearch(query: string, searchDir: string, workspaceRoot: string, ragNote: string): Promise<string>;
}
import { Command } from './Command.js';
