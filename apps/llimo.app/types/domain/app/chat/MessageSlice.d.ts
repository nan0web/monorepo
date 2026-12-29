/**
 * Parses a slice-style `--msg` specification into unique 0-based indices.
 * @param {string | null | undefined} spec
 * @param {number} total
 * @returns {number[]}
 */
export function parseMessageSlice(spec: string | null | undefined, total: number): number[];
export const MESSAGE_SLICE_HELP: "Message slice (1-based or negative from end): 1, -1, 2..5, -3..-1, 2.., ..3, -2.., ..-1, 1,3..5,-1";
