/**
 * Domain service for Deepgram speech-to-text transcription.
 */
export class DeepgramTranscriptionService {
    /**
     * Maps QualityLevel to Deepgram model name.
     * @param {string} [quality='turbo']
     * @returns {string}
     */
    static resolveModel(quality?: string): string;
    /**
     * Transcribes an audio file via Deepgram API and emits OLMUI progress Intents.
     * @param {DeepgramServiceOptions} options
     * @returns {AsyncGenerator<Intent, { data: object, transcriptPath?: string }, any>}
     */
    static transcribe(options: DeepgramServiceOptions): AsyncGenerator<Intent, {
        data: object;
        transcriptPath?: string;
    }, any>;
}
export type Intent = import("@nan0web/ui").Intent;
export type DB = import("@nan0web/db").DB;
export type QualityLevel = "tiny" | "fast" | "turbo" | "high";
export type DeepgramServiceOptions = {
    /**
     * - Path to audio file in DB.
     */
    url: string;
    /**
     * - Language code or 'auto'.
     */
    language?: string;
    /**
     * - Quality scale (tiny|fast|turbo|high).
     */
    quality?: QualityLevel | string;
    /**
     * - Deepgram API key.
     */
    apiKey?: string;
    /**
     * - Enable speaker diarization.
     */
    diarize?: boolean;
    /**
     * - Audio duration in seconds.
     */
    durationSec?: number;
    /**
     * - Target path in DB to save transcript JSON.
     */
    transcriptPath?: string;
    /**
     * - Injected DB instance.
     */
    db: DB;
    /**
     * - Injected fetch implementation.
     */
    fetch?: typeof globalThis.fetch;
    /**
     * - Optional AiStrategy from
     */
    strategy?: object;
};
