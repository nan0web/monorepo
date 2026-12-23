import {
	ContainerObject,
	FilterString,
	FullObject,
	NonEmptyObject,
	ObjectWithAlias,
	UndefinedObject,
	NaN0,
	Parser,
	Node,
	ModelError,
} from './domain/index.js'

import clone from './utils/clone.js'
import merge from './utils/merge.js'
import resolveAliases from './utils/resolveAliases.js'
import resolveDefaults from './utils/resolveDefaults.js'
import resolveValidation from './utils/resolveValidation.js'
import getMetadata from './utils/getMetadata.js'
import { createFilter, globToRegExp } from './utils/filter.js'
import { Model } from './domain/Model.js'
import { createT } from './utils/TFunction.js'

/** @typedef {import('./utils/TFunction.js').TFunction} TFunction */
/** @typedef {import('./domain/Model.js').ModelOptions} ModelOptions */
/** @typedef {import('./utils/filter.js').FilterFieldType} FilterFieldType */
/** @typedef {import('./utils/filter.js').FilterFieldConfig} FilterFieldConfig */
/** @typedef {import('./utils/filter.js').FilterSearchTarget} FilterSearchTarget */
/** @typedef {import('./utils/filter.js').FilterStringify} FilterStringify */
/** @typedef {import('./utils/filter.js').FilterOptions} FilterOptions */

export * from './utils/core.js'

export {
	FilterString,
	FullObject,
	UndefinedObject,
	ObjectWithAlias,
	ContainerObject,
	NonEmptyObject,
	clone,
	merge,
	Parser,
	Node,
	NaN0,
	resolveAliases,
	resolveDefaults,
	resolveValidation,
	getMetadata,
	createFilter,
	globToRegExp,
	Model,
	ModelError,
	createT,
	createT as TFunction,
}

export { Format } from './domain/Format.js'
export { ROLES, DEFAULT_ACCESS } from './domain/Roles.js'

export default NaN0
