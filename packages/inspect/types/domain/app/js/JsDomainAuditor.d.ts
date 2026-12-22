export class JsDomainAuditor extends DomainAuditor {
    /**
     * Checks constructor JSDoc for Partial<...> on data and ModelOptions / ModelAsAppOptions.
     * @param {string} classBody
     * @param {RegExpExecArray | null} ctorMatch
     * @param {string} className
     * @param {string} file
     * @param {import('@nan0web/i18n').TFunction} t
     * @returns {{ level: 'error' | 'warn', message: string } | null}
     */
    _checkModelOptionsJsDoc(classBody: string, ctorMatch: RegExpExecArray | null, className: string, file: string, t: import("@nan0web/i18n").TFunction): {
        level: "error" | "warn";
        message: string;
    } | null;
    /**
     * Checks constructor field JSDoc, hardcoded initialization, and this._ duplication.
     * @param {string} classBody
     * @param {string} ctorBody
     * @param {string[]} staticFields
     * @param {string} className
     * @param {string} file
     * @param {import('@nan0web/i18n').TFunction} t
     * @returns {Array<{ level: 'error' | 'warn', check: string, field: string, error: string }>}
     */
    _checkConstructorFields(classBody: string, ctorBody: string, staticFields: string[], className: string, file: string, t: import("@nan0web/i18n").TFunction): Array<{
        level: "error" | "warn";
        check: string;
        field: string;
        error: string;
    }>;
    /**
     * Validates a single static schema field inside constructor.
     * @param {string} classBody
     * @param {string} ctorBody
     * @param {string} fieldName
     * @param {boolean} hasSuper
     * @param {Record<string, any>} rules
     * @param {string} className
     * @param {string} file
     * @param {import('@nan0web/i18n').TFunction} t
     * @param {Array<{ level: 'error' | 'warn', check: string, field: string, error: string }>} findings
     */
    _checkStaticFieldInCtor(classBody: string, ctorBody: string, fieldName: string, hasSuper: boolean, rules: Record<string, any>, className: string, file: string, t: import("@nan0web/i18n").TFunction, findings: Array<{
        level: "error" | "warn";
        check: string;
        field: string;
        error: string;
    }>): void;
    /**
     * @param {string} dir
     * @param {string[]} [collected]
     * @returns {Promise<string[]>}
     */
    _collectJsFiles(dir: string, collected?: string[]): Promise<string[]>;
    /**
     * @param {import('../DomainAuditor.js').DomainError[]} errors
     * @param {import('@nan0web/i18n').TFunction} t
     */
    checkPlatformDomain(errors: import("../DomainAuditor.js").DomainError[], t: import("@nan0web/i18n").TFunction): AsyncGenerator<void | import("@nan0web/ui/src/core/Intent.js").ShowIntent | (import("@nan0web/ui/src/core/Intent.js").AskIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui/src/core/Intent.js").ProgressIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui/src/core/Intent.js").LogIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui/src/core/Intent.js").RenderIntent & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui").AgentIntent & import("@nan0web/ui").IntentFiles & import("@nan0web/ui").IntentBase) | (import("@nan0web/ui/src/core/Intent.js").ResultIntent & import("@nan0web/ui").IntentBase), {
        domain: {
            violations: import("../DomainAuditor.js").DomainError[];
        };
    }, unknown>;
    /**
     * Verifies that packages with ModelAsApp / static UI declare @nan0web/i18n and data/_/t.
     * @param {Record<string, any>} pkg
     * @param {string} uiFile
     * @param {import('./DomainAuditor.js').DomainError[]} errors
     * @param {import('@nan0web/i18n').TFunction} t
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, void, any>}
     */
    _checkPackageI18n(pkg: Record<string, any>, uiFile: string, errors: any[], t: import("@nan0web/i18n").TFunction): AsyncGenerator<import("@nan0web/ui").Intent, void, any>;
}
import { DomainAuditor } from '../DomainAuditor.js';
