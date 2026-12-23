/**
 * @typedef {Object} WorkflowFile
 * @property {string} name
 * @property {string} content
 * @property {string} locale
 * @property {string} source
 */
/**
 * @typedef {Object} RepoRef
 * @property {string} owner
 * @property {string} repo
 * @property {string} branch
 */
/**
 * WorkflowSync — resolves locale, cascades workflow sources, and fetches remote updates.
 */
export class WorkflowSync extends Model {
    /**
     * @param {Partial<WorkflowSync>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions & { db?: any, fetch?: typeof fetch }>} [options]
     */
    constructor(data?: Partial<WorkflowSync>, options?: Partial<import("@nan0web/types").ModelOptions & {
        db?: any;
        fetch?: typeof fetch;
    }>);
    /** @type {any} Injected database provider */ $db: any;
    /** @type {typeof fetch} Injected fetch implementation */ $fetch: typeof fetch;
    /**
     * Resolves target locale from explicit flag, @ws/AGENTS.md, or LANG env.
     * @param {string} [explicitLang]
     * @param {Record<string, string | undefined>} [env]
     * @returns {Promise<string>}
     */
    resolveLocale(explicitLang?: string, env?: Record<string, string | undefined>): Promise<string>;
    /**
     * Parses GitHub owner/repo from package.json repository field.
     * @param {Record<string, any> | null} pkg
     * @returns {RepoRef | null}
     */
    parseRepoSlug(pkg: Record<string, any> | null): RepoRef | null;
    /**
     * Fetches workflow markdown files for a locale from GitHub into cache.
     * @param {string} locale
     * @param {string} cacheBaseUri
     * @returns {Promise<WorkflowFile[]>}
     */
    fetchRemote(locale: string, cacheBaseUri: string): Promise<WorkflowFile[]>;
    /**
     * Fetches a single locale directory (recursively) from GitHub Contents API.
     * @param {RepoRef} repo
     * @param {string} locale
     * @param {string} cacheBaseUri
     * @param {string} [relPrefix]
     * @returns {Promise<WorkflowFile[]>}
     */
    fetchLocaleDir(repo: RepoRef, locale: string, cacheBaseUri: string, relPrefix?: string): Promise<WorkflowFile[]>;
    /**
     * Collects workflow files using source cascade with English fallback.
     * @param {string} locale
     * @param {string} cacheBaseUri
     * @returns {Promise<WorkflowFile[]>}
     */
    collectWorkflows(locale: string, cacheBaseUri: string): Promise<WorkflowFile[]>;
    /**
     * Reads markdown files recursively from a virtual directory without overwriting higher-priority entries.
     * @param {string} dir
     * @param {string} locale
     * @param {Map<string, WorkflowFile>} target
     * @param {string} [relPrefix]
     * @returns {Promise<void>}
     */
    readDirIntoMap(dir: string, locale: string, target: Map<string, WorkflowFile>, relPrefix?: string): Promise<void>;
}
export type WorkflowFile = {
    name: string;
    content: string;
    locale: string;
    source: string;
};
export type RepoRef = {
    owner: string;
    repo: string;
    branch: string;
};
import { Model } from '@nan0web/types';
