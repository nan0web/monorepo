/**
 * Builds a tar + gpg --symmetric command to pack a directory into an encrypted .gpg bundle.
 * @param {{ dir: string, out: string }} opts
 * @returns {string}
 */
export function buildBundlePackSteps({ dir, out }: {
    dir: string;
    out: string;
}): string;
/**
 * Builds a gpg -d + tar command to unpack an encrypted .gpg bundle and restore .gnupg permissions.
 * @param {{ input: string, dir?: string }} opts
 * @returns {string}
 */
export function buildBundleUnpackSteps({ input, dir }: {
    input: string;
    dir?: string;
}): string;
