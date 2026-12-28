declare namespace _default {
    export { makeFlat };
    export let freeModels: any[];
    export let models: {
        id: string;
        object: string;
        created: number;
        owned_by: string;
    }[];
}
export default _default;
/**
 * Converts raw provider model objects into unified ModelInfo instances.
 * @param {object[]} models
 * @returns {ModelInfo[]}
 */
declare function makeFlat(models?: object[]): ModelInfo[];
import { ModelInfo } from '../domain/core/ModelInfo.js';
