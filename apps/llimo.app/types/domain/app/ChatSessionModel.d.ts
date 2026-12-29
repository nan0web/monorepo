export function applyPatch(original: any, patchText: any): string;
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
        file_not_found: string;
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
    static prompt: {
        help: string;
        alias: string;
        default: string;
        type: string;
    };
    static model: {
        help: string;
        default: string;
    };
    static llmLang: {
        help: string;
        default: string;
        type: string;
    };
    static lang: {
        help: string;
        default: () => string;
        type: string;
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
    static msg: {
        help: string;
        default: string;
        type: string;
    };
    static out: {
        help: string;
        default: string;
        type: string;
    };
    static format: {
        help: string;
        default: string;
        type: string;
    };
    static all: {
        help: string;
        type: string;
        default: boolean;
    };
    static verbose: {
        help: string;
        alias: string;
        type: string;
        default: boolean;
    };
    static refreshModels: {
        help: string;
        type: string;
        default: boolean;
    };
    static applyPatch(original: any, patchText: any): string;
    /**
     * @param {Partial<ChatSessionModel> | Record<string, any>} [data]
     * @param {Partial<import('./AiModelAsApp.js').AiModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<ChatSessionModel> | Record<string, any>, options?: Partial<import("./AiModelAsApp.js").AiModelAsAppOptions>);
    /** @type {boolean} Force refresh models cache */ refreshModels: boolean;
    /** @type {Array<typeof Command>} Available chat commands */ commands: Array<typeof Command>;
    /** @type {string | null} Unique identifier for the chat session */ id: string | null;
    /** @type {Date | string | null} Date of chat */ date: Date | string | null;
    /** @type {string} Initial input prompt or path to file */ input: string;
    /** @type {string} Explicit text prompt */ prompt: string;
    /** @type {string} AI model override for the session */ model: string;
    /** @type {string} Language for system prompt sent to LLM */ llmLang: string;
    /** @type {string} User language for UI, @title, @error and workflows */ lang: string;
    /** @type {string} Absolute path to the directory hosting the chat artifacts */ logsPath: string;
    /** @type {string} Current status of the execution */ status: string;
    /** @type {string} Communication format */ communication: string;
    /** @type {string[]} Specific workflows to load */ workflow: string[];
    /** @type {boolean} Automatically run tests after file save and retry on failure */ autoVerify: boolean;
    /** @type {number} Maximum number of auto-verify retry cycles */ maxRetries: number;
    /** @type {boolean} Continue from previous failed or interrupted session */ continue: boolean;
    /** @type {number} Continue session from message number */ from: number;
    /** @type {boolean} List messages in session and select where to continue from */ messages: boolean;
    /** @type {string} Message slice filter */ msg: string;
    /** @type {string} Output file path for chat export */ out: string;
    /** @type {string} Output format (md or txt) */ format: string;
    /** @type {boolean} Apply action to all sessions */ all: boolean;
    /** @type {boolean} Show session logs path and verbose details */ verbose: boolean;
    /** @type {Map<string, number>} Injected files and their byte sizes */ injectedFiles: Map<string, number>;
    /** @type {Map<string, typeof Command>} Registered chat boundary commands */ commandsRegistry: Map<string, typeof Command>;
    statsBaseDir: any;
    savedFiles: any[];
    _currentModelIndex: number;
    _previousFailCount: number;
    _degradationCount: number;
    _tddAttempts: number;
    _promptBuilder: PromptBuilder;
    _inputPacker: InputPacker;
    _testRunner: TestRunner;
    _explicitPrompt: boolean;
    _historyCommand: ModelAsApp | null;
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
        role: any;
        content: any;
    }[]>;
    logTrace(event: any): Promise<void>;
    processInput(ctx: any): AsyncGenerator<any, string | boolean | import("@nan0web/ui/src/core/Intent.js").ResultIntent, any>;
    processFileChanges(parsed: any): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").Intent, number | boolean | string[], any>;
    processRequests(parsed: any, modifiedFiles: any, ctx: any): AsyncGenerator<any, boolean | import("@nan0web/ui/src/core/Intent.js").ResultIntent, any>;
    resetTddState(): void;
    runAutoVerify(modifiedFiles: any, ctx: any): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, "continue" | "break", unknown>;
    runVerificationMenu(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent | import("@nan0web/ui/src/core/Intent.js").AskIntent, void, unknown>;
    run(): AsyncGenerator<any, any, any>;
    _currentDb: any;
}
export class VerificationActionModel extends ModelAsApp {
    /**
     * @param {Partial<VerificationActionModel> | Record<string, any>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<VerificationActionModel> | Record<string, any>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    run(): AsyncGenerator<import("@nan0web/ui/src/core/Intent.js").ShowIntent, import("@nan0web/ui/src/core/Intent.js").ResultIntent, unknown>;
    formatOneLineSummary(text: any): any;
}
import { AiModelAsApp } from './AiModelAsApp.js';
import { Command } from './commands/index.js';
import { PromptBuilder } from './chat/PromptBuilder.js';
import { InputPacker } from './chat/InputPacker.js';
import { TestRunner } from './chat/TestRunner.js';
import { ModelAsApp } from '@nan0web/ui';
import { GetCommand } from './commands/index.js';
