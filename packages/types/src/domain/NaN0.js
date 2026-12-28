import {
	NEW_LINE,
	TAB,
	EMPTY_ARRAY,
	EMPTY_DATE,
	EMPTY_OBJECT,
	MULTILINE_START,
	VALUE_DELIMITER,
	COMMENT_START,
	numberRegex,
	dateRegex,
	tzSuffixRegex,
	tzMatchRegex,
	parseValue,
	formatValue,
	formatKey,
	parseKeyValue,
	match,
} from './NaN0/value.js'
import {
	parseComments,
	parseContainer,
	parseObjectWithComments,
	parseArrayWithComments,
} from './NaN0/container.js'
import { addValueToNode, addArrayItemToNode, stringify } from './NaN0/stringify.js'
import { parse } from './NaN0/parse.js'

/**
 * @typedef {import('./NaN0/value.js').Context} Context
 */

/**
 * NaN0 format - "0 is not a number" - zero is a universe that is a source of any
 * other numbers and else.
 */
export default class NaN0 {
	static NEW_LINE = NEW_LINE
	static TAB = TAB
	static EMPTY_ARRAY = EMPTY_ARRAY
	static EMPTY_DATE = EMPTY_DATE
	static EMPTY_OBJECT = EMPTY_OBJECT
	static MULTILINE_START = MULTILINE_START
	static VALUE_DELIMITER = VALUE_DELIMITER
	static COMMENT_START = COMMENT_START

	static numberRegex = numberRegex
	static dateRegex = dateRegex
	static tzSuffixRegex = tzSuffixRegex
	static tzMatchRegex = tzMatchRegex

	/**
	 * @param {string} str
	 * @param {string} [key]
	 * @param {Context} [context]
	 * @returns {any}
	 */
	static parseValue(str, key, context) {
		return parseValue(str, key, context)
	}

	/**
	 * @param {any} value
	 * @returns {string}
	 */
	static formatValue(value) {
		return formatValue(value)
	}

	/**
	 * @param {string} key
	 * @returns {string}
	 */
	static formatKey(key) {
		return formatKey(key)
	}

	/**
	 * @param {string} content
	 * @returns {{ key: string, valPart: string } | null}
	 */
	static parseKeyValue(content) {
		return parseKeyValue(content)
	}

	/**
	 * @param {string} text
	 * @param {string | RegExp | Array<string | RegExp>} condition
	 * @returns {{ condition: string | RegExp, name: string } | false}
	 */
	static match(text, condition) {
		return match(text, condition)
	}

	static parseComments(allChildren, startIdx = 0) {
		return parseComments(allChildren, startIdx, this)
	}

	/**
	 * @param {any[]} allChildren
	 * @param {number} level
	 * @param {Context} context
	 * @returns {any}
	 */
	static parseContainer(allChildren, level = 0, context = { comments: [], i: 0 }) {
		return parseContainer(allChildren, level, context, this)
	}

	/**
	 * @param {any[]} allChildren
	 * @param {number} level
	 * @param {Context} [context]
	 * @returns {Record<string, any>}
	 */
	static parseObjectWithComments(allChildren, level = 0, context = { comments: [] }) {
		return parseObjectWithComments(allChildren, level, context, this)
	}

	/**
	 * @param {any[]} allChildren
	 * @param {number} level
	 * @param {Context} context
	 * @returns {any[]}
	 */
	static parseArrayWithComments(allChildren, level = 0, context = { comments: [] }) {
		return parseArrayWithComments(allChildren, level, context, this)
	}

	static addValueToNode(parent, value, level, key) {
		return addValueToNode(parent, value, level, key, this)
	}

	static addArrayItemToNode(parent, item, level) {
		return addArrayItemToNode(parent, item, level, this)
	}

	/**
	 * Parses the NaN0 format into an object or array using a high-performance state machine.
	 * @param {string} input
	 * @param {Context} [context={ comments: [], Body: undefined }]
	 * @returns {any}
	 */
	static parse(input, context = { comments: [], Body: undefined }) {
		return parse(input, context, this)
	}

	/**
	 * Stringifies any input object or array into .NaN0 format.
	 * @param {Object|Array} input
	 * @param {Context} [context={ comments: [] }]
	 * @returns {string}
	 */
	static stringify(input, context = { comments: [] }) {
		return stringify(input, context, this)
	}
}
