/**
 * Presents a model answer directly if <= 10 lines (or non-TTY),
 * otherwise shows an interactive 5-option action menu.
 * @param {string} text
 * @param {{ t?: Function, db?: any, os?: any, isTTY?: boolean, columns?: number, ui?: Record<string, string> }} [ctx]
 * @returns {AsyncGenerator<any, 'continue' | 'exit', any>}
 */
export function presentAnswer(text: string, ctx?: {
    t?: Function;
    db?: any;
    os?: any;
    isTTY?: boolean;
    columns?: number;
    ui?: Record<string, string>;
}): AsyncGenerator<any, "continue" | "exit", any>;
