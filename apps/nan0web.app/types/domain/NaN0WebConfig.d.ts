/**
 * NaN0Web Config Schema — Model-as-Schema for config prompt.
 * Used by Form.createFromBodySchema() in ui-cli.
 *
 * Static fields → schema metadata (help, placeholder, type, default).
 *
 * @property {string} appName Назва проєкту
 * @property {string} dsn Джерело даних (папка або рядок підключення)
 * @property {string} locale Локаль за замовчуванням
 * @property {number} port Порт сервера
 * @property {'light' | 'dark' | 'auto'} theme Тема інтерфейсу
 * @property {'index' | 'README'} directoryIndex Який файл є індексом директорії (index.md або README.md)
 * @property {{ cert: string, key: string }} ssl TLS/SSL конфіг для HTTPS (шляхи до сертифікату та ключа)
 * @property {LogConfig} log Налаштування логування
 * @property {AppEntryConfig[]} apps Масив підключених додатків
 */
export default class NaN0WebConfig extends CoreNaN0WebConfig {
    static appName: {
        alias: string;
        help: string;
        placeholder: string;
        default: string;
        required: boolean;
    };
    static ui: {
        help: string;
        type: string;
        default: any[];
    };
    static ssl: {
        help: string;
        type: string;
        default: any;
        hidden: boolean;
    };
    static log: {
        help: string;
        type: string;
        hint: typeof LogConfig;
        default: {};
        hidden: boolean;
    };
    static apps: {
        help: string;
        type: string;
        hint: typeof AppEntryConfig;
        hidden: boolean;
        default: any[];
    };
    /**
     * @param {object} input
     * @returns {NaN0WebConfig}
     */
    static from(input: object): NaN0WebConfig;
    /**
     * @param {Partial<NaN0WebConfig>} [data]
     * @param {Partial<import('@nan0web/types').ModelOptions>} [options]
     */
    constructor(data?: Partial<NaN0WebConfig>, options?: Partial<import("@nan0web/types").ModelOptions>);
    /** @type {{ cert: string, key: string }|null} */ ssl: {
        cert: string;
        key: string;
    } | null;
    /** @type {LogConfig} */ log: LogConfig;
    /** @type {AppEntryConfig[]} */ apps: AppEntryConfig[];
}
import { NaN0WebConfig as CoreNaN0WebConfig } from '@nan0web/core';
import LogConfig from './LogConfig.js';
import AppEntryConfig from './AppEntryConfig.js';
