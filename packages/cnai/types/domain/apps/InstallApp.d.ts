/**
 * InstallApp — Cross-Editor Installer for @nan0web/ai (MCP servers & Skills).
 */
export class InstallApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        description: string;
        discovering: string;
        installing: string;
        installed: string;
        skills_synced: string;
        rule_synced: string;
        complete: string;
        editor: string;
        status: string;
        config_path: string;
        configured: string;
        not_detected: string;
    };
    static global: {
        type: string;
        help: string;
        alias: string;
        default: boolean;
    };
    static mcp: {
        type: string;
        help: string;
        default: boolean;
    };
    static skills: {
        type: string;
        help: string;
        default: boolean;
    };
    static rules: {
        type: string;
        help: string;
        default: boolean;
    };
    static lang: {
        type: string;
        help: string;
        alias: string;
        default: string;
    };
    static remote: {
        type: string;
        help: string;
        default: boolean;
    };
    static storeLegacy: {
        type: string;
        help: string;
        default: boolean;
    };
    /**
     * @param {Partial<InstallApp>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<InstallApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {boolean} Install skills globally */ global: boolean;
    /** @type {boolean} Register MCP server */ mcp: boolean;
    /** @type {boolean} Sync skills */ skills: boolean;
    /** @type {boolean} Sync global cascade rule */ rules: boolean;
    /** @type {string} Target locale */ lang: string;
    /** @type {boolean} Fetch remote workflows */ remote: boolean;
    /** @type {boolean} Keep legacy skills */ storeLegacy: boolean;
    /** @type {typeof fetch} Injected fetch implementation */ $fetch: typeof fetch;
    /** @type {Record<string, string | undefined>} Injected environment variables */ $env: Record<string, string | undefined>;
    /**
     * Returns canonical nan0web-knowledge MCP server declaration.
     * @returns {Record<string, object>}
     */
    getMcpServers(): Record<string, object>;
    /**
     * Safely merges nan0web-knowledge MCP configuration into target editor config.
     * @param {import('../utils/EditorDetector.js').EditorDef} editor
     * @param {EditorDetector} detector
     * @returns {Promise<boolean>}
     */
    configureMcp(editor: import("../utils/EditorDetector.js").EditorDef, detector: EditorDetector): Promise<boolean>;
    /**
     * Syncs resolved workflows into the target editor directory and removes legacy skills.
     * @param {import('../utils/EditorDetector.js').EditorDef} editor
     * @param {import('../agents/WorkflowSync.js').WorkflowFile[]} workflows
     * @param {string[]} [legacyNames]
     * @returns {Promise<{ count: number, removed: number, targetDir: string | null }>}
     */
    syncSkills(editor: import("../utils/EditorDetector.js").EditorDef, workflows: import("../agents/WorkflowSync.js").WorkflowFile[], legacyNames?: string[]): Promise<{
        count: number;
        removed: number;
        targetDir: string | null;
    }>;
    /**
     * Returns canonical global cascade AGENTS.md rule content.
     * @returns {string}
     */
    getGlobalRuleContent(): string;
    /**
     * Syncs global cascade AGENTS.md rule into the target editor.
     * @param {import('../utils/EditorDetector.js').EditorDef} editor
     * @returns {Promise<string | null>}
     */
    syncGlobalRule(editor: import("../utils/EditorDetector.js").EditorDef): Promise<string | null>;
    /**
     * Prepares workflows, remote cache, and legacy skill list before editor loop.
     * @returns {Promise<{ workflows: import('../agents/WorkflowSync.js').WorkflowFile[], legacyNames: string[], previous: Map<string, import('../agents/SkillManifest.js').ManifestEntry>, manifestUri: string, manifest: SkillManifest, locale: string }>}
     */
    prepareWorkflows(): Promise<{
        workflows: import("../agents/WorkflowSync.js").WorkflowFile[];
        legacyNames: string[];
        previous: Map<string, import("../agents/SkillManifest.js").ManifestEntry>;
        manifestUri: string;
        manifest: SkillManifest;
        locale: string;
    }>;
    /**
     * Run the installer.
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
     */
    run(): AsyncGenerator<import("@nan0web/ui").Intent, import("@nan0web/ui").ResultIntent, any>;
}
import { ModelAsApp } from '@nan0web/ui';
import { EditorDetector } from '../utils/EditorDetector.js';
import { SkillManifest } from '../agents/SkillManifest.js';
