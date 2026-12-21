/**
 * @typedef {Object} MDSelectorOptions
 * @property {Record<string, (md: import('./Markdown.js').default) => any>} [fallbacks]
 * Optional fallback resolvers for missing `#vars` fields (e.g. `{ intent: (md) => ... }`).
 */
/**
 * Pure domain selector engine for Markdown AST and frontmatter.
 * Evaluates `#vars` and `#content` selector expressions without regex
 * and always returns an array of matched values or elements.
 */
export default class MDSelector {
    /**
     * Select frontmatter fields or AST elements from a Markdown document.
     * Supports composite `&` expressions; empty selectors return all document children.
     * @param {import('./Markdown.js').default} md - Parsed Markdown document instance.
     * @param {string} [selector=''] - Selector expression (e.g. `#vars#{layer,intent}&#content#Terms[0]+2`).
     * @param {MDSelectorOptions} [options={}] - Optional resolver configuration.
     * @returns {Array<any>} Always returns an array of matched values or `MDElement` instances.
     */
    static select(md: import("./Markdown.js").default, selector?: string, options?: MDSelectorOptions): Array<any>;
    /**
     * Route a single non-composite selector part to `#vars` or `#content` handlers.
     * @param {import('./Markdown.js').default} md - Parsed Markdown document instance.
     * @param {string} part - Single selector segment starting with `#vars` or `#content`.
     * @param {MDSelectorOptions} options - Resolver configuration.
     * @returns {Array<any>} Matched values or AST elements, or `[]` if unrecognized.
     */
    static "__#private@#selectSingle"(md: import("./Markdown.js").default, part: string, options: MDSelectorOptions): Array<any>;
    /**
     * Extract one or more frontmatter fields (`field` or `{a,b}`), applying
     * configured `options.fallbacks` when a requested key is missing in `md.vars`.
     * @param {import('./Markdown.js').default} md - Parsed Markdown document instance.
     * @param {string} expr - Field name or brace-enclosed comma-separated list.
     * @param {MDSelectorOptions} options - Resolver configuration with optional `fallbacks`.
     * @returns {Array<Record<string, any>>} Single-element array containing the projected object.
     */
    static "__#private@#selectVars"(md: import("./Markdown.js").default, expr: string, options: MDSelectorOptions): Array<Record<string, any>>;
    /**
     * Resolve a `#content#...` path: either a line range (`L10-L25`) or
     * nested heading segments separated by `/` (e.g. `Parent/Child[0]+2`).
     * @param {import('./Markdown.js').default} md - Parsed Markdown document instance.
     * @param {string} path - Content selector expression after `#content#`.
     * @returns {MDElement[]} Matched AST elements in document order.
     */
    static "__#private@#selectContent"(md: import("./Markdown.js").default, path: string): MDElement[];
    /**
     * Extract a 1-based inclusive line range (`L<start>-L<end>`) from `md.content`.
     * @param {import('./Markdown.js').default} md - Parsed Markdown document instance.
     * @param {string} expr - Candidate line-range expression.
     * @returns {MDElement[] | null} Single `MDElement` with sliced text, or `null` if not a line range.
     */
    static "__#private@#selectLineRange"(md: import("./Markdown.js").default, expr: string): MDElement[] | null;
    /**
     * Parse a single heading token such as `Terms\+0[1]+2` into its unescaped
     * heading name, optional 0-based match `index`, and optional child `limit`.
     * @param {string} raw - Raw segment string.
     * @returns {{ name: string, index: number | null, limit: number | null }} Parsed token descriptor.
     */
    static "__#private@#parseToken"(raw: string): {
        name: string;
        index: number | null;
        limit: number | null;
    };
    /**
     * Find the rightmost occurrence of `char` not preceded by an odd number of backslashes.
     * @param {string} text - Input string to scan from right to left.
     * @param {string} char - Single character to locate.
     * @returns {number} Zero-based index of the unescaped character, or `-1`.
     */
    static "__#private@#findUnescapedLast"(text: string, char: string): number;
    /**
     * Scan `elements` for headings matching `token.name` (ignoring `MDCodeBlock`)
     * and slice each matched section, optionally filtering by `token.index`.
     * @param {MDElement[]} elements - AST elements in the current search scope.
     * @param {{ name: string, index: number | null }} token - Parsed heading token.
     * @param {number | null} limit - Optional max number of non-space child elements.
     * @returns {MDElement[][]} Array of matched section slices.
     */
    static "__#private@#findSections"(elements: MDElement[], token: {
        name: string;
        index: number | null;
    }, limit: number | null): MDElement[][];
    /**
     * Check whether a heading matches a level shorthand (`H1`..`H6`) or
     * case-insensitive heading text.
     * @param {MDHeading} heading - Heading AST node to test.
     * @param {string} name - Target level shorthand or heading text.
     * @returns {boolean} `true` if the heading matches.
     */
    static "__#private@#matchesHeading"(heading: MDHeading, name: string): boolean;
    /**
     * Slice a heading and its body elements up to the next heading of level <= L
     * or `MDHorizontalRule`, applying an optional non-space child `limit`.
     * @param {MDElement[]} elements - Parent scope elements.
     * @param {number} startIdx - Index of the matched heading in `elements`.
     * @param {number | null} limit - `0` for heading only, `N > 0` for first `N` non-space children, or `null` for all.
     * @returns {MDElement[]} Sliced section elements starting with the heading.
     */
    static "__#private@#sliceScope"(elements: MDElement[], startIdx: number, limit: number | null): MDElement[];
}
export type MDSelectorOptions = {
    /**
     * Optional fallback resolvers for missing `#vars` fields (e.g. `{ intent: (md) => ... }`).
     */
    fallbacks?: Record<string, (md: import("./Markdown.js").default) => any> | undefined;
};
import MDElement from './MDElement.js';
import MDHeading from './MDHeading.js';
