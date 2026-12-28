import Node from '../Parser/Node.js'

/**
 * Adds a formatted key-value field node and its nested children to a parent AST node.
 * @param {any} parent
 * @param {any} value
 * @param {number} level
 * @param {string} key
 * @param {any} host
 */
export function addValueToNode(parent, value, level, key, host) {
	const fieldNode = new Node({ content: '', indent: level })
	const keyStr = host.formatKey(key)
	let content
	let needsChildren = false
	if (Array.isArray(value)) {
		content = value.length === 0 ? `${keyStr}: ${host.EMPTY_ARRAY}` : `${keyStr}:`
		needsChildren = value.length > 0
	} else if (value instanceof Date) {
		content = `${keyStr}: ${host.formatValue(value)}`
	} else if (typeof value === 'string') {
		if (value.includes(host.NEW_LINE)) {
			content = `${keyStr}: ${host.MULTILINE_START}`
			needsChildren = true
		} else {
			content = `${keyStr}: ${host.formatValue(value)}`
		}
	} else if (value && typeof value === 'object') {
		const keys = Object.keys(value)
		content = keys.length === 0 ? `${keyStr}: ${host.EMPTY_OBJECT}` : `${keyStr}:`
		needsChildren = keys.length > 0
	} else {
		content = `${keyStr}: ${host.formatValue(value)}`
	}
	fieldNode.content = content
	parent.children.push(fieldNode)
	if (!needsChildren) return
	if (Array.isArray(value)) {
		value.forEach((item) => host.addArrayItemToNode(fieldNode, item, level + 1))
	} else if (typeof value === 'string') {
		value
			.split(host.NEW_LINE)
			.filter((l) => l.trim() !== '')
			.forEach((line) => fieldNode.children.push(new Node({ content: line, indent: level + 1 })))
	} else {
		Object.entries(value).forEach(([subKey, subValue]) =>
			host.addValueToNode(fieldNode, subValue, level + 1, subKey),
		)
	}
}

/**
 * Adds an array item AST node and its nested children to a parent node.
 * @param {any} parent
 * @param {any} item
 * @param {number} level
 * @param {any} host
 */
export function addArrayItemToNode(parent, item, level, host) {
	const itemNode = new Node({ content: '', indent: level })
	let content
	let needsChildren = false
	let nodeType = 'simple'
	if (Array.isArray(item)) {
		content = item.length === 0 ? `- ${host.EMPTY_ARRAY}` : '-'
		needsChildren = item.length > 0
		nodeType = 'array'
	} else if (item instanceof Date) {
		content = `- ${host.formatValue(item)}`
	} else if (typeof item === 'string') {
		if (item.includes(host.NEW_LINE)) {
			content = `- ${host.MULTILINE_START}`
			needsChildren = true
			nodeType = 'multiline'
		} else {
			content = `- ${host.formatValue(item)}`
		}
	} else if (item && typeof item === 'object') {
		const entries = Object.entries(item)
		if (entries.length === 0) {
			content = `- ${host.EMPTY_OBJECT}`
		} else {
			const [subKey, subValue] = entries[0]
			const subKeyStr = host.formatKey(subKey)
			const rest = entries.slice(1)
			const isSubComplex = Array.isArray(subValue)
				? subValue.length > 0
				: subValue && typeof subValue === 'object'
					? Object.keys(subValue).length > 0
					: typeof subValue === 'string' && subValue.includes(host.NEW_LINE)
			if (isSubComplex && rest.length > 0) {
				content = '-'
				needsChildren = true
				nodeType = 'object'
			} else if (isSubComplex) {
				content = typeof subValue === 'string' && subValue.includes(host.NEW_LINE)
					? `- ${subKeyStr}: ${host.MULTILINE_START}`
					: `- ${subKeyStr}:`
				needsChildren = true
				nodeType = 'complex'
			} else {
				const subValStr =
					Array.isArray(subValue) && subValue.length === 0
						? host.EMPTY_ARRAY
						: subValue && typeof subValue === 'object' && Object.keys(subValue).length === 0
							? host.EMPTY_OBJECT
							: host.formatValue(subValue)
				content = `- ${subKeyStr}: ${subValStr}`
				needsChildren = true
				nodeType = 'complex'
			}
		}
	} else {
		content = `- ${host.formatValue(item)}`
	}
	itemNode.content = content
	parent.children.push(itemNode)
	if (!needsChildren) return
	appendArrayItemChildren(itemNode, item, level, nodeType, host)
}

/**
 * Appends nested child AST nodes for complex array items.
 * @param {any} itemNode
 * @param {any} item
 * @param {number} level
 * @param {string} nodeType
 * @param {any} host
 */
function appendArrayItemChildren(itemNode, item, level, nodeType, host) {
	if (nodeType === 'multiline') {
		item
			.split(host.NEW_LINE)
			.filter((l) => l.trim() !== '')
			.forEach((line) => itemNode.children.push(new Node({ content: line, indent: level + 1 })))
	} else if (nodeType === 'array') {
		item.forEach((it) => host.addArrayItemToNode(itemNode, it, level + 1))
	} else if (nodeType === 'object') {
		Object.entries(item).forEach(([k, v]) => host.addValueToNode(itemNode, v, level + 1, k))
	} else if (nodeType === 'complex') {
		const entries = Object.entries(item)
		const [, firstValue] = entries[0]
		const rest = entries.slice(1)
		if (Array.isArray(firstValue)) {
			firstValue.forEach((it) => host.addArrayItemToNode(itemNode, it, level + 1))
		} else if (firstValue && typeof firstValue === 'object') {
			Object.entries(firstValue).forEach(([k, v]) => host.addValueToNode(itemNode, v, level + 1, k))
		} else if (typeof firstValue === 'string' && firstValue.includes(host.NEW_LINE)) {
			firstValue
				.split(host.NEW_LINE)
				.filter((l) => l.trim() !== '')
				.forEach((line) => itemNode.children.push(new Node({ content: line, indent: level + 1 })))
		}
		rest.forEach(([k, v]) => host.addValueToNode(itemNode, v, level + 1, k))
	}
}

/**
 * Stringifies an object or array into NaN0 format with optional comments.
 * @param {Object|Array} input
 * @param {import('./value.js').Context} context
 * @param {any} host
 * @returns {string}
 */
export function stringify(input, context = { comments: [] }, host) {
	if (input == null || (typeof input !== 'object' && !Array.isArray(input))) {
		throw new Error('NaN0.stringify requires a non-null object or array')
	}
	const renderComments = (path) => {
		if (!context.comments?.length) return ''
		const lines = context.comments
			.filter(({ id }) => id === path)
			.map(({ text }) => text.split('\n').map((l) => `# ${l}`).join('\n'))
		return lines.length === 0 ? '' : `${lines.join('\n')}\n`
	}
	if (Array.isArray(input)) {
		const topComment = renderComments('[0]')
		if (input.length === 0) return topComment + host.EMPTY_ARRAY
		const parent = new Node({ content: '', indent: 0 })
		input.forEach((item) => host.addArrayItemToNode(parent, item, 0))
		const body = parent.children
			.map((c) => c.toString({ trim: false, tab: host.TAB, eol: host.NEW_LINE }))
			.join(host.NEW_LINE)
		return topComment + body
	}
	const topComment = renderComments('.')
	if (Object.keys(input).length === 0) return topComment + host.EMPTY_OBJECT
	const lines = []
	if (topComment) lines.push(topComment.trimEnd())
	for (const [key, value] of Object.entries(input)) {
		const keyComment = renderComments(key)
		if (keyComment) lines.push(keyComment.trimEnd())
		const temp = new Node({ content: '', indent: 0 })
		host.addValueToNode(temp, value, 0, key)
		const fieldStr = temp.children
			.map((c) => c.toString({ trim: false, tab: host.TAB, eol: host.NEW_LINE }))
			.join(host.NEW_LINE)
		lines.push(fieldStr)
	}
	return lines.join('\n')
}
