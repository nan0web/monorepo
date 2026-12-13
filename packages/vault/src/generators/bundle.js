/**
 * Escapes single quotes for safe POSIX shell single-quoted literals.
 * @param {string} val
 * @returns {string}
 */
function shQuote(val) {
	return `'${String(val).replace(/'/g, "'\\''")}'`
}

/**
 * Builds a tar + gpg --symmetric command to pack a directory into an encrypted .gpg bundle.
 * @param {{ dir: string, out: string }} opts
 * @returns {string}
 */
export function buildBundlePackSteps({ dir, out }) {
	if (!dir || !out) {
		throw new Error('Both `dir` and `out` are required for bundle pack')
	}
	return `tar -cf - -C ${shQuote(dir)} . | gpg --symmetric --cipher-algo AES256 -o ${shQuote(out)}`
}

/**
 * Builds a gpg -d + tar command to unpack an encrypted .gpg bundle and restore .gnupg permissions.
 * @param {{ input: string, dir?: string }} opts
 * @returns {string}
 */
export function buildBundleUnpackSteps({ input, dir = '.' }) {
	if (!input) {
		throw new Error('`input` is required for bundle unpack')
	}
	const target = shQuote(dir)
	const gnupgDir = `${dir.replace(/\/+$/, '')}/.gnupg`
	const qGnupg = shQuote(gnupgDir)
	return [
		`mkdir -p ${target}`,
		`gpg -d ${shQuote(input)} | tar -xf - -C ${target}`,
		`if [ -d ${qGnupg} ]; then chmod 700 ${qGnupg} && find ${qGnupg} -type f -exec chmod 600 {} +; fi`,
	].join(' && ')
}
