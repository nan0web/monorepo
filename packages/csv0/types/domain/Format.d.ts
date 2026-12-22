/**
 * Base Format Model for CSV0 typed columns.
 */
export class Format extends BaseFormat {
    /**
     * Validates a value according to format constraints.
     * @param {any} value
     * @returns {boolean}
     */
    validate(value: any): boolean;
}
import { Format as BaseFormat } from '@nan0web/types';
