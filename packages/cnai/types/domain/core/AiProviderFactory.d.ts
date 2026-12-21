/**
 * Creates an AI SDK provider instance by provider identifier.
 * @param {string} provider
 * @param {Record<string, string | undefined>} [env]
 * @returns {Promise<any>}
 */
export function createAiProvider(provider: string, env?: Record<string, string | undefined>): Promise<any>;
