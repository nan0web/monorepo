import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
	KdfConfigModel,
	BindRuleModel,
	OverlayRuleModel,
	ContainerProfileModel,
	generateMountScript,
	buildBundlePackSteps,
	buildBundleUnpackSteps,
} from '../../../../src/index.js'

describe('v0.3.0: ContainerProfileModel & Mount Script Generator', () => {
	it('KdfConfigModel provides secure argon2id defaults', () => {
		const kdf = new KdfConfigModel()
		assert.equal(kdf.type, 'argon2id')
		assert.equal(kdf.iterations, 4)
		assert.equal(kdf.memoryPow2, 18)
		assert.equal(kdf.parallelism, 2)
		assert.equal(typeof kdf.salt, 'string')
	})

	it('BindRuleModel uses `from` as default for `to` when `to` is omitted', () => {
		const rule = new BindRuleModel({ from: 'arch/diary' })
		assert.equal(rule.from, 'arch/diary')
		assert.equal(rule.to, 'arch/diary')
	})

	it('OverlayRuleModel stores lower, merged and syncExistingOnUmount', () => {
		const overlay = new OverlayRuleModel({
			lower: '/mnt/host/.gemini',
			merged: '/home/yaro/.gemini',
			syncExistingOnUmount: true,
		})
		assert.equal(overlay.lower, '/mnt/host/.gemini')
		assert.equal(overlay.merged, '/home/yaro/.gemini')
		assert.equal(overlay.syncExistingOnUmount, true)
	})

	it('ContainerProfileModel validates and normalizes a neutral profile', () => {
		const profile = new ContainerProfileModel({
			name: 'work',
			container: '/var/lib/cache/work.img',
			size: '2G',
			mountPoint: '/mnt/work',
			hostRoot: '/mnt/host',
			kdf: {
				type: 'argon2id',
				iterations: 4,
				memoryPow2: 18,
				parallelism: 2,
				salt: 'work-cache-v1',
			},
			binds: [{ from: 'arch/diary' }, { from: 'notes', to: '7i' }],
			overlays: [
				{
					lower: '/mnt/host/.gemini',
					merged: '/home/yaro/.gemini',
					syncExistingOnUmount: true,
				},
			],
		})

		assert.equal(profile.name, 'work')
		assert.ok(profile.kdf instanceof KdfConfigModel)
		assert.equal(profile.binds.length, 2)
		assert.ok(profile.binds[0] instanceof BindRuleModel)
		assert.equal(profile.binds[0].to, 'arch/diary')
		assert.equal(profile.binds[1].to, '7i')
		assert.equal(profile.overlays.length, 1)
		assert.ok(profile.overlays[0] instanceof OverlayRuleModel)
		assert.equal(profile.overlays[0].syncExistingOnUmount, true)
	})

	it('generateMountScript produces a standalone POSIX sh script without Node.js', () => {
		const profile = new ContainerProfileModel({
			name: 'work',
			container: '/var/lib/cache/work.img',
			size: '2G',
			mountPoint: '/mnt/work',
			hostRoot: '/mnt/host',
			binds: [{ from: 'arch/diary' }],
			overlays: [
				{
					lower: '/mnt/host/.gemini',
					merged: '/home/yaro/.gemini',
					syncExistingOnUmount: true,
				},
			],
		})

		const script = generateMountScript(profile)

		assert.match(script, /^#!\/bin\/sh/m)
		assert.match(script, /argon2 /)
		assert.match(script, /veracrypt /)
		assert.match(script, /trap .* EXIT INT TERM/)
		assert.match(script, /shred -u -z/)
		assert.match(script, /mount --bind/)
		assert.match(script, /mount -t overlay/)
		assert.match(script, /rsync /)
		assert.match(script, /"\$MOUNT_POINT"\/'arch\/diary'/)
		assert.match(script, /"\$HOST_ROOT"\/'arch\/diary'/)
		assert.match(script, /init\|mount\|umount\|status/)
	})

	it('generateMountScript separates user config from internal vars and places cmd_mount early with OverlayFS comments', () => {
		const profile = new ContainerProfileModel({
			name: 'work',
			container: '/var/lib/cache/work.img',
			mountPoint: '/mnt/work',
			hostRoot: '/mnt/host',
			overlays: [
				{ lower: '/mnt/host/.gemini', merged: '/home/yaro/.gemini', syncExistingOnUmount: true },
			],
		})
		const script = generateMountScript(profile)
		const cfgEndIdx = script.indexOf('# === INTERNAL')
		const keyFileIdx = script.indexOf('KEY_FILE=')
		const mountIdx = script.indexOf('cmd_mount()')
		const deriveIdx = script.indexOf('derive_key()')

		assert.ok(cfgEndIdx > 0, 'Configuration boundary comment must exist')
		assert.ok(keyFileIdx > cfgEndIdx, 'KEY_FILE must be placed after user config')
		assert.ok(mountIdx > 0 && deriveIdx > mountIdx, 'cmd_mount should appear before derive_key')
		assert.match(script, /# OverlayFS:/)
	})

	it('buildBundlePackSteps & buildBundleUnpackSteps produce tar+gpg+chmod commands', () => {
		const packCmd = buildBundlePackSteps({ dir: 'secrets', out: 'secrets.gpg' })
		assert.match(packCmd, /tar /)
		assert.match(packCmd, /gpg --symmetric/)
		assert.match(packCmd, /secrets\.gpg/)

		const unpackCmd = buildBundleUnpackSteps({ input: 'secrets.gpg', dir: '/home/yaro' })
		assert.match(unpackCmd, /gpg -d/)
		assert.match(unpackCmd, /tar /)
		assert.match(unpackCmd, /chmod 700.*\.gnupg/)
		assert.match(unpackCmd, /\.gnupg.*chmod 600/)
	})
})
