/**
 * Parses leading comment nodes and returns joined text, next key id, and cursor index.
 * @param {any[]} allChildren
 * @param {number} startIdx
 * @param {any} host
 * @returns {{ comments: string, nextIdx: string, i: number }}
 */
export function parseComments(allChildren, startIdx = 0, host) {
	const commentLines = []
	let i = startIdx
	let nextIdx = '.'
	while (i < allChildren.length) {
		const c = allChildren[i]
		const ct = c.content.trim()
		if (ct !== '' && !ct.startsWith(host.COMMENT_START)) {
			const found = host.match(ct, host.VALUE_DELIMITER)
			if (found) nextIdx = found.name
			break
		}
		if (ct.startsWith(host.COMMENT_START)) {
			let commentText = ct.slice(host.COMMENT_START.length).trim()
			if (c.children.length > 0) {
				const subComments = c.children
					.map((sub) => sub.content.trim())
					.filter((sub) => sub !== '')
					.join('\n')
				if (subComments) commentText += `\n${subComments}`
			}
			commentLines.push(commentText)
		}
		i++
	}
	return { comments: commentLines.join('\n'), nextIdx, i }
}

/**
 * Parses an AST node list as an empty container, array, or object with comments.
 * @param {any[]} allChildren
 * @param {number} level
 * @param {import('./value.js').Context} context
 * @param {any} host
 * @returns {any}
 */
export function parseContainer(allChildren, level = 0, context = { comments: [], i: 0 }, host) {
	if (allChildren.length === 0) return {}
	const { comments: topComments, i, nextIdx } = host.parseComments(allChildren)
	if (i >= allChildren.length) {
		if (topComments) context.comments?.push({ text: topComments, id: '.' })
		return {}
	}
	const firstNode = allChildren[i]
	const firstContent = firstNode.content.trim()

	if (firstContent === host.EMPTY_ARRAY || firstContent === host.EMPTY_OBJECT) {
		const isEmptyArr = firstContent === host.EMPTY_ARRAY
		if (topComments || firstNode.children.length > 0) {
			const subComments = firstNode.children
				.map((c) => c.content)
				.filter((l) => l.trim() !== '')
				.join('\n')
			const prefix = topComments ? `${topComments}\n` : ''
			const allEmptyComments = subComments ? `${prefix}${subComments}` : prefix
			if (allEmptyComments) {
				const commentId = isEmptyArr ? (level === 0 ? '[0]' : `[${i}]`) : nextIdx
				context.comments?.push({ text: allEmptyComments.trim(), id: commentId })
			}
		}
		return isEmptyArr ? [] : {}
	}

	const isArray = firstContent.startsWith('- ')
	context.i = i
	let result
	if (isArray) {
		if (topComments) context.comments?.push({ text: topComments, id: level === 0 ? '[0]' : `[${i}]` })
		result = host.parseArrayWithComments(allChildren.slice(i), level, context)
	} else {
		if (topComments) context.comments?.push({ text: topComments, id: nextIdx })
		context.next = nextIdx
		result = host.parseObjectWithComments(allChildren.slice(i), level, context)
	}
	const isPrimitive = [String, Number, Boolean].includes(/** @type {any} */ (context.Body))
	return context.Body && !isPrimitive ? new (/** @type {any} */ (context.Body))(result) : result
}

/**
 * Parses an AST node list representing a NaN0 object and captures attached comments.
 * @param {any[]} allChildren
 * @param {number} level
 * @param {import('./value.js').Context} context
 * @param {any} host
 * @returns {Record<string, any>}
 */
export function parseObjectWithComments(allChildren, level = 0, context = { comments: [] }, host) {
	const obj = {}
	let i = 0
	let currentComments = ''
	while (i < allChildren.length) {
		const { comments, i: nextI } = host.parseComments(allChildren, i)
		i = nextI
		if (i >= allChildren.length) break
		if (comments) currentComments += (currentComments ? '\n' : '') + comments

		const fieldNode = allChildren[i]
		const fieldContent = fieldNode.content.trim()
		const kv = host.parseKeyValue(fieldContent)
		if (!kv) {
			throw new Error(`Invalid object field at level ${level}: no colon in "${fieldContent}"`)
		}
		const { key, valPart: valuePart } = kv
		const hasChildren = fieldNode.children.length > 0

		if (currentComments) {
			context.comments?.push({ text: currentComments, id: key || '.' })
			currentComments = ''
		}

		let value
		if (valuePart === host.MULTILINE_START) {
			value = fieldNode.children
				.map((c) => c.content)
				.filter((l) => l.trim() !== '')
				.join(host.NEW_LINE)
		} else if (valuePart === '' && hasChildren) {
			const subContext = { ...context, comments: [], Body: undefined }
			if (context.Body?.[key]) subContext.Body = context.Body[key].itemType || context.Body[key].type
			value = host.parseContainer(fieldNode.children, level + 1, subContext)
		} else if (valuePart === host.EMPTY_ARRAY) {
			value = []
		} else if (valuePart === host.EMPTY_OBJECT) {
			value = {}
		} else {
			value = host.parseValue(valuePart, key, context)
		}
		obj[key] = value
		i++
		currentComments = ''
	}
	if (currentComments) context.comments?.push({ text: currentComments, id: '.' })
	return obj
}

/**
 * Parses an AST node list representing a NaN0 array and captures attached comments.
 * @param {any[]} allChildren
 * @param {number} level
 * @param {import('./value.js').Context} context
 * @param {any} host
 * @returns {any[]}
 */
export function parseArrayWithComments(allChildren, level = 0, context = { comments: [] }, host) {
	const arr = []
	let currentComments = ''
	let i = 0
	while (i < allChildren.length) {
		const { comments, i: nextI } = host.parseComments(allChildren, i)
		i = nextI
		if (i >= allChildren.length) break
		if (comments) currentComments += (currentComments ? '\n' : '') + comments

		const itemNode = allChildren[i]
		if (!itemNode.content.trim().startsWith('- ')) {
			throw new Error(`Invalid array item at level ${level}: "${itemNode.content}"`)
		}
		const content = itemNode.content.trim().replace(/^-\s*/, '').trim()
		const hasChildren = itemNode.children.length > 0

		let value
		let name
		if (!hasChildren) {
			value = host.parseValue(content, undefined, context)
		} else if (content === host.MULTILINE_START) {
			value = itemNode.children
				.map((c) => c.content)
				.filter((l) => l.trim() !== '')
				.join(host.NEW_LINE)
		} else {
			const kv = host.parseKeyValue(content)
			if (kv) {
				name = kv.key
				const valPart = kv.valPart
				const subContext = { ...context, comments: [], Body: undefined }
				if (context.Body?.[name]) subContext.Body = context.Body[name].itemType || context.Body[name].type
				const childrenVal = host.parseContainer(itemNode.children, level + 1, subContext)
				if (valPart === '') {
					value = { [name]: childrenVal }
				} else {
					const directVal =
						valPart === host.EMPTY_ARRAY ? [] : valPart === host.EMPTY_OBJECT ? {} : host.parseValue(valPart, name, context)
					value = { [name]: directVal }
					if (childrenVal && typeof childrenVal === 'object' && !Array.isArray(childrenVal) && Object.keys(childrenVal).length > 0) {
						Object.assign(value, childrenVal)
					} else if (childrenVal && Object.keys(childrenVal).length > 0) {
						value[name] = childrenVal
					}
				}
			} else if (content === '') {
				value = host.parseContainer(itemNode.children, level + 1, context)
			} else {
				throw new Error(`Invalid array item with children at level ${level}: "${itemNode.content}"`)
			}
		}
		if (currentComments && value && typeof value === 'object') {
			context.comments?.push({ text: currentComments, id: name || '.' })
			currentComments = ''
		}
		arr.push(value)
		i++
		currentComments = ''
	}
	return arr
}
