export class InspectorApp extends ModelAsApp {
    static alias: string;
    static UI: {
        title: string;
        description: string;
        stepCapped: string;
        unknownCommand: string;
    };
    static command: {
        type: typeof ModelAsApp;
        help: string;
        options: (typeof PhaseAuditor | typeof CircularDependencyAuditor | typeof ArchitectureAuditor | typeof SnapshotAuditor | typeof BuildWorkflowsApp | typeof ReleaseAuditor | typeof ListAuditorsApp | typeof FastApiApp | typeof InstallApp | typeof DoctorApp | typeof GateApp | typeof OlmuiThemingAuditor)[];
        default: typeof ArchitectureAuditor;
        positional: boolean;
    };
    static dir: {
        type: string;
        help: string;
        positional: boolean;
        default: string;
    };
    static fix: {
        type: string;
        help: string;
        default: boolean;
    };
    /**
     * @param {Partial<InspectorApp>} [data]
     * @param {Partial<import('@nan0web/ui').ModelAsAppOptions>} [options]
     */
    constructor(data?: Partial<InspectorApp>, options?: Partial<import("@nan0web/ui").ModelAsAppOptions>);
    /** @type {AuditorModel | string} Auditor model or command alias */ command: AuditorModel | string;
    /** @type {string} Target directory */ dir: string;
    /** @type {boolean} Automatically apply fixes */ fix: boolean;
    /** @type {import('../index.js').LanguagePlatform} Language platform */ platform: import("../index.js").LanguagePlatform;
    /** @type {InspectConfig} Injected inspect configuration */ config: InspectConfig;
    /**
     * Detects the project platform based on configuration files and loads InspectConfig.
     */
    init(): Promise<void>;
    /**
     * @returns {AsyncGenerator<import('@nan0web/ui').Intent, import('@nan0web/ui').ResultIntent, any>}
     */
    run(): AsyncGenerator<import("@nan0web/ui").Intent, import("@nan0web/ui").ResultIntent, any>;
}
import { ModelAsApp } from '@nan0web/ui';
import { AuditorModel } from '../AuditorModel.js';
import { InspectConfig } from '../config/InspectConfig.js';
import { PhaseAuditor } from './PhaseAuditor.js';
import { CircularDependencyAuditor } from './CircularDependencyAuditor.js';
import { ArchitectureAuditor } from './ArchitectureAuditor.js';
import { SnapshotAuditor } from '@nan0web/ui/inspect';
import { BuildWorkflowsApp } from './BuildWorkflowsApp.js';
import { ReleaseAuditor } from './ReleaseAuditor.js';
import { ListAuditorsApp } from './ListAuditorsApp.js';
import { FastApiApp } from './FastApiApp.js';
import { InstallApp } from './InstallApp.js';
import { DoctorApp } from './DoctorApp.js';
import { GateApp } from './GateApp.js';
import { OlmuiThemingAuditor } from '@nan0web/ui/inspect';
