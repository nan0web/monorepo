/**
 * @typedef {Object} MemberInfo
 * @property {string} name
 * @property {string} [type]
 * @property {string} [returnType]
 * @property {string[]} [parameters]
 * @property {boolean} [isAsync]
 * @property {boolean} [isStatic]
 * @property {string} [description]
 * @property {Record<string, any>} [schema]
 * @property {any} [value]
 */
/**
 * @typedef {Object} ClassContract
 * @property {string} name
 * @property {string} [description]
 * @property {MemberInfo[]} [fields]
 * @property {MemberInfo[]} [methods]
 */
/**
 * FastApiDiscovery — High-speed AST extraction of class declarations, fields, and method contracts.
 */
export class FastApiDiscovery extends Model {
    /**
     * @param {Partial<FastApiDiscovery>} [data={}]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options={}]
     */
    constructor(data?: Partial<FastApiDiscovery>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {import('@nan0web/db').DB} Injected DB */
    $db: import("@nan0web/db").DB;
    /**
     * Extracts JSDoc comment text from an AST node.
     * @param {ts.Node} node
     * @returns {string}
     * @private
     */
    private _getJsDocComment;
    /**
     * Extracts a literal or shallow object/array value from an AST initializer.
     * @param {ts.Expression} node
     * @param {ts.SourceFile} sourceFile
     * @returns {any}
     * @private
     */
    private _extractValue;
    /**
     * Extracts fields and methods from a ClassDeclaration AST node.
     * @param {ts.ClassDeclaration} statement
     * @param {ts.SourceFile} sourceFile
     * @param {boolean} includeValues
     * @returns {{ rawFields: MemberInfo[], rawMethods: MemberInfo[] }}
     * @private
     */
    private _extractClassMembers;
    /**
     * Extracts API contract from TypeScript/JavaScript source string.
     * @param {string} source
     * @param {Object} [options]
     * @param {string} [options.fileName]
     * @param {string} [options.level] 'classes' | 'methods' | 'fields' | 'all'
     * @param {string} [options.only] 'static' | 'async' | 'methods' | 'fields'
     * @param {number} [options.depth] 0=classes, 1=signatures, 2=values
     * @param {boolean} [options.includeValues]
     * @param {boolean} [options.includeDeps]
     * @returns {{ exports: Record<string, ClassContract>, deps?: string[], constants?: Record<string, any> }}
     */
    extractFromSource(source: string, options?: {
        fileName?: string;
        level?: string;
        only?: string;
        depth?: number;
        includeValues?: boolean;
        includeDeps?: boolean;
    }): {
        exports: Record<string, ClassContract>;
        deps?: string[];
        constants?: Record<string, any>;
    };
    /**
     * Filters class fields and methods by 'only' constraint.
     * @param {MemberInfo[]} fields
     * @param {MemberInfo[]} methods
     * @param {string | null} only
     * @returns {{ fields: MemberInfo[], methods: MemberInfo[] }}
     * @private
     */
    private _filterMembers;
    /**
     * Reads file via injected DB and extracts API contract.
     * @param {string} filePath
     * @param {Object} [options]
     * @returns {Promise<{ exports: Record<string, ClassContract>, deps?: string[], constants?: Record<string, any> }>}
     */
    extractFromFile(filePath: string, options?: any): Promise<{
        exports: Record<string, ClassContract>;
        deps?: string[];
        constants?: Record<string, any>;
    }>;
    /**
     * Formats extracted contract into structured dictionary for NaN0 serialization.
     * @param {{ exports: Record<string, ClassContract>, deps?: string[], constants?: Record<string, any> }} extracted
     * @param {Object} [options]
     * @param {'short' | 'full'} [options.style]
     * @returns {Record<string, any>}
     */
    toContractObject(extracted: {
        exports: Record<string, ClassContract>;
        deps?: string[];
        constants?: Record<string, any>;
    }, options?: {
        style?: "short" | "full";
    }): Record<string, any>;
    /**
     * Formats extracted contract as ultra-compact API Card text (>= 3x smaller than .d.ts).
     * @param {{ exports: Record<string, ClassContract>, deps?: string[], constants?: Record<string, any> }} extracted
     * @returns {string}
     */
    toApiCard(extracted: {
        exports: Record<string, ClassContract>;
        deps?: string[];
        constants?: Record<string, any>;
    }): string;
    /**
     * Formats extracted contract into concise Nano string via NaN0.stringify.
     * @param {{ exports: Record<string, ClassContract>, deps?: string[], constants?: Record<string, any> }} extracted
     * @param {Object} [options]
     * @param {'short' | 'full' | 'card'} [options.style]
     * @returns {string}
     */
    stringify(extracted: {
        exports: Record<string, ClassContract>;
        deps?: string[];
        constants?: Record<string, any>;
    }, options?: {
        style?: "short" | "full" | "card";
    }): string;
    /**
     * Backward compatibility helper for toNanoYaml.
     * @param {{ exports: Record<string, ClassContract>, deps?: string[] }} extracted
     * @param {Object} [options]
     * @returns {string}
     */
    toNanoYaml(extracted: {
        exports: Record<string, ClassContract>;
        deps?: string[];
    }, options?: any): string;
}
export type MemberInfo = {
    name: string;
    type?: string;
    returnType?: string;
    parameters?: string[];
    isAsync?: boolean;
    isStatic?: boolean;
    description?: string;
    schema?: Record<string, any>;
    value?: any;
};
export type ClassContract = {
    name: string;
    description?: string;
    fields?: MemberInfo[];
    methods?: MemberInfo[];
};
import { Model } from '@nan0web/types';
