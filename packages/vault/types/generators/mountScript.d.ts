/**
 * Generates a standalone POSIX /bin/sh mount script from ContainerProfileModel.
 * @param {Partial<ContainerProfileModel> | ContainerProfileModel} input
 * @returns {string}
 */
export function generateMountScript(input: Partial<ContainerProfileModel> | ContainerProfileModel): string;
import { ContainerProfileModel } from '../domain/ContainerProfileModel.js';
