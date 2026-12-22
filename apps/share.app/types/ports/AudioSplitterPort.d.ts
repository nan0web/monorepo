/**
 * Node.js Port extending AudioSplitter domain ModelAsApp.
 */
export class AudioSplitterPort extends AudioSplitter {
    /**
     * Resolves a container extension compatible with the probed audio codec for stream copy.
     * @param {string} inputPath
     * @param {string} [codecName='']
     * @returns {string}
     */
    static _resolveSegmentExt(inputPath: string, codecName?: string): string;
    static _splitFallback(inputPath: any, { segmentDuration, outputDir, onProgress, ext: resolvedExt }: {
        segmentDuration: any;
        outputDir: any;
        onProgress: any;
        ext: any;
    }): Promise<string[]>;
    static probeDuration(inputPath: any): Promise<number>;
    static _extractSegment(inputPath: any, startSeconds: any, durationSeconds: any, outputPath: any): Promise<void>;
    /**
     * Extracts audio track from a video file into MP3 format via ffmpeg.
     * @param {string} inputPath
     * @param {string} outputPath
     * @returns {Promise<string>}
     */
    static extractAudio(inputPath: string, outputPath: string): Promise<string>;
    /**
     * Probes audio stream metadata (duration, codecName, bitRate, sampleRate, channels).
     * @param {string} inputPath
     * @returns {Promise<{ duration: number|null, codecName: string, bitRate: number, sampleRate: number, channels: number }>}
     */
    static probeAudioInfo(inputPath: string): Promise<{
        duration: number | null;
        codecName: string;
        bitRate: number;
        sampleRate: number;
        channels: number;
    }>;
    /**
     * Converts audio file to target format (.mp3 or .wav) with real-time ffmpeg progress.
     * @param {string} inputPath
     * @param {string} outputPath
     * @param {{ format?: string, durationSec?: number, onProgress?: Function }} [options={}]
     * @returns {Promise<string>}
     */
    static convertAudio(inputPath: string, outputPath: string, options?: {
        format?: string;
        durationSec?: number;
        onProgress?: Function;
    }): Promise<string>;
}
import { AudioSplitter } from '../domain/AudioSplitter.js';
