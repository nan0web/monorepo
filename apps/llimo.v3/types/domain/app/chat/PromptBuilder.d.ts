/**
 * PromptBuilder — composes system prompt, workflows, and cascading AGENTS.md rules.
 */
export class PromptBuilder {
    /**
     * Resolves system locale code (e.g. 'uk', 'en') from environment variables.
     * Checks LOCALE → LC_ALL → LANG, falling back to 'en'.
     * @param {Record<string, string | undefined>} [env]
     * @returns {string}
     */
    static resolveSystemLocale(env?: Record<string, string | undefined>): string;
    /**
     * Builds compact command index strings for <!--TOOLS_LIST--> and <!--TOOLS_MD-->.
     * @param {Array<any>} [commands]
     * @returns {{ toolsList: string, toolsMd: string }}
     */
    static buildToolsIndex(commands?: Array<any>): {
        toolsList: string;
        toolsMd: string;
    };
    /** @param {{ db?: any, t?: Function, pipeline?: boolean, pipelinePhase?: string, pipelineWorkflows?: string[], workspaceRoot?: string, commands?: Array<any> }} [options] */
    constructor(options?: {
        db?: any;
        t?: Function;
        pipeline?: boolean;
        pipelinePhase?: string;
        pipelineWorkflows?: string[];
        workspaceRoot?: string;
        commands?: Array<any>;
    });
    db: any;
    t: Function;
    pipeline: boolean;
    pipelinePhase: string | undefined;
    pipelineWorkflows: string[] | undefined;
    workspaceRoot: string | undefined;
    commands: any[];
    _platformRegistry: {
        workflows: {};
        inspectors: {};
    } | null;
    /**
     * Loads and composes cascading AGENTS.md rules via @nan0web/cnai AgentsDocument.
     * @param {string} [entryPath='AGENTS.md'] Entry AGENTS.md path
     * @returns {Promise<{ system: string, user: string, rules: any[], trace: any }>}
     */
    loadAgentsCascade(entryPath?: string): Promise<{
        system: string;
        user: string;
        rules: any[];
        trace: any;
    }>;
    /**
     * Detects whether workspace is NaN•Web / scaffold request and resolves current phase.
     * @param {string} input
     * @returns {Promise<{ isNan0Web: boolean, isScaffoldRequest: boolean, currentPhase: string }>}
     */
    detectContext(input: string): Promise<{
        isNan0Web: boolean;
        isScaffoldRequest: boolean;
        currentPhase: string;
    }>;
    /**
     * Detects current pipeline phase from working directory.
     * @param {boolean} isNan0Web
     * @returns {Promise<string>}
     */
    detectPhaseFromFs(isNan0Web: boolean): Promise<string>;
    /**
     * Builds the full system prompt from system.md, workflows index, and lazy workflows.
     * @param {string} [locale='en']
     * @param {{ input?: string, workflow?: string | string[], pipeline?: boolean, userLang?: string }} [ctx]
     * @returns {Promise<string>}
     */
    buildSystemPrompt(locale?: string, ctx?: {
        input?: string;
        workflow?: string | string[];
        pipeline?: boolean;
        userLang?: string;
    }): Promise<string>;
    /**
     * Collects compact workflow filenames from platform registry and DB.
     * @param {string} locale
     * @returns {Promise<Set<string>>}
     */
    collectWorkflowIndex(locale: string): Promise<Set<string>>;
    /**
     * Resolves workflows to load eagerly: explicit ctx.workflow, pipelineWorkflows, or --pipeline.
     * @param {{ input?: string, workflow?: string | string[], pipeline?: boolean }} ctx
     * @returns {Promise<string[]>}
     */
    resolveWorkflowList(ctx?: {
        input?: string;
        workflow?: string | string[];
        pipeline?: boolean;
    }): Promise<string[]>;
    /**
     * Loads a workflow markdown file from registry or DB fallback.
     * @param {string} name
     * @param {string} [locale='uk']
     * @returns {Promise<string>}
     */
    loadWorkflow(name: string, locale?: string): Promise<string>;
    /**
     * Scans workspace packages for nan0web.nan0 workflow/inspector manifests.
     * @returns {Promise<{ workflows: Record<string, string>, inspectors: Record<string, string> }>}
     */
    getPlatformRegistry(): Promise<{
        workflows: Record<string, string>;
        inspectors: Record<string, string>;
    }>;
}
