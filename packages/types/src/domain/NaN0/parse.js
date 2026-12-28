import Parser from '../Parser/Parser.js'

/**
 * Checks if an array item string is wrapped in matching quotes without being a key-value pair.
 * @param {string} itemContent
 * @param {any} host
 * @returns {boolean}
 */
function isQuotedScalar(itemContent, host) {
	if (itemContent.length < 2) return false
	const first = itemContent[0]
	const last = itemContent[itemContent.length - 1]
	const isQuoted = (first === '"' && last === '"') || (first === "'" && last === "'")
	return isQuoted && !host.parseKeyValue(itemContent)
}

/**
 * Parses the NaN0 format into an object or array using a state machine.
 * @param {string} input
 * @param {import('./value.js').Context} context
 * @param {any} host
 * @returns {any}
 */
export function parse(input, context = { comments: [], Body: undefined }, host) {
	const parser = new Parser({ eol: host.NEW_LINE, tab: host.TAB })
	/** @type {any} */
	let result = null
	let lineNum = 0
	/** @type {Array<{ val: any, indent: number, type: 'object' | 'array', key?: string | number, multiline?: boolean, Body?: any }>} */
	const stack = []
	let bufferedComments = ''
	let lastCommentIndent = -1
	let hasItems = false

	const attachComment = (id) => {
		if (bufferedComments) {
			context.comments?.push({ text: bufferedComments, id })
			bufferedComments = ''
		}
	}

	parser.scanLines(input, (line, indent, ln) => {
		lineNum = ln
		const content = line.trim()
		if (content === '') return

		while (stack.length && indent <= stack[stack.length - 1].indent) stack.pop()
		const topFrame = stack[stack.length - 1]
		if (topFrame?.multiline) {
			const k = /** @type {string} */ (topFrame.key)
			topFrame.val[k] += (topFrame.val[k] ? '\n' : '') + content
			return
		}
		if (lastCommentIndent >= 0 && indent > lastCommentIndent) {
			bufferedComments += (bufferedComments ? '\n' : '') + content
			return
		}
		lastCommentIndent = -1
		if (content.startsWith('#')) {
			const text = content.startsWith('# ') ? content.slice(2) : content.slice(1)
			bufferedComments += (bufferedComments ? '\n' : '') + text.trim()
			lastCommentIndent = indent
			return
		}

		let parentFrame = topFrame
		if (!parentFrame) {
			const isArrayStart = content === host.EMPTY_ARRAY || content.startsWith('- ') || content === '-'
			result = content === host.EMPTY_ARRAY ? [] : isArrayStart ? [] : {}
			parentFrame = { val: result, indent: -1, type: isArrayStart ? 'array' : 'object', Body: context.Body }
			stack.push(parentFrame)
			if (content === host.EMPTY_ARRAY || content === host.EMPTY_OBJECT) {
				attachComment(isArrayStart ? '[0]' : '.')
				hasItems = true
				return
			}
		}

		if (parentFrame.type === 'object' && (content.startsWith('- ') || content === '-') && parentFrame.key !== undefined) {
			const newVal = []
			const grandFrame = stack[stack.length - 2]
			if (grandFrame) grandFrame.val[parentFrame.key] = newVal
			else result = newVal
			parentFrame.val = newVal
			parentFrame.type = 'array'
			parentFrame.Body = parentFrame.Body?.itemType || parentFrame.Body
		}

		if (parentFrame.type === 'array') {
			if (!content.startsWith('- ') && content !== '-') {
				stack.pop()
				parentFrame = stack[stack.length - 1]
				if (!parentFrame || parentFrame.type !== 'object') {
					throw new Error(`Invalid array item at line ${lineNum}: ${content}`)
				}
			} else {
				handleArrayItem(content, indent, parentFrame, stack, attachComment, host)
			}
		}

		if (parentFrame.type === 'object') {
			result = handleObjectField(content, indent, lineNum, parentFrame, stack, result, attachComment, host)
		}
		hasItems = true
	})

	if (!hasItems) {
		result = result || {}
		if (bufferedComments) context.comments?.push({ text: bufferedComments, id: '.' })
	}
	if (context.Body && result && typeof result === 'object' && !Array.isArray(result)) {
		const isPrimitive = [String, Number, Boolean].includes(/** @type {any} */ (context.Body))
		if (!isPrimitive) return new (/** @type {any} */ (context.Body))(result)
	}
	return result
}

/**
 * Handles a single array item line inside NaN0.parse.
 * @param {string} content
 * @param {number} indent
 * @param {any} parentFrame
 * @param {any[]} stack
 * @param {(id: string) => void} attachComment
 * @param {any} host
 */
function handleArrayItem(content, indent, parentFrame, stack, attachComment, host) {
	const itemContent = content === '-' ? '' : content.slice(2).trim()
	const commentId = `[${parentFrame.val.length}]`
	if (itemContent === host.EMPTY_ARRAY) {
		parentFrame.val.push([])
		attachComment(commentId)
	} else if (itemContent === host.EMPTY_OBJECT) {
		parentFrame.val.push({})
		attachComment(commentId)
	} else if (isQuotedScalar(itemContent, host)) {
		parentFrame.val.push(host.parseValue(itemContent, undefined, { Body: parentFrame.Body }))
		attachComment(commentId)
	} else {
		const kv = host.parseKeyValue(itemContent)
		if (kv) {
			const { key, valPart } = kv
			const obj = {}
			parentFrame.val.push(obj)
			attachComment(key)
			let subBody = parentFrame.Body
			if (parentFrame.Body?.[key]) subBody = parentFrame.Body[key].itemType || parentFrame.Body[key].type
			stack.push({ val: obj, indent, type: 'object', key, Body: parentFrame.Body })
			if (valPart === host.MULTILINE_START) {
				obj[key] = ''
				stack.push({ val: obj, indent, type: 'object', key, multiline: true, Body: subBody })
			} else if (valPart === host.EMPTY_ARRAY) {
				obj[key] = []
			} else if (valPart === host.EMPTY_OBJECT) {
				obj[key] = {}
			} else if (valPart !== '') {
				obj[key] = host.parseValue(valPart, key, { Body: subBody })
			} else {
				const subObj = {}
				obj[key] = subObj
				stack.push({ val: subObj, indent, type: 'object', key, Body: subBody })
			}
		} else if (itemContent === host.MULTILINE_START) {
			const idx = parentFrame.val.length
			parentFrame.val.push('')
			stack.push({ val: parentFrame.val, indent, type: 'array', key: idx, multiline: true, Body: parentFrame.Body })
			attachComment(commentId)
		} else if (itemContent === '') {
			const obj = {}
			const idx = parentFrame.val.length
			parentFrame.val.push(obj)
			stack.push({ val: obj, indent, type: 'object', key: idx, Body: parentFrame.Body })
			attachComment(commentId)
		} else {
			parentFrame.val.push(host.parseValue(itemContent, undefined, { Body: parentFrame.Body }))
			attachComment(commentId)
		}
	}
}

/**
 * Handles a single object field line inside NaN0.parse.
 * @param {string} content
 * @param {number} indent
 * @param {number} lineNum
 * @param {any} parentFrame
 * @param {any[]} stack
 * @param {any} result
 * @param {(id: string) => void} attachComment
 * @param {any} host
 * @returns {any}
 */
function handleObjectField(content, indent, lineNum, parentFrame, stack, result, attachComment, host) {
	if (content === host.MULTILINE_START) {
		const grandFrame = stack[stack.length - 2]
		if (grandFrame) grandFrame.val[/** @type {string} */ (parentFrame.key)] = ''
		parentFrame.val = grandFrame ? grandFrame.val : parentFrame.val
		parentFrame.multiline = true
		return result
	}
	if (content === host.EMPTY_ARRAY || content === host.EMPTY_OBJECT) {
		const newVal = content === host.EMPTY_ARRAY ? [] : {}
		const grandFrame = stack[stack.length - 2]
		if (grandFrame) grandFrame.val[/** @type {string} */ (parentFrame.key)] = newVal
		else result = newVal
		parentFrame.val = newVal
		parentFrame.type = content === host.EMPTY_ARRAY ? 'array' : 'object'
		return result
	}
	const kv = host.parseKeyValue(content)
	if (!kv) throw new Error(`Invalid object field (no colon) at line ${lineNum}: ${content}`)
	const { key, valPart } = kv
	attachComment(key)
	let subBody = undefined
	const bodyProp = parentFrame.Body?.[key]
	if (bodyProp) subBody = bodyProp.itemType || bodyProp.type
	if (valPart === host.MULTILINE_START) {
		parentFrame.val[key] = ''
		stack.push({ val: parentFrame.val, indent, type: 'object', key, multiline: true, Body: subBody })
	} else if (valPart === host.EMPTY_ARRAY) {
		parentFrame.val[key] = []
	} else if (valPart === host.EMPTY_OBJECT) {
		parentFrame.val[key] = {}
	} else if (valPart === '') {
		const obj = {}
		parentFrame.val[key] = obj
		stack.push({ val: obj, indent, type: 'object', key, Body: subBody })
	} else {
		parentFrame.val[key] = host.parseValue(valPart, key, { Body: subBody || parentFrame.Body })
	}
	return result
}
