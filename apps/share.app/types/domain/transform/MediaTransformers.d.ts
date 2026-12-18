/**
 * Base contract for all media/content transformers in TransformPipeline.
 */
export class BaseTransformer {
    /**
     * @param {Record<string, any>} [options={}]
     */
    constructor(options?: Record<string, any>);
    /** @type {ArtifactKind} */
    from: ArtifactKind;
    /** @type {ArtifactKind} */
    to: ArtifactKind;
    /** @type {number} */
    cost: number;
    /**
     * Estimates resource cost for running this transformer.
     * @param {Artifact} _artifact
     * @param {PipelineContext} [_context]
     * @returns {number}
     */
    estimateCost(_artifact: Artifact, _context?: PipelineContext): number;
    /**
     * @param {Artifact} _artifact
     * @param {PipelineContext} [_context]
     * @returns {AsyncGenerator<Intent, Artifact | null, any>}
     */
    run(_artifact: Artifact, _context?: PipelineContext): AsyncGenerator<Intent, Artifact | null, any>;
}
/**
 * Downloads subtitles for a remote URL.
 */
export class UrlToSubtitlesTransformer extends BaseTransformer {
}
/**
 * Parses downloaded subtitles into a normalized transcript Artifact and cleans up temp file via DB.
 */
export class SubtitlesToTranscriptTransformer extends BaseTransformer {
}
/**
 * Downloads audio stream from a URL.
 */
export class UrlToAudioTransformer extends BaseTransformer {
    /**
     * @param {Artifact} artifact
     * @returns {AsyncGenerator<Intent, Artifact | null, any>}
     */
    run(artifact: Artifact): AsyncGenerator<Intent, Artifact | null, any>;
}
/**
 * Downloads video stream from a URL.
 */
export class UrlToVideoTransformer extends BaseTransformer {
    /**
     * @param {Artifact} artifact
     * @returns {AsyncGenerator<Intent, Artifact | null, any>}
     */
    run(artifact: Artifact): AsyncGenerator<Intent, Artifact | null, any>;
}
/**
 * Extracts audio track from a video artifact via injected splitter.
 */
export class VideoToAudioTransformer extends BaseTransformer {
    /**
     * @param {Artifact} artifact
     * @returns {AsyncGenerator<Intent, Artifact | null, any>}
     */
    run(artifact: Artifact): AsyncGenerator<Intent, Artifact | null, any>;
}
/**
 * Converts audio artifact into transcript via injected AsyncGenerator STT function.
 */
export class SpeechToTextTransformer extends BaseTransformer {
}
/**
 * Translates a transcript Artifact to the target language using configured translator or AiStrategy.
 */
export class TranscriptTranslateTransformer extends BaseTransformer {
}
export type Artifact = import("./TransformPipeline.js").Artifact;
export type ArtifactKind = import("./TransformPipeline.js").ArtifactKind;
export type PipelineContext = import("./TransformPipeline.js").PipelineContext;
export type Intent = import("@nan0web/ui").Intent;
