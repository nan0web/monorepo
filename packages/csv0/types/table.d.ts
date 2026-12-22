/**
 * Formats an array of objects into `csv`, `tsv`, `compact`, `table`, or `csv0`.
 * A string input is returned as is.
 * @param {any} rows
 * @param {FormatTableOptions} [options={}]
 * @returns {string}
 */
export function formatTable(rows: any, options?: FormatTableOptions): string;
/**
 * Column descriptor for tabular formatting.
 */
export type TableColumn = {
    /**
     * - Property key or dotted path (e.g. 'pricing.prompt').
     */
    key: string;
    /**
     * - Header display label (defaults to `key`).
     */
    label?: string;
    /**
     * - Custom cell value extractor.
     */
    get?: (row: Record<string, any>) => any;
};
/**
 * Supported output formats for `formatTable`.
 */
export type TableFormat = "csv" | "tsv" | "compact" | "table" | "csv0";
/**
 * Strict options contract for `formatTable(rows, options)`.
 */
export type FormatTableOptions = {
    /**
     * - Target tabular format.
     */
    format?: TableFormat;
    /**
     * - Omit the header row when true.
     */
    skipHeader?: boolean;
    /**
     * - Ordered column definitions (defaults to keys of first row).
     */
    columns?: Array<string | TableColumn>;
    /**
     * - Custom delimiter override (e.g. ',' for csv, '\t' for tsv).
     */
    delimiter?: string;
    /**
     * - Visual separator for `table` / `compact` (defaults to ' | ' / '\t').
     */
    separator?: string;
    /**
     * - Quote character for CSV/TSV escaping.
     */
    quote?: string;
    /**
     * - Line terminator.
     */
    eol?: string;
};
