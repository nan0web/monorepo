import { ContainerProfileModel } from '../domain/ContainerProfileModel.js'

/**
 * Escapes single quotes for safe POSIX shell single-quoted literals.
 * @param {string} val
 * @returns {string}
 */
function shQuote(val) {
	return `'${String(val).replace(/'/g, "'\\''")}'`
}

/**
 * Renders POSIX sh header with editable configuration section and internal boundary.
 * @param {ContainerProfileModel} p
 * @returns {string}
 */
function renderHeader(p) {
	return [
		'#!/bin/sh',
		'set -eu',
		'',
		'# === CONFIGURATION (Edit these variables if needed) ===',
		`NAME=${shQuote(p.name)}              # Profile name`,
		`CONTAINER=${shQuote(p.container)} # Path to encrypted .img container`,
		`SIZE=${shQuote(p.size)}                # Volume size used only by 'init'`,
		`MOUNT_POINT=${shQuote(p.mountPoint)}   # Where decrypted volume is mounted`,
		`HOST_ROOT=${shQuote(p.hostRoot)}       # Base directory for bind targets`,
		'',
		'# === INTERNAL (Do not edit below unless customizing mount logic) ===',
		'KEY_FILE="/dev/shm/.${NAME}-key-$$"',
	].join('\n')
}

/**
 * Renders `cmd_mount` with VeraCrypt mount, bind mounts, and documented OverlayFS.
 * @param {ContainerProfileModel} p
 * @returns {string}
 */
function renderMount(p) {
	const lines = [
		'cmd_mount() {',
		'\tmkdir -p "$MOUNT_POINT" "$HOST_ROOT"',
		'\tderive_key',
		'\tveracrypt --text --mount "$CONTAINER" "$MOUNT_POINT" --keyfiles="$KEY_FILE" --password="" --pim=0 --non-interactive',
	]
	if (p.binds.length) {
		lines.push('\t# Bind mounts: expose decrypted folders into HOST_ROOT')
		for (const b of p.binds) {
			const src = `"$MOUNT_POINT"/${shQuote(b.from)}`
			const dst = `"$HOST_ROOT"/${shQuote(b.to)}`
			lines.push(`\tmkdir -p ${src} ${dst}`)
			lines.push(`\tmount --bind ${src} ${dst}`)
		}
	}
	if (p.overlays.length) {
		lines.push(
			'\t# OverlayFS: lowerdir (persistent base) + upperdir (RAM changes in /dev/shm) -> merged (app view)'
		)
		p.overlays.forEach((o, i) => {
			const upper = `"/dev/shm/$NAME-ov-${i}/upper"`
			const work = `"/dev/shm/$NAME-ov-${i}/work"`
			lines.push(`\tmkdir -p ${upper} ${work} ${shQuote(o.merged)}`)
			lines.push(
				`\tmount -t overlay overlay -o "lowerdir="${shQuote(o.lower)}",upperdir=/dev/shm/$NAME-ov-${i}/upper,workdir=/dev/shm/$NAME-ov-${i}/work" ${shQuote(o.merged)}`
			)
		})
	}
	lines.push('}')
	return lines.join('\n')
}

/**
 * Renders `cmd_umount` in reverse order with optional rsync back to lowerdir.
 * @param {ContainerProfileModel} p
 * @returns {string}
 */
function renderUmount(p) {
	const lines = ['cmd_umount() {']
	for (let i = p.overlays.length - 1; i >= 0; i--) {
		const o = p.overlays[i]
		const upper = `"/dev/shm/$NAME-ov-${i}/upper"`
		if (o.syncExistingOnUmount) {
			lines.push('\t# Sync modified existing files from RAM (upperdir) back to persistent lowerdir')
			lines.push(`\tif [ -d ${upper} ]; then`)
			lines.push(
				`\t\trsync -a --existing "/dev/shm/$NAME-ov-${i}/upper/" ${shQuote(`${o.lower}/`)}`
			)
			lines.push('\tfi')
		}
		lines.push(`\tumount ${shQuote(o.merged)} 2>/dev/null || true`)
	}
	for (let i = p.binds.length - 1; i >= 0; i--) {
		const dst = `"$HOST_ROOT"/${shQuote(p.binds[i].to)}`
		lines.push(`\tumount ${dst} 2>/dev/null || true`)
	}
	lines.push('\tveracrypt --text --dismount "$MOUNT_POINT" 2>/dev/null || true')
	lines.push('}')
	return lines.join('\n')
}

/**
 * Renders key derivation, cleanup trap, init, status, and CLI dispatcher.
 * @param {import('../domain/KdfConfigModel.js').KdfConfigModel} kdf
 * @returns {string}
 */
function renderCoreHelpers(kdf) {
	return [
		'cleanup() {',
		'\tif [ -f "$KEY_FILE" ]; then',
		'\t\tshred -u -z "$KEY_FILE" 2>/dev/null || rm -f "$KEY_FILE"',
		'\tfi',
		'}',
		'trap cleanup EXIT INT TERM',
		'',
		'derive_key() {',
		'\tprintf "Passphrase for %s: " "$NAME" >&2',
		'\tstty -echo 2>/dev/null || true',
		'\tIFS= read -r PASS || true',
		'\tstty echo 2>/dev/null || true',
		'\tprintf "\\n" >&2',
		`\tprintf "%s" "$PASS" | argon2 ${shQuote(kdf.salt)} -id -t ${Number(kdf.iterations)} -m ${Number(kdf.memoryPow2)} -p ${Number(kdf.parallelism)} -r > "$KEY_FILE"`,
		'\tunset PASS',
		'\tchmod 600 "$KEY_FILE"',
		'}',
		'',
		'cmd_init() {',
		'\tmkdir -p "$(dirname "$CONTAINER")" "$MOUNT_POINT"',
		'\tderive_key',
		'\tveracrypt --text --create "$CONTAINER" --size="$SIZE" --encryption=AES --hash=SHA-512 --filesystem=ext4 --keyfiles="$KEY_FILE" --password="" --pim=0 --non-interactive --random-source=/dev/urandom',
		'}',
		'',
		'cmd_status() {',
		'\tveracrypt --text --list 2>/dev/null || echo "Not mounted"',
		'\tmountpoint -q "$MOUNT_POINT" && echo "Mounted: $MOUNT_POINT" || echo "Unmounted: $MOUNT_POINT"',
		'}',
		'',
		'case "${1:-}" in',
		'\tinit) cmd_init ;;',
		'\tmount) cmd_mount ;;',
		'\tumount) cmd_umount ;;',
		'\tstatus) cmd_status ;;',
		'\t*) echo "Usage: $0 {init|mount|umount|status}" >&2; exit 1 ;;',
		'esac',
	].join('\n')
}

/**
 * Generates a standalone POSIX /bin/sh mount script from ContainerProfileModel.
 * @param {Partial<ContainerProfileModel> | ContainerProfileModel} input
 * @returns {string}
 */
export function generateMountScript(input) {
	const profile =
		input instanceof ContainerProfileModel ? input : new ContainerProfileModel(input || {})
	if (!profile.container) {
		throw new Error('ContainerProfileModel.container is required')
	}
	if (!profile.mountPoint) {
		throw new Error('ContainerProfileModel.mountPoint is required')
	}
	return [
		renderHeader(profile),
		'',
		renderMount(profile),
		'',
		renderUmount(profile),
		'',
		renderCoreHelpers(profile.kdf),
		'',
	].join('\n')
}
