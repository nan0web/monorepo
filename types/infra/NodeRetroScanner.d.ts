/**
 * Node.js filesystem + git/pnpm implementation of RetroScannerPort.
 */
export class NodeRetroScanner extends RetroScannerPort {
    /** @param {DBFS} [db] */
    constructor(db?: DBFS);
    db: DBFS;
    /** @override */
    override exists(dir: any): Promise<boolean>;
    /** @override */
    override readText(filePath: any): Promise<string | null>;
    /** @override */
    override findGitRepos(rootDir: any, maxDepth?: number): Promise<any[]>;
    /** @override */
    override collectRepoCommits(repoDir: any, rootDir: any, sinceIso: any, dayStartHour: any): any[];
    /** @override */
    override collectRepoDirty(repoDir: any, rootDir: any): {
        repo: string;
        files: {
            status: string;
            path: string;
        }[];
        added: number;
        deleted: number;
    } | null;
    /** @override */
    override collectModifiedFiles(rootDir: any, sinceMs: any, { dayStartHour, excludes }?: {
        dayStartHour?: number | undefined;
        excludes?: never[] | undefined;
    }): Promise<any[]>;
    /** @override */
    override collectNpmReleases(pkgDirs: any, rootDir: any, sinceMs: any): Promise<{
        name: any;
        version: string;
        publishedAt: any;
    }[]>;
}
import { RetroScannerPort } from '../ports/RetroScannerPort.js';
import DBFS from '@nan0web/db-fs';
