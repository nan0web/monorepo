/**
 * Cross-platform desktop notifier (macOS, Windows, Linux) with zero external deps.
 */
export class Notifier {
    /**
     * @param {{ platform?: string, exec?: (cmd: string, args: string[]) => Promise<any> }} [options]
     */
    constructor(options?: {
        platform?: string;
        exec?: (cmd: string, args: string[]) => Promise<any>;
    });
    platform: string;
    exec: (cmd: string, args: string[]) => Promise<any>;
    /**
     * Sends a desktop notification on macOS, Windows, or Linux.
     * @param {{ title: string, body: string }} payload
     * @returns {Promise<void>}
     */
    notify({ title, body }: {
        title: string;
        body: string;
    }): Promise<void>;
}
