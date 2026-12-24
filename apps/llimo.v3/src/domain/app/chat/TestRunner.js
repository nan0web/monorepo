import { TapParser } from '@nan0web/test/parsers'
import { truncateOutput } from '../../../utils/truncateOutput.js'

function posixDirname(filePath) {
	const idx = filePath.lastIndexOf('/')
	return idx === -1 ? '.' : idx === 0 ? '/' : filePath.slice(0, idx)
}

function posixBasename(filePath) {
	const idx = filePath.lastIndexOf('/')
	return idx === -1 ? filePath : filePath.slice(idx + 1)
}

function posixJoin(dir, name) {
	if (!dir || dir === '.') return name
	return dir.endsWith('/') ? `${dir}${name}` : `${dir}/${name}`
}

/**
 * TestRunner — shortest-path test execution, runner detection, and TAP/error extraction.
 */
export class TestRunner {
	/**
	 * @param {{ db?: any, os?: any, positionals?: string[] }} [options]
	 */
	constructor(options = {}) {
		this.db = options.db || null
		this.os = options.os || null
		this.positionals = options.positionals || []
	}

	/**
	 * Formats command output as a single summary line.
	 * @param {string} stdoutText
	 * @returns {string}
	 */
	formatOneLineSummary(stdoutText) {
		const lines = String(stdoutText || '').split('\n').map((l) => l.trim())
		const stats = {}
		for (const line of lines) {
			const match = line.match(/^ℹ\s+(tests|suites|pass|fail|duration_ms)\s+(\d+(?:\.\d+)?)/)
			if (match) stats[match[1]] = parseFloat(match[2])
		}
		const keys = Object.keys(stats)
		if (keys.length > 0) {
			return keys
				.map((k) => (k === 'duration_ms' ? `duration: ${stats[k]}ms` : `${k}: ${stats[k]}`))
				.join(', ')
		}
		const clean = String(stdoutText || '').trim()
		if (!clean) return 'Empty output'
		const firstLine = clean.split('\n')[0].trim()
		if (firstLine && firstLine.length <= 120) return firstLine
		return clean.substring(0, 120).replace(/\s+/g, ' ') + '...'
	}

	/**
	 * Runs the shortest-path test suite sequentially.
	 * @param {string[]} modifiedFiles
	 * @returns {Promise<{ success: boolean, output: string, failCount: number }>}
	 */
	async runShortestPathTests(modifiedFiles) {
		const runner = await this.detectTestRunner()
		const executed = new Set()

		for (const list of [modifiedFiles, this.positionals || []]) {
			const testFiles = await this.getCorrespondingTestFiles(list)
			for (const file of testFiles) {
				if (executed.has(file)) continue
				executed.add(file)
				const out = await this.runTestFile(runner, file)
				if (out.code !== 0) {
					const output = out.stderr || out.stdout || ''
					return { success: false, output, failCount: this.countFailures(output) }
				}
			}
		}

		let hasBuildScript = false
		if (this.db) {
			try {
				const raw = await this.db.loadDocument('package')
				const pkg = typeof raw === 'string' ? JSON.parse(raw) : raw
				hasBuildScript = Boolean(pkg?.scripts?.build)
			} catch {}
		}

		if (hasBuildScript) {
			const buildOut = await this.os.executeCommand('pnpm run build || npm run build')
			if (buildOut.code !== 0) {
				return { success: false, output: buildOut.stderr || buildOut.stdout || '', failCount: 1 }
			}
		}

		const testOut = await this.os.executeCommand('pnpm test || npm test')
		if (testOut.code !== 0) {
			const output = testOut.stderr || testOut.stdout || ''
			return { success: false, output, failCount: this.countFailures(output) }
		}

		return { success: true, output: '', failCount: 0 }
	}

	/**
	 * Finds corresponding test files for a list of modified files.
	 * @param {string[]} files
	 * @returns {Promise<string[]>}
	 */
	async getCorrespondingTestFiles(files) {
		if (!this.db) return []
		const testFiles = new Set()
		for (const file of files) {
			if (
				file.endsWith('.test.js') ||
				file.endsWith('.spec.js') ||
				file.includes('/test/') ||
				file.includes('/tests/')
			) {
				testFiles.add(file)
				continue
			}
			const candidates = file.endsWith('.js')
				? [file.replace(/\.js$/, '.test.js'), file.replace(/\.js$/, '.spec.js')]
				: file.endsWith('.py')
					? [
							posixJoin(posixDirname(file), `test_${posixBasename(file)}`),
							file.replace(/\.py$/, '_test.py'),
						]
					: []
			for (const cand of candidates) {
				const s = await this.db.statDocument(cand).catch(() => null)
				if (s?.exists && s.isFile) testFiles.add(cand)
			}
		}
		return Array.from(testFiles)
	}

	/**
	 * Detects the JS test runner from package.json.
	 * @returns {Promise<string>}
	 */
	async detectTestRunner() {
		if (!this.db) return 'node'
		try {
			const raw = await this.db.loadDocument('package')
			const pkg = typeof raw === 'string' ? JSON.parse(raw) : raw
			const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) }
			if (deps.vitest) return 'vitest'
			if (deps.jest) return 'jest'
		} catch {}
		return 'node'
	}

	/**
	 * Runs a single test file with the given runner.
	 * @param {string} runner
	 * @param {string} file
	 * @returns {Promise<any>}
	 */
	async runTestFile(runner, file) {
		let timeout = 3000
		let cmd = `node --test --test-timeout=${timeout} ${file}`
		if (runner === 'pytest') cmd = `pytest ${file}`
		else if (runner === 'vitest') {
			timeout = 30000
			cmd = `npx vitest run --test-timeout=${timeout} ${file}`
		} else if (runner === 'jest') {
			timeout = 9000
			cmd = `npx jest --testTimeout=${timeout} ${file}`
		}
		return await this.os.executeCommand(cmd, { timeout })
	}

	/**
	 * Counts test failures from TAP or generic runner output.
	 * @param {string} output
	 * @returns {number}
	 */
	countFailures(output) {
		const text = String(output)
		if (text.includes('TAP version')) {
			try {
				return new TapParser().decode(text).failCount || 0
			} catch {}
		}
		let count = 0
		for (const line of text.split('\n')) {
			const l = line.toLowerCase()
			if (
				l.includes('fail ') ||
				l.includes('fail:') ||
				l.includes('not ok ') ||
				l.includes('error:') ||
				l.startsWith('✖')
			) {
				count++
			}
		}
		return count || 1
	}

	/**
	 * Extracts concise error blocks from TAP or heuristic test output.
	 * @param {string} output
	 * @returns {string}
	 */
	extractErrors(output) {
		const text = String(output)
		if (text.includes('TAP version')) {
			try {
				const spaceMatch = text.match(/^[ \t]+/m)
				const parser = new TapParser({ tab: spaceMatch ? spaceMatch[0] : '\t' })
				const failedNodes = parser.decode(text).flat().filter((node) => node.isFail)
				if (failedNodes.length > 0) {
					return failedNodes
						.map((node) => parser.encode(node, { indent: 0, parent: /** @type {any} */ ({}) }).trim())
						.join('\n')
				}
			} catch {}
		}
		const lines = text.split('\n')
		const extracted = []
		let inErrorBlock = false
		for (let i = 0; i < lines.length; i++) {
			const line = lines[i]
			const trimmed = line.trim()
			if (
				trimmed.startsWith('FAIL') ||
				trimmed.includes('Error:') ||
				trimmed.includes('Exception:') ||
				trimmed.startsWith('not ok') ||
				trimmed.startsWith('✖')
			) {
				inErrorBlock = true
			}
			if (inErrorBlock) {
				extracted.push(line)
				if (trimmed === '' && lines[i + 1] !== undefined && !this.isStackTraceOrErrorLine(lines[i + 1])) {
					inErrorBlock = false
				}
			}
		}
		return truncateOutput(extracted.length > 0 ? extracted.join('\n') : lines.join('\n'))
	}

	/**
	 * Checks if a line is part of a stack trace or error.
	 * @param {string} line
	 * @returns {boolean}
	 */
	isStackTraceOrErrorLine(line) {
		const trimmed = line.trim()
		return (
			trimmed.startsWith('at ') ||
			trimmed.includes('Error:') ||
			trimmed.includes('Exception:') ||
			trimmed.startsWith('✖') ||
			trimmed.startsWith('FAIL') ||
			/\w+\.\w+:\d+:\d+/.test(trimmed)
		)
	}
}
