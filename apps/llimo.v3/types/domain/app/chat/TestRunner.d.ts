/**
 * TestRunner — shortest-path test execution, runner detection, and TAP/error extraction.
 */
export class TestRunner {
    /**
     * @param {{ db?: any, os?: any, positionals?: string[] }} [options]
     */
    constructor(options?: {
        db?: any;
        os?: any;
        positionals?: string[];
    });
    db: any;
    os: any;
    positionals: string[];
    /**
     * Formats command output as a single summary line.
     * @param {string} stdoutText
     * @returns {string}
     */
    formatOneLineSummary(stdoutText: string): string;
    /**
     * Runs the shortest-path test suite sequentially.
     * @param {string[]} modifiedFiles
     * @returns {Promise<{ success: boolean, output: string, failCount: number }>}
     */
    runShortestPathTests(modifiedFiles: string[]): Promise<{
        success: boolean;
        output: string;
        failCount: number;
    }>;
    /**
     * Finds corresponding test files for a list of modified files.
     * @param {string[]} files
     * @returns {Promise<string[]>}
     */
    getCorrespondingTestFiles(files: string[]): Promise<string[]>;
    /**
     * Detects the JS test runner from package.json.
     * @returns {Promise<string>}
     */
    detectTestRunner(): Promise<string>;
    /**
     * Runs a single test file with the given runner.
     * @param {string} runner
     * @param {string} file
     * @returns {Promise<any>}
     */
    runTestFile(runner: string, file: string): Promise<any>;
    /**
     * Counts test failures from TAP or generic runner output.
     * @param {string} output
     * @returns {number}
     */
    countFailures(output: string): number;
    /**
     * Extracts concise error blocks from TAP or heuristic test output.
     * @param {string} output
     * @returns {string}
     */
    extractErrors(output: string): string;
    /**
     * Checks if a line is part of a stack trace or error.
     * @param {string} line
     * @returns {boolean}
     */
    isStackTraceOrErrorLine(line: string): boolean;
}
