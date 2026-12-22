export function applyPatch(original: any, patchText: any): string;
/**
 * ChatSessionModel — thin OLMUI orchestrator delegating to chat/* modules.
 */
export class ChatSessionModel extends AiModelAsApp {
    static alias: string;
    static commands: (typeof GetCommand)[];
    static UI: {
        welcome: string;
        welcome_continue: string;
        errorNoAi: string;
        errorNoDb: string;
        errorNoChatDb: string;
        errorSavingMeta: string;
        confirm_execute_command: string;
        confirm_save_files: string;
        files_to_save: string;
        no_strategic_cascade: string;
        continue_loading: string;
        continue_replay: string;
        continue_healing: string;
        continue_resend: string;
        continue_no_session: string;
        continue_no_messages: string;
        continue_from_message: string;
        select_message_help: string;
        invalid_from_index: string;
        trying_model: string;
        model_failed: string;
        file_changes_discarded: string;
        saved_file: string;
        syntax_error: string;
        files_not_saved: string;
        loading_workflow: string;
        workflow_loaded: string;
        workflow_not_found: string;
        executing_command: string;
        command_succeeded: string;
        command_failed: string;
        skipped_command: string;
        executing_test_suite: string;
        tests_passed: string;
        tests_failed: string;
        running_linter: string;
        lint_passed: string;
        lint_failed: string;
        running_validator: string;
        validator_passed: string;
        validator_failed: string;
        streaming: string;
        streaming_finished: string;
        packing_input: string;
        refreshing_models: string;
        building_prompt: string;
        injected_files_summary: string;
        session_logs_saved: string;
        prompt_details: string;
        metrics_summary: string;
        skipping_model_context_overflow: string;
        run_tests_option: string;
        run_lint_option: string;
        run_validate_option: string;
        continue_session_option: string;
        verification_help: string;
        auto_verify_running: string;
        auto_verify_passed: string;
        auto_verify_failed: string;
        auto_verify_exhausted: string;
        auto_verify_progress: string;
        auto_verify_degradation: string;
        auto_verify_switching_model: string;
        auto_verify_aborted_degradation: string;
        auto_verify_prompt: string;
        llmErrorFormatValidation: string;
    };
    static id: {
        help: string;
        default: null;
        type: string;
    };
    static date: {
        help: string;
        default: null;
        type: DateConstructor;
    };
    static input: {
        help: string;
        default: string;
        type: string;
        positional: boolean;
    };
    static model: {
        help: string;
        default: string;
    };
    static logsPath: {
        help: string;
        default: string;
    };
    static status: {
        help: string;
        default: string;
    };
    static communication: {
        help: string;
        default: string;
    };
    static workflow: {
        help: string;
        alias: string;
        multiple: boolean;
        type: string;
        default: () => never[];
    };
    static autoVerify: {
        help: string;
        alias: string;
        type: string;
        default: boolean;
    };
    static maxRetries: {
        help: string;
        type: string;
        default: number;
    };
    static continue: {
        help: string;
        alias: string;
        type: string;
        default: boolean;
    };
    static from: {
        help: string;
        alias: string;
        type: string;
        default: number;
    };
    static messages: {
        help: string;
        alias: string;
        type: string;
        default: boolean;
    };
    static verbose: {
        help: string;
        alias: string;
        type: string;
        default: boolean;
    };
    static applyPatch(original: any, patchText: any): string;
    /**
     * @param {Partial<ChatSessionModel> | Record<string, any>} [data]
     * @param {Partial<import('./AiModelAsApp.js').AiModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<ChatSessionModel> | Record<string, any>, options?: Partial<import("./AiModelAsApp.js").AiModelAsAppOptions>);
    /** @type {Map<string, number>} */ injectedFiles: Map<string, number>;
    /** @type {Map<string, typeof Command>} */ commandsRegistry: Map<string, typeof Command>;
    statsBaseDir: any;
    savedFiles: any[];
    _currentModelIndex: number;
    _previousFailCount: number;
    _degradationCount: number;
    _tddAttempts: number;
    _promptBuilder: PromptBuilder;
    _inputPacker: InputPacker;
    _testRunner: TestRunner;
    buildSystemPrompt(locale?: string): Promise<string>;
    loadWorkflow(name: any, locale?: string): Promise<string>;
    getPlatformRegistry(): Promise<{
        workflows: Record<string, string>;
        inspectors: Record<string, string>;
    }>;
    resolvePaths(relativePath: any): Promise<{
        path: string;
        isDb: boolean;
    }[]>;
    packInput(input: any): Promise<string>;
    formatOneLineSummary(text: any): string;
    runShortestPathTests(files: any): Promise<{
        success: boolean;
        output: string;
        failCount: number;
    }>;
    getCorrespondingTestFiles(files: any): Promise<string[]>;
    detectTestRunner(): Promise<string>;
    runTestFile(runner: any, file: any): Promise<any>;
    countFailures(output: any): number;
    extractErrors(output: any): string;
    isStackTraceOrErrorLine(line: any): boolean;
    loadSessionHistory(sessionDb: any): Promise<{
        role: string;
        content: string;
    }[]>;
    logTrace(event: any): Promise<void>;
    processInput(ctx: any): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").Intent, string | boolean, any>;
    processFileChanges(parsed: any): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").Intent, number | boolean | string[], any>;
    processRequests(parsed: any, modifiedFiles: any, ctx: any): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").Intent, boolean | import("@nan0web/ui/src/core/Intent.js").ResultIntent, any>;
    resetTddState(): void;
    runAutoVerify(modifiedFiles: any, ctx: any): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, "break" | "continue", unknown>;
    input: string | undefined;
    maxRetries: number | undefined;
    runVerificationMenu(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent, void, unknown>;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | (import("@nan0web/ui/src/core/Intent.js").ResultIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui/src/core/Intent.js").AskIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui/src/core/Intent.js").ProgressIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui/src/core/Intent.js").LogIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui/src/core/Intent.js").RenderIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui").AgentIntent & import("@nan0web/ui").IntentFiles & import("@nan0web/ui").IntentBase), any, any>;
    id: any;
    date: any;
    _currentDb: any;
}
export class VerificationActionModel extends ModelAsApp {
    constructor(data?: {}, options?: {});
    key: any;
    cmd: any;
    labelKey: any;
    runningKey: any;
    passedKey: any;
    failedKey: any;
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
    formatOneLineSummary(text: any): any;
}
import { AiModelAsApp } from './AiModelAsApp.js';
import { Command } from './commands/index.js';
import { PromptBuilder } from './chat/PromptBuilder.js';
import { InputPacker } from './chat/InputPacker.js';
import { TestRunner } from './chat/TestRunner.js';
import { GetCommand } from './commands/index.js';
import { ModelAsApp } from '@nan0web/ui';
