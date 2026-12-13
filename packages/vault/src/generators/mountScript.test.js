import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { generateMountScript } from './mountScript.js'
import { buildBundlePackSteps, buildBundleUnpackSteps } from './bundle.js'

describe('generateMountScript', () => {
	it('throws when container or mountPoint is missing', () => {
		assert.throws(() => generateMountScript({ mountPoint: '/mnt/work' }), /container is required/)
		assert.throws(
			() => generateMountScript({ container: '/var/lib/work.img', mountPoint: '' }),
			/mountPoint is required/
		)
	})

	it('generates umount in reverse order and omits rsync when syncExistingOnUmount is false', () => {
		const script = generateMountScript({
			name: 'docs',
			container: '/var/lib/docs.img',
			mountPoint: '/mnt/docs',
			hostRoot: '/mnt/host',
			binds: [{ from: 'a' }, { from: 'b', to: 'c' }],
			overlays: [{ lower: '/mnt/host/x', merged: '/home/user/x', syncExistingOnUmount: false }],
		})
		assert.doesNotMatch(script, /rsync /)
		assert.match(script, /umount '\/home\/user\/x'/)
		assert.match(script, /umount "\$HOST_ROOT"\/'c'/)
		assert.match(script, /umount "\$HOST_ROOT"\/'a'/)
	})
})

describe('bundle helpers', () => {
	it('throws on missing required arguments', () => {
		assert.throws(() => buildBundlePackSteps({ dir: 'a', out: '' }), /required/)
		assert.throws(() => buildBundleUnpackSteps({ input: '' }), /required/)
	})
})
