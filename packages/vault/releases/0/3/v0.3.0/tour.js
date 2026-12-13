#!/usr/bin/env node
import {
	generateMountScript,
	buildBundlePackSteps,
	buildBundleUnpackSteps,
} from '../../../../src/index.js'

console.log('\n🚀 @nan0web/vault v0.3.0 — CLI Тур\n')

const sampleYaml = `name: work
container: /var/lib/cache/work.img
size: 2G
mountPoint: /mnt/work
hostRoot: /mnt/host

kdf:
  type: argon2id
  iterations: 4
  memoryPow2: 18
  parallelism: 2
  salt: "vault-cache-v1"

binds:
  - from: arch/diary
  - from: notes
    to: 7i

overlays:
  - lower: /mnt/host/.gemini
    merged: /home/yaro/.gemini
    syncExistingOnUmount: true`

console.log('━━━ [1/3] Конфігураційний файл (work.yaml) ━━━')
console.log(sampleYaml)

console.log('\n━━━ [2/3] Автономний /bin/sh скрипт (vault compile work.yaml -o work.sh) ━━━')
const script = generateMountScript({
	name: 'work',
	container: '/var/lib/cache/work.img',
	size: '2G',
	mountPoint: '/mnt/work',
	hostRoot: '/mnt/host',
	binds: [{ from: 'arch/diary' }, { from: 'notes', to: '7i' }],
	overlays: [
		{
			lower: '/mnt/host/.gemini',
			merged: '/home/yaro/.gemini',
			syncExistingOnUmount: true,
		},
	],
})
console.log(script)

console.log('━━━ [3/3] Шифровані GPG-бандли (vault bundle pack / unpack) ━━━')
console.log('Pack:  ', buildBundlePackSteps({ dir: 'secrets', out: 'secrets.gpg' }))
console.log('Unpack:', buildBundleUnpackSteps({ input: 'secrets.gpg', dir: '/home/yaro' }))
console.log('')
