/**
 * Polymorphic cost-based graph transformation pipeline (Artifact -> Artifact).
 */
export class TransformPipeline {
    /**
     * Detects artifact kind from URL or file extension.
     * @param {string} input
     * @returns {ArtifactKind}
     */
    static detectArtifactKind(input: string): ArtifactKind;
    /**
     * @param {TransformPipelineOptions} options
     */
    constructor(options: TransformPipelineOptions);
    input: Artifact;
    targetType: ArtifactKind;
    transformers: any[];
    context: PipelineContext;
    /**
     * Estimates cost of a single transformer step.
     * @param {object} step
     * @returns {number}
     */
    _stepCost(step: object): number;
    /**
     * Builds all acyclic transformation routes from fromKind to toKind, sorted by ascending totalCost.
     * @param {ArtifactKind} fromKind
     * @param {ArtifactKind} toKind
     * @returns {TransformerRoute[]}
     */
    planRoutes(fromKind: ArtifactKind, toKind: ArtifactKind): TransformerRoute[];
    /**
     * Executes planned routes in ascending cost order until one succeeds.
     * @returns {AsyncGenerator<Intent, Artifact | null, any>}
     */
    run(): AsyncGenerator<Intent, Artifact | null, any>;
}
export type ArtifactKind = "url" | "video" | "audio" | "subtitles" | "transcript" | "image" | "pdf" | "docx" | "doc" | "xlsx" | "pptx" | "svg" | "document" | "unknown";
export type Intent = import("@nan0web/ui").Intent;
export type DB = import("@nan0web/db").DB;
export type Artifact = {
    /**
     * - Artifact type.
     */
    kind: ArtifactKind;
    /**
     * - Artifact payload or path/URL.
     */
    value: any;
    /**
     * - Optional metadata.
     */
    meta?: Record<string, string | number | boolean>;
};
export type PipelineContext = {
    /**
     * - Injected DB instance.
     */
    db: DB;
    /**
     * - Localization helper.
     */
    t: (key: string, params?: Record<string, string | number>) => string;
    /**
     * - Optional AiStrategy from
     */
    strategy?: object;
};
export type TransformerRoute = {
    /**
     * - Ordered list of transformers.
     */
    steps: Array<object>;
    /**
     * - Sum of estimated costs for this route.
     */
    totalCost: number;
};
export type TransformPipelineOptions = {
    /**
     * - Initial input string or Artifact.
     */
    input: string | Artifact;
    /**
     * - Desired target artifact kind.
     */
    targetType: ArtifactKind;
    /**
     * - Available transformers.
     */
    transformers: Array<object>;
    /**
     * - Pipeline execution context.
     */
    context?: PipelineContext;
};
