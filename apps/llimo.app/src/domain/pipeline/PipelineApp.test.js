import { describe, it } from 'node:test'
import assert from 'node:assert'
import path from 'node:path'
import { AppPipelineModel } from './pipelines/AppPipelineModel.js'
import { PipelineListModel } from './PipelineApp.js'
import { PipelineRunner } from './PipelineRunner.js'

describe('CoCoDev v2 Pipeline & Phase Detection Suite', () => {
	const mockFs = (files) => {
		return {
			existsSync(filePath) {
				if (files.includes(filePath)) return true
				return files.some(f => f.startsWith(`${filePath}/`))
			},
			readdirSync(dirPath) {
				const matches = files
					.filter(f => f.startsWith(`${dirPath}/`))
					.map(f => {
						const relative = f.slice(dirPath.length).replace(/^\//, '')
						return relative.split('/')[0]
					})
					.filter(Boolean)
				return Array.from(new Set(matches))
			}
		}
	}

	const mockFsPromises = (files) => {
		return {
			async readdir(dirPath) {
				const matches = files
					.filter(f => f.startsWith(`${dirPath}/`))
					.map(f => {
						const relative = f.slice(dirPath.length).replace(/^\//, '')
						return relative.split('/')[0]
					})
					.filter(Boolean)
				return Array.from(new Set(matches))
			}
		}
	}

	it('should expose 7 CoCoDev steps and ui-matrix projections', () => {
		assert.deepStrictEqual(AppPipelineModel.STEPS, [
			'01-intent',
			'02-knowledge',
			'03-model',
			'04-contract',
			'05-build',
			'06-inspect',
			'07-sync'
		])
		assert.deepStrictEqual(AppPipelineModel.UI_MATRIX, [
			'adapter',
			'cli',
			'chat',
			'web',
			'mobile'
		])
	})

	it('should describe app pipeline as CoCoDev v2 7-step cycle in PipelineListModel', async () => {
		const list = new PipelineListModel({}, { t: (s) => s })
		const gen = list.run()
		let res = null
		while (true) {
			const { value, done } = await gen.next()
			if (done) {
				res = value
				break
			}
		}
		const app = res.data.pipelines.find(p => p.name === 'app')
		assert.ok(app)
		assert.ok(app.desc.includes('01-intent'))
		assert.ok(app.desc.includes('07-sync'))
	})

	it('should detect 01-intent when no intent description exists', async () => {
		const pipeline = new AppPipelineModel({}, {})
		const fs = mockFs([])
		const fsPromises = mockFsPromises([])
		const phase = await pipeline.detectCurrentPhase('/app', fs, fsPromises, path)
		assert.strictEqual(phase, '01-intent')
	})

	it('should detect 02-knowledge when intent exists but no knowledge artifacts or model', async () => {
		const pipeline = new AppPipelineModel({}, {})
		const files = ['/app/releases/1/0/v1.0.0/release.md']
		const phase = await pipeline.detectCurrentPhase('/app', mockFs(files), mockFsPromises(files), path)
		assert.strictEqual(phase, '02-knowledge')
	})

	it('should detect 03-model when knowledge exists but no domain model files', async () => {
		const pipeline = new AppPipelineModel({}, {})
		const files = [
			'/app/releases/1/0/v1.0.0/release.md',
			'/app/docs/uk/knowledge.md'
		]
		const phase = await pipeline.detectCurrentPhase('/app', mockFs(files), mockFsPromises(files), path)
		assert.strictEqual(phase, '03-model')
	})

	it('should detect 04-contract when domain model exists but no contract/story tests', async () => {
		const pipeline = new AppPipelineModel({}, {})
		const files = [
			'/app/releases/1/0/v1.0.0/release.md',
			'/app/src/domain/CalcModel.js'
		]
		const phase = await pipeline.detectCurrentPhase('/app', mockFs(files), mockFsPromises(files), path)
		assert.strictEqual(phase, '04-contract')
	})

	it('should detect 05-build when model and contract tests exist but no ui-matrix output or build', async () => {
		const pipeline = new AppPipelineModel({}, {})
		const files = [
			'/app/releases/1/0/v1.0.0/release.md',
			'/app/src/domain/CalcModel.js',
			'/app/src/domain/CalcModel.story.js'
		]
		const phase = await pipeline.detectCurrentPhase('/app', mockFs(files), mockFsPromises(files), path)
		assert.strictEqual(phase, '05-build')
	})

	it('should detect 06-inspect when ui-matrix projection exists without inspection config/report', async () => {
		const pipeline = new AppPipelineModel({}, {})
		const files = [
			'/app/releases/1/0/v1.0.0/release.md',
			'/app/src/domain/CalcModel.js',
			'/app/src/domain/CalcModel.test.js',
			'/app/src/ui/web/index.js'
		]
		const phase = await pipeline.detectCurrentPhase('/app', mockFs(files), mockFsPromises(files), path)
		assert.strictEqual(phase, '06-inspect')
	})

	it('should detect 07-sync when build and inspect artifacts are present', async () => {
		const pipeline = new AppPipelineModel({}, {})
		const files = [
			'/app/releases/1/0/v1.0.0/release.md',
			'/app/src/domain/CalcModel.js',
			'/app/src/domain/CalcModel.test.js',
			'/app/src/ui/cli/index.js',
			'/app/inspect.config.nan0'
		]
		const phase = await pipeline.detectCurrentPhase('/app', mockFs(files), mockFsPromises(files), path)
		assert.strictEqual(phase, '07-sync')
	})

	it('should instantiate PipelineRunner and return error if name not found', async () => {
		const runner = new PipelineRunner({})
		const gen = runner.execute('invalid-name', 'task')
		let result = null
		while (true) {
			const { value, done } = await gen.next()
			if (done) {
				result = value
				break
			}
		}
		assert.strictEqual(result.ok, false)
		assert.ok(result.error.includes('not found'))
	})

	it('should load phase config and safely parse array fields', async () => {
		const pipeline = new AppPipelineModel({}, {})
		const mockDb = {
			async loadDocument(uri) {
				assert.strictEqual(uri, '@data/uk/pipelines/app')
				return {
					phases: {
						'05-build': {
							workflows: '[cocodev]',
							inspectors: '[phase, hygiene]',
							instructions: 'Build minimal code'
						}
					}
				}
			}
		}
		const config = await pipeline.loadPhaseConfig('05-build', mockDb)
		assert.deepStrictEqual(config.workflows, ['cocodev'])
		assert.deepStrictEqual(config.inspectors, ['phase', 'hygiene'])
		assert.strictEqual(config.instructions, 'Build minimal code')
	})
})
